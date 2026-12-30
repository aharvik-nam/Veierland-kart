// Ikonene, navnene og ruten over 3D-bildet. De er vanlig HTML og SVG med samme utseende som på det flate
// kartet, og flyttes hver gang bildet tegnes. Hvem som får plass regnes ut litt sjeldnere, så navnene
// ikke blinker mens man snur øya.
import { klyngeform, type Merkeform } from '../markorer';
import { kartnavn, synligeNavn, type Kartnavn } from '../kartnavn';
import { navneskilt } from '../kartnavnLag';
import { plasserLapper, type Boks, type Side } from '../navnelapper';
import type { InteresseId } from '../interesser';
import type { LatLng } from '../veinett';
import { langsBakken, samleMerker } from './landskap';
import type { Scene3D } from './scene';

export type Merke = {
  id: string;
  pos: LatLng;
  form: Merkeform;
  tittel?: string;
  /** fast: alltid synlig. sted: slås sammen når de står tett. fortelling: bare når man er nær og det er plass. prikk: ligger på bakken */
  slag: 'fast' | 'sted' | 'fortelling' | 'prikk';
  interesse?: InteresseId;
  bleik?: boolean;
  trykk?: () => void;
};
type Punkt = { x: number; y: number; z: number };
type Ting = { merke: Merke; p: Punkt; el: HTMLElement; r: number; dx: number; ekstra: number; vises: boolean };
type Skilt = { navn: Pick<Kartnavn, 'navn' | 'type' | 'fraZoom'>; p: Punkt; el: HTMLElement; b: number; h: number; side: Side | null };

/** Ikonene står på en liten strek over bakken, så de ikke dekker det de viser. Samme som i style.css */
const STILK = 16;
/** De faste merkene får lengre strek når de ellers ville dekket et annet sted */
const LENGRE = [0, 18, 34, 50, 66];
/** Prikken der du er. Den ligger øverst */
export const MEG = 'meg';
/** Så nær at stedene som fortsatt dekker hverandre, stilles opp ved siden av hverandre */
const HELT_NAER = 900;
const NAVNEREKKE: Kartnavn['type'][] = ['grend', 'topp', 'vann', 'kirke', 'sted', 'tun'];

