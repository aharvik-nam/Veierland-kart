import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';

import 'leaflet/dist/leaflet.css';
import 'leaflet.markercluster';
import 'leaflet.markercluster/dist/MarkerCluster.css';
import { interesse, type InteresseId } from './interesser';
import { steder, type Sted, type Startpunkt } from './steder';
import type { Rute } from './rute';
import { Ikon, ikonHtml } from './ikoner';
import Kompass from './Kompass';
import { leggTilHav } from './hav';
import { lagGardsgrenser } from './gardsgrenser';
import { leggTilKartnavn } from './kartnavnLag';
import { lagHoydekurver } from './hoydekurver';
import { lagGrunnkart } from './grunnkart';
import { kanViseNavn, visBareOmriss, type Kartlagvalg } from './kartlag';
import type { Naturprikker } from './natur';
import { lagForhold, type Forhold, type Forholdsinfo } from './forhold/forhold';
import type { Fortelling, Underveis } from './fortellinger';
import type { LatLng } from './veinett';
import type { Skjerm } from './Meny';
import { plasserLapper, type Boks } from './navnelapper';

/** Farger i kartet, samme som i style.css */
const BLEKK = '#2a1f16';
const SINOBER = '#a8321c';
const PERGAMENT = '#faf3e1';
/** Prikkene i ruten når den er tegnet inn: fotspor */
const FOTSPOR = '0.1 11';

/** Deg selv på tur: kartet følger posisjonen din langs ruten */
export type Folger = {
  /** Der du er, eller null til posisjonen er funnet */
  pos: LatLng | null;
  /** Om man står ved målet */
  fremme: boolean;
  /** Bryter for å lese fortellingene høyt av seg selv */
  lyd?: { pa: boolean; veksle: () => void };
  status: string;
  /** Vis statusen som en advarsel */
  varsel?: boolean;
  avslutt: () => void;
  avsluttTittel: string;
};

/** Det som vises i kortet nederst: et sted eller en fortelling */
export type Valgt = { sted: Sted; merknad?: string } | { fortelling: Fortelling };

type Props = {
  rute: Rute | null;
  underveis: Underveis[];
  /** Der ruten starter */
  start: Startpunkt | null;
  folger: Folger | null;
  /** Piksler nederst i kartet som dekkes av stripa */
  bunn: number;
  /** iPad og PC: menyen, kortene og tittelen står i panelet ved siden av kartet */
  iPanel: boolean;
  /** Trykk på et sted eller en fortelling, eller på kartet (null) */
  velg: (valgt: Valgt | null) => void;
  /** Punktet som skal stå synlig over kortet nederst */
  fokus: LatLng | null;
  /** Id-en til stedet som er valgt */
  fokusId: string | null;
  /** Stedene som er huket av i dag */
  besokt: Set<string>;
  /** Fortellingene som er funnet i dag, etter navn */
  funn: Set<string>;
  /** Fergekaiene ferga går til nå; vises alltid */
  kaier: Sted[];
  /** Vis bare steder av denne typen, med navn */
  bareInteresse: InteresseId | null;
  /** Skjermen i stripa når kartet kan vise hele øya over den; null når kartet viser noe bestemt */
  oversikt: Skjerm['vis'] | null;
  /** Der artene i naturskjermen er funnet; stedene er borte så lenge */
  naturprikker: Naturprikker | null;
  velgPrikk: (pos: LatLng) => void;
  /** Posisjonen din, når den er hentet */
  pos: LatLng | null;
  finnPos: () => Promise<LatLng>;
  /** Lagene som vises i kartet */
  lag: Kartlagvalg;
  /** Tidspunktet sol og vind vises for; null er nå */
  tid: Date | null;
  /** Det sol og vind sier om stedet og tiden, til kortet nederst */
  forholdsinfo: (info: Forholdsinfo) => void;
};

const VEIERLAND: L.LatLngBoundsLiteral = [[59.133, 10.335], [59.17, 10.368]];
/** Området eventyrkartet er tegnet for (kartbitene i public/eventyrkart) */
const EVENTYRKART: L.LatLngBoundsExpression = [[59.1309, 10.3272], [59.1731, 10.3765]];
/** Øya og alle stedene: kartet kan ikke dras bort fra dette */
/** Kaiene tegnes et stykke ute i sjøen, så de ikke dekker stedene på land: piksler fra kaien */
const KAI_I_SJOEN: Record<string, [number, number]> = { vestgarden: [0, -8], tangen: [-18, 30], albykilen: [-8, -28] };
function kaiAnker(id: string, radius: number): [number, number] {
  const [dx, dy] = KAI_I_SJOEN[id] ?? [0, 0];
  return [radius - dx, radius - dy];
}

const OYA = L.latLngBounds(VEIERLAND);
for (const s of steder) OYA.extend([s.lat, s.lng]);
const UTEN_NETT = 'Får ikke hentet kartet uten nett. Du ser det tegnede så lenge.';
/** Plass til halve ikonet og kartrammen, ytterst til hver side ved siden av panelet */
const IKONLUFT = 26;
const paKartet = (pos: LatLng) => L.latLngBounds(EVENTYRKART).contains(pos);

export default function Kart(props: Props) {
  const { rute, underveis, start, folger, bareInteresse, kaier } = props;
  const elRef = useRef<HTMLDivElement>(null);
  const kartRef = useRef<L.Map | null>(null);
  const planLagRef = useRef<L.LayerGroup | null>(null);
  const stederLagRef = useRef<L.LayerGroup | null>(null);
  const klyngeRef = useRef<L.MarkerClusterGroup | null>(null);
  const posisjonRef = useRef<L.CircleMarker | null>(null);
  const ruteRef = useRef<L.Polyline | null>(null);
  const malRef = useRef<L.Marker | null>(null);
  /** Markørene for stedene og kaiene, etter id. Målet er i malRef */
  const stedsmarkorerRef = useRef(new Map<string, L.Marker>());
  const folgerRef = useRef<L.Marker | null>(null);
  const fortellingMarkorerRef = useRef<Map<string, L.Marker>>(new Map());
  const forrigeFremmeRef = useRef(false);
  const brukLagRef = useRef<((v: Kartlagvalg) => void) | null>(null);
  const forholdRef = useRef<Forhold | null>(null);

  // Siste verdier, så markører og kort laget tidligere bruker dem
  const sist = useRef(props);
  sist.current = props;
  /** Luft rundt turen når kartet zoomer til den, over arket nederst */
  const kant = (): L.FitBoundsOptions => ({ paddingTopLeft: [30, 104], paddingBottomRight: [80, sist.current.bunn + 20] });

  /** Leaflet ser bort fra en ny visning mens den zoomer; da venter vi til den er framme. Bare den siste gjelder */
  const ventendeRef = useRef<(() => void) | null>(null);
  const narZoometErFerdig = (gjor: () => void): boolean => {
    const kart = kartRef.current! as L.Map & { _animatingZoom?: boolean };
    if (!kart._animatingZoom) {
      ventendeRef.current = null;
      return true;
    }
    if (!ventendeRef.current) {
      kart.once('zoomend', () => {
        const neste = ventendeRef.current;
        ventendeRef.current = null;
        if (neste) requestAnimationFrame(() => kartRef.current === kart && neste());
      });
    }
    ventendeRef.current = gjor;
    return false;
  };

  const vis = (omrade: L.LatLngBoundsExpression, valg: L.FitBoundsOptions = {}) => {
    if (!narZoometErFerdig(() => vis(omrade, valg))) return;
    selvFlyttetRef.current = false;
    kartRef.current!.fitBounds(omrade, { ...kant(), ...valg });
  };
  /** Hele øya over stripa. Tittelen er tydelig ved denne zoomen og blekner når man går nærmere */
  const oversiktZoomRef = useRef(0);
  const visOya = (animate: boolean) => {
    if (!narZoometErFerdig(() => visOya(animate))) return;
    const kart = kartRef.current!;
    selvFlyttetRef.current = false;
    // Nok luft øverst til at stedene lengst nord går klar av tittelen, når den vises
    const topp = !sist.current.iPanel && ['rad', 'velkommen'].includes(sist.current.oversikt ?? 'rad') ? 60 : 40;
    const bunn = sist.current.bunn + 10;
    const { x, y } = kart.getSize();
    // Ved siden av panelet er kartet smalt på en stående iPad, og da skal også havna lengst øst få plass
    const { iPanel } = sist.current;
    const zoom = kart.getBoundsZoom(iPanel ? OYA : VEIERLAND, false, L.point(iPanel ? 2 * IKONLUFT : 20, topp + bunn));
    const oya = L.latLngBounds(VEIERLAND);
    const nv = kart.project(oya.getNorthWest(), zoom);
    const so = kart.project(oya.getSouthEast(), zoom);
    // Midt i plassen over stripa. Er den for lav til hele øya, vises nordenden, der de fleste kaiene er
    const luft = Math.max(0, (y - bunn - topp - (so.y - nv.y)) / 2);
    // Under tittelen får øya litt mer av lufta øverst, så nordspissen går klar av den
    const overst = topp > 40 ? Math.min(2 * luft, luft + 20) : luft;
    // Øya midt i kartet, eller så langt mot vest som havna i øst trenger for å gå klar av kanten
    const midtOya = (nv.x + so.x) / 2;
    const midtX = iPanel ? Math.max(midtOya, kart.project(OYA.getNorthEast(), zoom).x + IKONLUFT - x / 2) : midtOya;
    const midten = L.point(midtX, nv.y - topp - overst + y / 2);
    kart.setView(kart.unproject(midten, zoom), zoom, { animate });
  };

  // På tur følger kartet deg til du flytter eller zoomer det selv; da blir det liggende til du ber om det
  const [folgerMeg, setFolgerMeg] = useState(true);
  /** Om du har flyttet kartet siden appen sist gjorde det */
  const selvFlyttetRef = useRef(false);
  /** Midten av kartet når du skal synes på tur. Er stripa høy, står du midt i det som er igjen over den */
  const midtForMeg = (meg: LatLng, zoom = kartRef.current!.getZoom()): L.LatLng => {
    const kart = kartRef.current!;
    const flytt = Math.max(0, sist.current.bunn - 200) / 2;
    return kart.unproject(kart.project(meg, zoom).add([0, flytt]), zoom);
  };
  const folgMeg = () => {
    const pos = sist.current.folger?.pos;
    if (!pos) return;
    setFolgerMeg(true);
    const zoom = Math.max(16, kartRef.current!.getZoom());
    kartRef.current!.setView(midtForMeg(pos, zoom), zoom);
  };

  /** Vis hele øya eller ruten på nytt når plassen til kartet er endret, om du ikke har flyttet det selv */
  const passInnRef = useRef(() => {});
  passInnRef.current = () => {
    if (selvFlyttetRef.current || props.folger) return;
    if (props.oversikt) visOya(false);
    else if (ruteRef.current) vis(ruteRef.current.getBounds(), { animate: false });
  };
  // Vinduet på en PC kan dras så smalt at panelet blir til stripa, og omvendt
  const { iPanel } = props;
  const varIPanelRef = useRef(iPanel);
  useEffect(() => {
    if (varIPanelRef.current === iPanel) return;
    varIPanelRef.current = iPanel;
    return narStripaErTegnet(() => passInnRef.current());
  }, [iPanel]);

  /** Kort beskjed over stripa, når posisjonen ikke kan vises */
  const [melding, setMelding] = useState('');
  useEffect(() => {
    if (!melding) return;
    const t = setTimeout(() => setMelding(''), 7000);
    return () => clearTimeout(t);
  }, [melding]);

  // Opprett kartet én gang
  useEffect(() => {
    // Start med hele øya i bildet, litt over arket som dekker bunnen av kartet
    const kart = L.map(elRef.current!, { zoomControl: false, zoomSnap: 0.5, minZoom: 12 });
    kartRef.current = kart;
    visOya(false);
    L.control.zoom({ position: 'topright' }).addTo(kart);
    L.control.scale({ position: 'topright', imperial: false, maxWidth: 110 }).addTo(kart);

    // Eventyrkartet: vårt eget tegnede kart over øya, laget med verktoy/eventyrkart, for zoom 12–18.
    // Grunnkartet ligger nederst; trærne og husene er egne gjennomsiktige lag oppå, og
    // stedsnavnene et eget lag, så de kan slås av og på.
    // zIndex holder rekkefølgen fast: grunnkart, høydekurver, skogbunn, trær, hus
    const fliser = (mappe: string, zIndex: number, attribution?: string, maxNativeZoom = 18) =>
      L.tileLayer(`/${mappe}/{z}/{x}/{y}.webp`, { minZoom: 12, maxNativeZoom, maxZoom: 18, bounds: EVENTYRKART, zIndex, attribution });
    const lenke = (url: string, navn: string) => `&copy; <a href="${url}" target="_blank" rel="noreferrer">${navn}</a>`;
    const kreditt = `Tegnet etter ${lenke('https://www.kartverket.no/', 'Kartverket')} · veier ${lenke('https://www.openstreetmap.org/copyright', 'OpenStreetMap')}`;
    // Grunnkartet med åser, eller bare omrisset (papir, kyst, hav, veier og stier)
    // Havet fortsetter utenfor kartbitene og blekner ut i papiret
    leggTilHav(kart);
    const grunnkart = fliser('eventyrkart', 1, kreditt);
    const omriss = fliser('eventyrkart-omriss', 1, kreditt);
    // De andre kartene ligger over eventyrkartet, som kommer fram under dem når kartbitene ikke kan hentes
    const andreKart = lagGrunnkart(2);
    for (const l of Object.values(andreKart)) {
      // Si fra én gang for hvert kart man velger, og bare når ingen av bitene kom fram
      let ferdig = false;
      l.on('add', () => (ferdig = false));
      l.on('tileload', () => (ferdig = true));
      l.on('tileerror', () => kart.hasLayer(l) && grunnkart.addTo(kart));
      l.on('load', () => {
        if (!ferdig && kart.hasLayer(l)) setMelding(UTEN_NETT);
        ferdig = true;
      });
    }
    kart.attributionControl.setPrefix(false).setPosition('bottomleft');
    const navnerute = leggTilKartnavn(kart);
    kart.createPane('gardsnavn').style.zIndex = '451';
    const lagFliser = {
      kurver: lagHoydekurver(2),
      // Skogbunnen er en myk flate: zoom 17 forstørres på zoom 18
      gronn: fliser('eventyrkart-skog', 3, undefined, 17),
      traer: fliser('eventyrkart-traer', 4),
      hus: fliser('eventyrkart-hus', 5),
      garder: lagGardsgrenser(6, 'gardsnavn'),
    };
    const bruk = (v: Kartlagvalg) => {
      // Med sol eller vind på viser kartet bare omrisset, så skygge og vindstreker er lette å lese
      const bareOmriss = visBareOmriss(v);
      // Høydekurvene tar plassen til de tegnede åsene, så de ligger også på omrisset.
      // Friluft, flyfoto og historisk kart legges i stedet for eventyrkartet og alt som er tegnet på det
      const tegnet = !bareOmriss && v.grunn === 'tegnet';
      const bunn = bareOmriss || (tegnet && v.kurver) ? omriss : v.grunn === 'tegnet' ? grunnkart : andreKart[v.grunn];
      for (const l of [grunnkart, omriss, ...Object.values(andreKart)]) if (l !== bunn) l.remove();
      bunn.addTo(kart);
      const pa = { kurver: tegnet && v.kurver, traer: tegnet && v.skog === 'traer', gronn: tegnet && v.skog === 'gronn', hus: tegnet && v.hus, garder: !bareOmriss && v.garder };
      for (const id of ['kurver', 'gronn', 'traer', 'hus', 'garder'] as const) {
        if (pa[id]) lagFliser[id].addTo(kart);
        else lagFliser[id].remove();
      }
      navnerute.style.display = v.navn && kanViseNavn(v) ? '' : 'none';
      kart.getContainer().classList.toggle('viser-garder', pa.garder);
      kart.getContainer().classList.toggle('annet-kart', !bareOmriss && !tegnet);
      kart.getContainer().classList.toggle('viser-flyfoto', bunn === andreKart.flyfoto);
      forhold.settSol(v.sol);
      forhold.settVind(v.vind);
    };
    const forhold: Forhold = lagForhold(kart, (info) => sist.current.forholdsinfo(info));
    forholdRef.current = forhold;
    brukLagRef.current = bruk;
    bruk(sist.current.lag);
    stederLagRef.current = L.layerGroup().addTo(kart);
    // Steder som ligger tett slås sammen til én markør med antall, og deles når man zoomer inn
    klyngeRef.current = L.markerClusterGroup({
      // Med bare én type steder slås bare de som ellers ville dekket hverandre, sammen
      maxClusterRadius: () => (sist.current.bareInteresse ? 28 : 50),
      showCoverageOnHover: false,
      zoomToBoundsOnClick: false,
      iconCreateFunction: lagKlyngeIkon,
    }).addTo(kart);
    // Trykk på en klynge zoomer inn over arket. Er man helt inne, eller ligger stedene på samme punkt
    // (badeplassen og teltplassen på Kjølholmen), spres de ut
    klyngeRef.current.on('clusterclick', (e: L.LeafletEvent) => {
      const klynge = (e as L.LeafletEvent & { layer: L.MarkerCluster }).layer;
      const omrade = klynge.getBounds();
      if (kart.getZoom() >= kart.getMaxZoom() - 0.01 || omrade.getNorthEast().equals(omrade.getSouthWest())) klynge.spiderfy();
      else kart.fitBounds(omrade, { ...kant(), maxZoom: kart.getMaxZoom() });
    });

    // Flytter eller zoomer man kartet selv på tur, slutter det å følge
    const slippTaket = () => {
      selvFlyttetRef.current = true;
      if (folgerRef.current) setFolgerMeg(false);
    };
    kart.on('dragstart', slippTaket);
    // Bare det du selv gjør, teller: appen zoomer også, så zoomstart sier ikke hvem det var
    kart.on('dblclick', slippTaket);
    klyngeRef.current.on('clusterclick', slippTaket);
    const el = kart.getContainer();
    el.addEventListener('wheel', slippTaket, { passive: true });
    el.addEventListener('touchmove', (e) => e.touches.length > 1 && slippTaket(), { passive: true });
    el.addEventListener('click', (e) => (e.target as Element).closest('.leaflet-control-zoom') && slippTaket(), true);
    el.addEventListener('keydown', (e) => /^(Arrow|[+=_-]$)/.test(e.key) && slippTaket());
    // Er kartet dratt bort fra øya, glir det tilbake over stripa
    kart.on('moveend', () => {
      const { x, y } = kart.getSize();
      const nv = kart.latLngToContainerPoint(OYA.getNorthWest());
      const so = kart.latLngToContainerPoint(OYA.getSouthEast());
      const flytt = L.point(
        tilbakeTilOya(nv.x, so.x, x),
        tilbakeTilOya(nv.y, so.y, y - sist.current.bunn, 90),
      ).round();
      if (flytt.x || flytt.y) kart.panBy(flytt);
    });
    // Lengst ut ser man hele øya, og litt til. Grensen må være et helt tall: med 12,5 tegner
    // leaflet.markercluster ikke stedene som ligger for seg selv, og badeplassene ble borte
    let helOyaZoom = 12;
    const settMinZoom = () => {
      kart.setMinZoom(12);
      helOyaZoom = Math.max(12.5, kart.getBoundsZoom(VEIERLAND, false, L.point(20, 142)));
      kart.setMinZoom(Math.floor(helOyaZoom - 0.5));
    };
    settMinZoom();
    // Klyngene er bygd fra den minste zoomen, så de bygges på nytt når den endres
    kart.on('resize', () => {
      const forrige = kart.getMinZoom();
      settMinZoom();
      if (sist.current.iPanel) passInnRef.current();
      if (kart.getMinZoom() === forrige) return;
      const klynge = klyngeRef.current!;
      const markorer = klynge.getLayers() as L.Marker[];
      klynge.clearLayers();
      klynge.addLayers(markorer);
    });
    // Fortellingene vises først når man har zoomet inn, så kartet ikke blir fullt
    const zoomKlasse = () => kart.getContainer().classList.toggle('langt-ute', kart.getZoom() < 14.5);
    kart.on('zoomend', zoomKlasse);
    // Øyas navn står på kartet når man ser hele øya, og blekner bort når man zoomer inn
    oversiktZoomRef.current = kart.getZoom();
    const tittel = () => {
      const synlig = Math.min(1, Math.max(0, 1 - (kart.getZoom() - oversiktZoomRef.current - 0.25) / 1.25));
      kart.getContainer().parentElement?.style.setProperty('--tittel-synlig', String(synlig));
    };
    kart.on('zoom', tittel);
    tittel();
    // Stripa får høyden sin rett etter at siden er tegnet; da passes øya inn over den
    const avbrytInnpassing = narStripaErTegnet(() => {
      if (sist.current.rute || sist.current.folger) return;
      visOya(false);
      // På en mobil er dette zoomen for hele øya, også når velkomsten dekker mer av skjermen
      oversiktZoomRef.current = Math.max(kart.getZoom(), helOyaZoom);
      tittel();
    });
    // Trykk på kartet utenfor markørene lukker kortet nederst
    kart.on('click', () => sist.current.velg(null));
    zoomKlasse();

    planLagRef.current = L.layerGroup().addTo(kart);

    // Hold fingeren på kartet (eller høyreklikk) for å se koordinatene
    kart.on('contextmenu', (e: L.LeafletMouseEvent) => {
      const tekst = `${e.latlng.lat.toFixed(6)}, ${e.latlng.lng.toFixed(6)}`;
      const knapp = document.createElement('button');
      knapp.className = 'kopier';
      knapp.textContent = 'Kopier';
      knapp.onclick = () => {
        navigator.clipboard?.writeText(tekst).then(() => (knapp.textContent = 'Kopiert!'));
      };
      const innhold = document.createElement('div');
      innhold.innerHTML = `<strong>Koordinater</strong><br><code>${tekst}</code><br>`;
      innhold.append(knapp);
      L.popup().setLatLng(e.latlng).setContent(innhold).openOn(kart);
    });

    return () => {
      avbrytInnpassing();
      kart.remove();
    };
  }, []);

  // Stedene på øya med ikon etter type. Turens stopp får nummer; de andre blir små og bleke
  // når det finnes en tur, men kan fortsatt trykkes på og legges til.
  useEffect(() => {
    const lag = stederLagRef.current!;
    const klynge = klyngeRef.current!;
    lag.clearLayers();
    klynge.clearLayers();
    stedsmarkorerRef.current.clear();
    malRef.current = null;
    const iKlynge: L.Marker[] = [];
    const mal = rute?.stopp[0]?.sted.id ?? null;
    const harTur = mal !== null;

    for (const sted of [...steder, ...kaier]) {
      const erMal = sted.id === mal;
      const erKai = sted.interesse === 'ferge';
      if (!erMal && !erKai && bareInteresse && sted.interesse !== bareInteresse) continue;
      // Ruten har alt et flagg der den starter
      if (!erMal && erKai && sted.id === start?.id) continue;
      const farge = interesse(sted.interesse).farge;
      // Med en rute blir de andre stedene små og bleke, men kan fortsatt trykkes på
      const klasse = ['sted-ikon', erKai && 'kai', harTur && 'bleik', sist.current.besokt.has(sted.id) && 'besokt'].filter(Boolean).join(' ');
      const icon = erMal
        ? malIkon(sted, sist.current.besokt.has(sted.id))
        : L.divIcon({
            className: klasse,
            html:
              `<span style="--farge:${farge}">${ikonHtml(sted.interesse, harTur ? 13 : erKai ? 19 : 16)}</span>` +
              (bareInteresse && !erKai ? `<b class="navnelapp">${sted.navn}</b>` : ''),
            iconSize: harTur ? [26, 26] : erKai ? [36, 36] : [32, 32],
            iconAnchor: erKai ? kaiAnker(sted.id, harTur ? 13 : 18) : undefined,
          });
      const markor = L.marker([sted.lat, sted.lng], {
        icon,
        title: sted.navn,
        zIndexOffset: erMal ? 500 : erKai ? 400 : 0,
        // Leses av klyngeikonet
        interesse: sted.interesse,
        bleik: harTur,
      } as L.MarkerOptions).on('click', () => sist.current.velg({ sted }));
      // Målet står alltid for seg selv
      if (erMal) {
        markor.bindTooltip(sted.navn, { direction: 'top', offset: [0, -16] }).addTo(lag);
        malRef.current = markor;
      } else {
        if (erKai) markor.addTo(lag);
        else iKlynge.push(markor);
        stedsmarkorerRef.current.set(sted.id, markor);
      }
    }

    klynge.addLayers(iKlynge);
  }, [rute, start, bareInteresse, kaier]);

  // Stedet som har kortet oppe, får en ring rundt markøren – også når klyngene tegner den på nytt
  const { fokusId } = props;
  useEffect(() => {
    const markor = fokusId ? stedsmarkorerRef.current.get(fokusId) : undefined;
    if (!markor) return;
    const merk = () => markor.getElement()?.classList.add('valgt');
    merk();
    markor.on('add', merk);
    return () => {
      markor.off('add', merk);
      markor.getElement()?.classList.remove('valgt');
    };
  }, [fokusId, rute, start, bareInteresse, kaier]);

  // Med bare én type steder: kartet går til dem, og de får navn der det er plass
  useEffect(() => {
    const kart = kartRef.current!;
    kart.getContainer().classList.toggle('en-interesse', bareInteresse !== null);
    if (!bareInteresse) return;
    const lapper = () => settNavnelapper(kart, sist.current.bunn);
    // Klyngene er ferdig delt når animasjonen er over
    let t = 0;
    const omLitt = () => {
      clearTimeout(t);
      t = window.setTimeout(lapper, 60);
    };
    kart.on('moveend', omLitt);
    klyngeRef.current!.on('animationend', omLitt);
    const avbryt = narStripaErTegnet(() => {
      const omrade = L.latLngBounds(steder.filter((s) => s.interesse === bareInteresse).map((s) => [s.lat, s.lng]));
      // Tittelen er borte over en åpen liste, men navnelappene under markørene trenger plass
      vis(omrade, { maxZoom: 15.5, paddingTopLeft: [40, 44], paddingBottomRight: [60, sist.current.bunn + 50] });
      omLitt();
    });
    return () => {
      avbryt();
      clearTimeout(t);
      kart.off('moveend', omLitt);
      klyngeRef.current!.off('animationend', omLitt);
    };
  }, [bareInteresse]);

  // Ny skjerm i stripa, eller tilbake fra en rute eller en liste: hele øya passes inn over den,
  // om du ikke har flyttet kartet selv
  const { oversikt } = props;
  const varOversiktRef = useRef(oversikt);
  useEffect(() => {
    const for_ = varOversiktRef.current;
    varOversiktRef.current = oversikt;
    if (!oversikt || for_ === oversikt) return;
    return narStripaErTegnet(() => {
      if (!selvFlyttetRef.current) visOya(true);
    });
  }, [oversikt]);

  // Naturen: en prikk der artene er funnet, større når det er flere. Stedene er skjult mens de vises
  const { naturprikker } = props;
  const viserNatur = naturprikker !== null;
  useEffect(() => {
    const kart = kartRef.current!;
    kart.getContainer().classList.toggle('viser-natur', viserNatur);
    if (!naturprikker) return;
    const lag = L.layerGroup(
      naturprikker.prikker.map(({ pos, antall }) => {
        const r = naturprikker.valgt ? 11 : Math.min(11, 4.5 + 1.7 * Math.sqrt(antall));
        const arter = antall === 1 ? '1 art' : `${antall} arter`;
        return L.marker(pos, {
          icon: L.divIcon({
            className: naturprikker.valgt ? 'naturprikk valgt' : 'naturprikk',
            html: `<span style="--farge:${naturprikker.farge};--r:${r}px"></span>`,
            iconSize: [36, 36],
          }),
          title: naturprikker.valgt ? 'Funnet omtrent her' : `${arter} funnet omtrent her`,
          interactive: !naturprikker.valgt,
          keyboard: !naturprikker.valgt,
        }).on('click', () => sist.current.velgPrikk(pos));
      }),
    ).addTo(kart);
    return () => {
      lag.remove();
    };
  }, [naturprikker]);
  // Lukkes naturen mens man har en rute, vises ruten igjen
  useEffect(() => {
    if (!viserNatur) return;
    return () => {
      if (!ruteRef.current || sist.current.folger) return;
      narStripaErTegnet(() => ruteRef.current && !selvFlyttetRef.current && vis(ruteRef.current.getBounds()));
    };
  }, [viserNatur]);

  // Der du er, når du ikke er på tur
  const { pos } = props;
  useEffect(() => {
    posisjonRef.current?.remove();
    posisjonRef.current = null;
    if (!pos || folger || !paKartet(pos)) return;
    posisjonRef.current = L.circleMarker(pos, {
      radius: 8,
      color: PERGAMENT,
      weight: 3,
      fillColor: '#2f4a7d',
      fillOpacity: 1,
      interactive: false,
    }).addTo(kartRef.current!);
  }, [pos, folger === null]);

  // Målet får en hake når man er fremme, uten å tegne stedene på nytt (så åpne kort blir stående)
  const { besokt } = props;
  useEffect(() => {
    const sted = rute?.stopp[0]?.sted;
    if (sted) malRef.current?.setIcon(malIkon(sted, besokt.has(sted.id)));
  }, [besokt, rute]);

  // Funne fortellinger blekkes inn, uten å tegne ruten på nytt
  const { funn } = props;
  useEffect(() => {
    for (const [navn, m] of fortellingMarkorerRef.current) m.setIcon(fortellingIkon(funn.has(navn)));
  }, [funn, underveis]);

  // Tegn ruten fra start til målet
  useEffect(() => {
    const lag = planLagRef.current!;
    lag.clearLayers();
    ruteRef.current = null;
    fortellingMarkorerRef.current.clear();

    if (!rute || !start || rute.linje.length < 2) return;
    L.marker([start.lat, start.lng], {
      icon: L.divIcon({ className: 'start-ikon', html: `<span>${ikonHtml('flagg', 16)}</span>`, iconSize: [32, 32] }),
    })
      .bindTooltip(`Start: ${start.navn}`)
      .addTo(lag);

    // Lys papirkant under ruten, så blekket står klart over veiene i kartet
    L.polyline(rute.linje, { color: PERGAMENT, weight: 11, opacity: 0.9, lineCap: 'round', lineJoin: 'round', interactive: false }).addTo(lag);
    const linje = L.polyline(rute.linje, {
      color: SINOBER,
      weight: 5,
      opacity: 1,
      lineCap: 'round',
      lineJoin: 'round',
      dashArray: FOTSPOR,
      className: 'reiserute',
    }).addTo(lag);
    ruteRef.current = linje;
    tegnInn(linje);
    for (const { fortelling: f } of underveis) {
      const m = L.marker([f.lat, f.lng], {
        icon: fortellingIkon(sist.current.funn.has(f.navn)),
        title: f.navn,
      })
        .on('click', () => sist.current.velg({ fortelling: f }))
        .addTo(lag);
      fortellingMarkorerRef.current.set(f.navn, m);
    }
    // Turmodus flytter kartet til deg; ellers vises hele ruten over stripa
    return narStripaErTegnet(() => {
      const { folger } = sist.current;
      // Starter turen nå, vises ruten uten bevegelse: ellers går den i veien for zoomingen inn til deg
      if (!folger?.pos) vis(linje.getBounds(), folger ? { animate: false } : {});
    });
  }, [rute, underveis, start]);

  // Lagene og tidspunktet for sol og vind
  const { lag, tid } = props;
  useEffect(() => {
    setMelding((m) => (m === UTEN_NETT ? '' : m));
    brukLagRef.current?.(lag);
  }, [lag]);
  useEffect(() => {
    if (tid) forholdRef.current?.settTid(tid);
    else forholdRef.current?.settTid(new Date());
  }, [tid]);

  // Kartet ligger i ro når et kort åpnes. Bare hvis kortet dekker det valgte punktet, flyttes
  // kartet så mye som trengs for at det synes – også når kortet dras opp
  const { fokus, bunn } = props;
  useEffect(() => {
    if (!fokus) return;
    const t = setTimeout(() => {
      const kart = kartRef.current!;
      // Valgt fra lista, men skjult i en klynge: zoom inn til det står for seg selv
      const markor = props.fokusId ? stedsmarkorerRef.current.get(props.fokusId) : undefined;
      if (markor && klyngeRef.current!.getVisibleParent(markor) instanceof L.MarkerCluster) {
        return klyngeRef.current!.zoomToShowLayer(markor);
      }
      const topp = Math.max(20, Math.min(110, kart.getSize().y - bunn - 90));
      kart.panInside(fokus, { paddingTopLeft: [30, topp], paddingBottomRight: [30, bunn + 30] });
    }, 120);
    return () => clearTimeout(t);
  }, [fokus?.[0], fokus?.[1], bunn]);

  // På tur følger kartet deg
  useEffect(() => {
    const kart = kartRef.current!;
    if (!folger) {
      if (folgerRef.current) {
        folgerRef.current.remove();
        folgerRef.current = null;
        malRef.current?.closeTooltip();
        if (ruteRef.current) vis(ruteRef.current.getBounds());
      }
      forrigeFremmeRef.current = false;
      setFolgerMeg(true);
      return;
    }
    // Uten posisjon viser vi ingen prikk; ruten blir stående i bildet
    if (!folger.pos) return;
    if (!folgerRef.current) {
      folgerRef.current = L.marker(folger.pos, {
        icon: L.divIcon({ className: 'meg-ikon', html: '<span></span>', iconSize: [34, 34] }),
        zIndexOffset: 1000,
      }).addTo(kart);
      if (paKartet(folger.pos)) kart.setView(folger.pos, 17);
    } else {
      folgerRef.current.setLatLng(folger.pos);
      // Ser man på et sted eller en fortelling, venter kartet til kortet er lukket
      if (folgerMeg && !sist.current.fokus && paKartet(folger.pos)) kart.panTo(midtForMeg(folger.pos), { animate: true });
    }
    // Fremme: navnet på målet vises over det
    if (folger.fremme !== forrigeFremmeRef.current) {
      kart.closePopup();
      if (folger.fremme) malRef.current?.openTooltip();
      else malRef.current?.closeTooltip();
      forrigeFremmeRef.current = folger.fremme;
    }
  }, [folger]);

  // Blir stripa høyere eller lavere på tur, er du fortsatt synlig over den
  useEffect(() => {
    const meg = sist.current.folger?.pos;
    if (!meg || !folgerRef.current || !folgerMeg || sist.current.fokus || !paKartet(meg)) return;
    const t = setTimeout(() => kartRef.current?.panTo(midtForMeg(meg), { animate: true }), 120);
    return () => clearTimeout(t);
  }, [bunn]);

  const visMinPosisjon = async () => {
    if (sist.current.folger) return folgMeg();
    setMelding('Finner posisjonen din …');
    try {
      const her = await sist.current.finnPos();
      if (!paKartet(her)) return setMelding('Du er ikke på Veierland nå, så du vises ikke på kartet.');
      setMelding('');
      selvFlyttetRef.current = true; // kartet blir der du er
      kartRef.current?.setView(her, 16);
    } catch (feil) {
      setMelding((feil as Error).message);
    }
  };

  return (
    <div className="kart-wrap">
      <div ref={elRef} className="kart" />
      <div className={folger || iPanel ? 'kartusj skjult' : 'kartusj'} aria-hidden="true">
        <strong>Veierland</strong>
        <span>Turer på øya</span>
      </div>
      {folger && (
        <div className={folger.varsel ? 'statuslinje varsel' : 'statuslinje'}>
          <span>{folger.status}</span>
          {folger.lyd && (
            <button
              onClick={folger.lyd.veksle}
              aria-pressed={folger.lyd.pa}
              title={folger.lyd.pa ? 'Ikke les opp fortellingene' : 'Les opp fortellingene'}
              aria-label={folger.lyd.pa ? 'Ikke les opp fortellingene' : 'Les opp fortellingene'}
            >
              <Ikon id={folger.lyd.pa ? 'lyd' : 'lydAv'} storrelse={18} />
            </button>
          )}
          <button onClick={folger.avslutt} title={folger.avsluttTittel} aria-label={folger.avsluttTittel}>
            <Ikon id="stopp" storrelse={18} />
          </button>
        </div>
      )}
      {!folger && melding && (
        <div className="statuslinje" role="status">
          <span>{melding}</span>
        </div>
      )}
      {folger?.pos && !folgerMeg && (
        <button className="folg-meg" onClick={folgMeg}>
          Følg meg
        </button>
      )}
      <button className="posisjon-knapp" onClick={visMinPosisjon} title="Vis min posisjon" aria-label="Vis min posisjon">
        <Kompass />
      </button>
    </div>
  );
}