export function lagMerkelag(scene: Scene3D, flate: HTMLElement, kompass: () => HTMLElement | null) {
  const lagElement = (klasse: string) => {
    const el = document.createElement('div');
    el.className = klasse;
    flate.append(el);
    return el;
  };
  const navnelag = lagElement('tred-lag');
  navnelag.setAttribute('aria-hidden', 'true');
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('class', 'tred-rute');
  svg.setAttribute('aria-hidden', 'true');
  const streker = ['tred-rute-kant', 'tred-rute-strek'].map((klasse) => {
    const sti = document.createElementNS(ns, 'path');
    sti.setAttribute('class', klasse);
    svg.append(sti);
    return sti;
  });
  flate.append(svg);
  const merkelag = lagElement('tred-lag');

  let ting: Ting[] = [];
  let skilt: Skilt[] = [];
  let rute: Punkt[] = [];
  let bunn = 0;
  const klynger = new Map<string, { el: HTMLElement; medlemmer: Ting[] }>();

  const lagMerke = (form: Merkeform, slag: string, tittel?: string, trykkbar = true) => {
    const el = document.createElement(trykkbar ? 'button' : 'div');
    if (el instanceof HTMLButtonElement) el.type = 'button';
    el.className = `tred-merke ${slag} ${form.className}`;
    el.style.width = el.style.height = `${form.storrelse}px`;
    el.innerHTML = form.html;
    if (tittel) {
      el.title = tittel;
      el.setAttribute('aria-label', tittel);
    }
    return el;
  };
  const sett = (el: HTMLElement, p: { x: number; y: number }, r: number, loft: number) => {
    el.style.transform = `translate(${(p.x - r).toFixed(1)}px, ${(p.y - r - loft).toFixed(1)}px)`;
  };
  const loftFor = (t: Ting) => (t.merke.slag === 'prikk' ? 0 : t.r + STILK);
  const vis = (t: Ting, synlig: boolean) => {
    t.vises = synlig;
    t.el.hidden = !synlig;
  };

  /** Flytter alt til der det er på skjermen nå */
  function plasser() {
    for (const t of ting) {
      if (!t.vises) continue;
      const s = scene.tilSkjerm(t.p);
      sett(t.el, { x: s.x + t.dx, y: s.y }, t.r, loftFor(t));
    }
    for (const { el, medlemmer } of klynger.values()) {
      const s = medlemmer.map((t) => scene.tilSkjerm(t.p));
      const midt = (hent: (p: { x: number; y: number }) => number) => s.reduce((sum, p) => sum + hent(p), 0) / s.length;
      sett(el, { x: midt((p) => p.x), y: midt((p) => p.y) }, el.offsetWidth / 2, el.offsetWidth / 2 + STILK);
    }
    for (const n of skilt) {
      if (!n.side) continue;
      const s = scene.tilSkjerm(n.p);
      const x = n.side === 'hoyre' ? s.x + 3 : n.side === 'venstre' ? s.x - 3 - n.b : s.x - n.b / 2;
      const y = n.side === 'under' ? s.y + 3 : n.side === 'over' ? s.y - 3 - n.h : s.y - n.h / 2;
      n.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    }
    let d = '';
    let i_strek = false;
    for (const p of rute) {
      const s = scene.tilSkjerm(p);
      if (s.synlig) d += `${i_strek ? 'L' : 'M'}${s.x.toFixed(1)} ${s.y.toFixed(1)}`;
      i_strek = s.synlig;
    }
    for (const sti of streker) sti.setAttribute('d', d);
    kompass()?.style.setProperty('rotate', `${scene.blikk().retning}rad`);
  }

  /** Finner ut hvem som får plass: ikonene først, så navnene rundt dem */
  function fordel() {
    const { clientWidth: b, clientHeight: h } = flate;
    const paSkjermen = (s: { x: number; y: number; synlig: boolean }) => s.synlig && s.x > -30 && s.x < b + 30 && s.y > -10 && s.y < h + 60;
    const zoom = scene.zoomnivaa();
    const naer = scene.blikk().avstand < HELT_NAER;
    const sted = new Map(ting.map((t) => [t.merke.id, { t, s: scene.tilSkjerm(t.p) }]));
    const synlige = [...sted.values()].filter(({ s }) => paSkjermen(s));
    for (const { t, s } of sted.values()) {
      t.dx = 0;
      vis(t, (t.merke.slag === 'fast' || t.merke.slag === 'prikk') && paSkjermen(s));
      // Det som er nærmest deg, står foran
      t.el.style.zIndex = String(Math.round(s.y) + (t.merke.id === MEG ? 8000 : t.merke.slag === 'fast' ? 4000 : 1000));
    }

    const grupper = samleMerker(
      synlige.filter(({ t }) => t.merke.slag === 'sted').map(({ t, s }) => ({ id: t.merke.id, x: s.x, y: s.y, r: t.r })),
      naer ? 1 : 0.95,
    );
    const brukt = new Set<string>();
    for (const ider of grupper.values()) {
      const medlemmer = ider.map((id) => sted.get(id)!.t);
      if (medlemmer.length === 1 || naer) {
        medlemmer.forEach((t, i) => {
          t.dx = (i - (medlemmer.length - 1) / 2) * (t.r * 2 + 4);
          vis(t, true);
        });
        continue;
      }
      const nokkel = [...ider].sort().join(' ');
      brukt.add(nokkel);
      if (!klynger.has(nokkel)) {
        const form = klyngeform(medlemmer.map((t) => t.merke.interesse!), medlemmer.every((t) => t.merke.bleik));
        const el = lagMerke(form, 'klynge', `${medlemmer.length} steder: ${medlemmer.map((t) => t.merke.tittel).join(', ')}`);
        el.dataset.klynge = nokkel;
        merkelag.append(el);
        klynger.set(nokkel, { el, medlemmer });
      }
      klynger.get(nokkel)!.el.style.zIndex = String(Math.round(sted.get(ider[0])!.s.y) + 1000);
    }
    for (const [nokkel, { el }] of klynger) {
      if (brukt.has(nokkel)) continue;
      el.remove();
      klynger.delete(nokkel);
    }

    const boks = (x: number, y: number, r: number, loft: number): Boks => ({ x1: x - r, x2: x + r, y1: y - loft - r, y2: y - loft + r });
    const krysser = (a: Boks) => opptatt.some((o) => a.x1 < o.x2 && a.x2 > o.x1 && a.y1 < o.y2 && a.y2 > o.y1);
    // Knappen øverst til høyre, og kompasset
    const opptatt: Boks[] = [{ x1: b - 150, x2: b, y1: 0, y2: 66 }, { x1: b - 90, x2: b, y1: h - bunn - 90, y2: h - bunn }];
    for (const { t, s } of synlige) if (t.vises && t.merke.slag !== 'fast') opptatt.push(boks(s.x + t.dx, s.y, t.r, loftFor(t)));
    for (const { medlemmer } of klynger.values()) {
      const s = medlemmer.map((t) => sted.get(t.merke.id)!.s);
      opptatt.push(boks(s.reduce((v, p) => v + p.x, 0) / s.length, s.reduce((v, p) => v + p.y, 0) / s.length, 20, 20 + STILK));
    }
    // Kaiene, målet og det valgte stedet skal alltid synes. Står noe i veien, rager de over det
    for (const { t, s } of synlige) {
      if (t.merke.slag !== 'fast') continue;
      const ledig = [t.ekstra, ...LENGRE].find((e) => {
        const her = boks(s.x, s.y, t.r - 3, loftFor(t) + e);
        return her.y1 > 12 && !krysser(her);
      }) ?? 0;
      t.ekstra = ledig;
      // Den lange streken går bak ikonene den rager over
      if (ledig) t.el.style.zIndex = '500';
      t.el.style.setProperty('--ekstra', `${ledig}px`);
      opptatt.push(boks(s.x, s.y, t.r, loftFor(t) + ledig));
    }
    // Fortellingene viker for stedene, og vises først når man er nærmere, som på det flate kartet
    for (const { t, s } of synlige) {
      if (t.merke.slag !== 'fortelling' || zoom < 14.5) continue;
      const her = boks(s.x, s.y, t.r, loftFor(t));
      if (krysser(her)) continue;
      vis(t, true);
      opptatt.push(her);
    }

    const aktuelle = skilt.filter((n) => zoom >= n.navn.fraZoom - 0.4 && scene.tilSkjerm(n.p).synlig);
    const sider = plasserLapper(
      aktuelle.map((n) => ({ ...scene.tilSkjerm(n.p), r: 0, b: n.b, h: n.h, helst: n.side })),
      opptatt,
      { x1: 14, y1: 14, x2: b - 14, y2: h - bunn - 24 },
    );
    for (const n of skilt) n.side = sider[aktuelle.indexOf(n)] ?? null;
    for (const n of skilt) n.el.classList.toggle('vis', n.side !== null);
  }

  let sist = 0;
  let venter = 0;
  const oppdater = () => {
    clearTimeout(venter);
    const siden = performance.now() - sist;
    if (siden > 160) {
      sist = performance.now();
      fordel();
    } else {
      venter = window.setTimeout(oppdater, 170 - siden);
    }
    plasser();
  };
  const slutt = scene.vedTegning(oppdater);
  const paNytt = () => {
    sist = 0;
    oppdater();
  };
  const mal = () => {
    for (const n of skilt) [n.b, n.h] = [n.el.offsetWidth, n.el.offsetHeight];
    paNytt();
  };
  // Navnene er målt før skriften var hentet
  document.fonts?.ready.then(() => skilt.length && flate.isConnected && mal());

  return {
    settMerker(merker: Merke[]) {
      const fokus = merkelag.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.id : undefined;
      merkelag.replaceChildren();
      klynger.clear();
      ting = merker.map((merke) => {
        const el = lagMerke(merke.form, merke.slag, merke.tittel, merke.trykk !== undefined);
        el.dataset.id = merke.id;
        merkelag.append(el);
        return { merke, p: scene.paBakken(merke.pos), el, r: merke.form.storrelse / 2, dx: 0, ekstra: 0, vises: false };
      });
      paNytt();
      // Den som bruker tastatur, blir stående på det samme merket
      if (fokus) ting.find((t) => t.merke.id === fokus)?.el.focus({ preventScroll: true });
    },
    /** Stedsnavnene i kartet, eller navnene på stedene når bare én type vises */
    settNavn(navn: 'kart' | 'ingen' | { navn: string; pos: LatLng }[]) {
      const alle: Pick<Kartnavn, 'navn' | 'type' | 'undertekst' | 'fraZoom' | 'lat' | 'lng'>[] =
        navn === 'ingen'
          ? []
          : navn === 'kart'
            ? synligeNavn(99, kartnavn)
                .filter((n) => n.type !== 'fjord')
                .sort((a, b) => NAVNEREKKE.indexOf(a.type) - NAVNEREKKE.indexOf(b.type))
            : navn.map((n) => ({ navn: n.navn, type: 'tun', fraZoom: 0, lat: n.pos[0], lng: n.pos[1] }));
      skilt = alle.map((n) => ({ navn: n, p: scene.paBakken([n.lat, n.lng]), el: navneskilt(n), b: 0, h: 0, side: null }));
      navnelag.replaceChildren(...skilt.map((n) => n.el));
      mal();
    },
    settRute(linje: LatLng[]) {
      rute = langsBakken(linje).map((p) => scene.paBakkenMeter(p));
      paNytt();
    },
    settBunn(piksler: number) {
      bunn = piksler;
      paNytt();
    },
    iKlynge: (id: string) => [...klynger.values()].some((k) => k.medlemmer.some((t) => t.merke.id === id)),
    /** Merket man trykket på: enten et enkelt merke eller stedene som er slått sammen */
    finn(el: Element): Merke | Merke[] | null {
      const knapp = el.closest<HTMLElement>('.tred-merke');
      if (!knapp) return null;
      if (knapp.dataset.klynge) return klynger.get(knapp.dataset.klynge)?.medlemmer.map((t) => t.merke) ?? null;
      return ting.find((t) => t.merke.id === knapp.dataset.id)?.merke ?? null;
    },
    fjern() {
      slutt();
      clearTimeout(venter);
      navnelag.remove();
      merkelag.remove();
      svg.remove();
    },
  };
}