/** Klynge: hvit med farget kant og antall, så den ikke forveksles med turens nummererte stopp.
 *  Fargen er typens hvis alle stedene er like, ellers havblått. */
function lagKlyngeIkon(klynge: L.MarkerCluster) {
  const valg = klynge.getAllChildMarkers().map((m) => m.options as L.MarkerOptions & { interesse: InteresseId; bleik: boolean });
  const typer = new Set(valg.map((o) => o.interesse));
  const enType = typer.size === 1 ? valg[0].interesse : null;
  const farge = enType ? interesse(enType).farge : BLEKK;
  const bleik = valg.every((o) => o.bleik);
  const antall = klynge.getChildCount();
  return L.divIcon({
    className: bleik ? 'klynge-ikon bleik' : 'klynge-ikon',
    html: `<span style="--farge:${farge}">${enType ? ikonHtml(enType, 13) : ''}<b>${antall}</b></span>`,
    iconSize: bleik ? [30, 30] : [36, 36],
  });
}

/** Målet: stedets ikon i typens farge, eller sinoberstempel med hake når man er fremme */
function malIkon(sted: Sted, besokt: boolean) {
  const farge = interesse(sted.interesse).farge;
  return L.divIcon({
    className: besokt ? 'stopp-ikon besokt' : 'stopp-ikon',
    html: besokt
      ? `<span>${ikonHtml('hake', 16)}</span>`
      : `<span style="background:${farge}">${ikonHtml(sted.interesse, 16)}</span>`,
    iconSize: [32, 32],
  });
}

/** Fortelling langs ruten: blyantstrek til den er funnet, så sinober */
function fortellingIkon(funnet: boolean) {
  return L.divIcon({
    className: funnet ? 'fortelling-ikon funnet' : 'fortelling-ikon',
    html: `<span>${ikonHtml('fortelling', 12)}</span>`,
    iconSize: [22, 22],
  });
}

/** Ruten blekkes inn fra start til mål, og står deretter som fotspor */
function tegnInn(linje: L.Polyline) {
  const sti = linje.getElement() as SVGPathElement | undefined;
  if (!sti || !sti.getTotalLength || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  // Skjult til kartet har zoomet til turen, så lengden stemmer med det som tegnes
  sti.style.strokeDasharray = '0 100000';
  const ferdig = () => {
    clearTimeout(start);
    clearTimeout(slutt);
    sti.classList.remove('tegnes');
    sti.style.strokeDasharray = '';
    sti.style.strokeDashoffset = '';
  };
  const start = setTimeout(() => {
    const lengde = sti.getTotalLength();
    sti.style.strokeDasharray = `${lengde}`;
    sti.style.strokeDashoffset = `${lengde}`;
    sti.getBoundingClientRect();
    sti.classList.add('tegnes');
    sti.addEventListener('animationend', ferdig, { once: true });
  }, 350);
  const slutt = setTimeout(ferdig, 2000);
  linje.once('remove', ferdig);
}


/** Sett navnelappene på markørene som står for seg selv, der de får plass */
function settNavnelapper(kart: L.Map, bunn: number) {
  const el = kart.getContainer();
  const boks = (e: Element): Boks => {
    const r = e.getBoundingClientRect();
    return { x1: r.left, y1: r.top, x2: r.right, y2: r.bottom };
  };
  const synlig = (e: Element) => getComputedStyle(e).display !== 'none' && Number(getComputedStyle(e).opacity) > 0.3;
  // Er et sted oppkalt etter grenda, holder det med ett navn
  const navn = new Set([...el.querySelectorAll('.navnelapp')].map((l) => l.textContent));
  for (const g of el.querySelectorAll('.kartnavn-grend')) g.classList.toggle('dobbel', navn.has(g.textContent));
  const hindre = [
    ...el.querySelectorAll('.klynge-ikon, .sted-ikon.kai, .kartnavn-grend'),
    ...document.querySelectorAll('.kartusj, .posisjon-knapp, .leaflet-control-scale, .leaflet-control-attribution'),
  ].filter(synlig).map(boks);
  const lapper = [...el.querySelectorAll<HTMLElement>('.navnelapp')];
  const punkter = lapper.map((l) => {
    const m = boks(l.parentElement!);
    return { x: (m.x1 + m.x2) / 2, y: (m.y1 + m.y2) / 2, r: (m.x2 - m.x1) / 2, b: l.offsetWidth, h: l.offsetHeight };
  });
  const { x, y } = kart.getSize();
  const sider = plasserLapper(punkter, hindre, { x1: 12, y1: 12, x2: x - 12, y2: y - bunn - 6 });
  lapper.forEach((l, i) => (l.dataset.side = sider[i] ?? ''));
}

/** Kjør når stripa nederst har fått den nye høyden sin: to bilder etter at React har tegnet den */
function narStripaErTegnet(gjor: () => void): () => void {
  let id = requestAnimationFrame(() => (id = requestAnimationFrame(gjor)));
  return () => cancelAnimationFrame(id);
}

/**
 * Hvor langt kartet må flyttes langs én akse for at øya (fra–til, i piksler) ikke skal bli borte fra
 * det synlige stykket. Får hele øya plass, blir hele værende i bildet, med litt ekstra luft foran
 * (til tittelen); er man zoomet inn, kan kanten av øya dras inn til midten.
 */
function tilbakeTilOya(fra: number, til: number, synlig: number, foran = 0): number {
  const lengde = til - fra;
  const fritt = lengde < synlig ? synlig - lengde + 20 : synlig / 2;
  if (fra > fritt + foran) return fra - fritt - foran;
  if (synlig - til > fritt) return til - synlig + fritt;
  return 0;
}
