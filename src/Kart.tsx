import { useEffect, useRef } from 'react';
import L from 'leaflet';

import 'leaflet/dist/leaflet.css';
import 'leaflet.markercluster';
import 'leaflet.markercluster/dist/MarkerCluster.css';
import { turer, type Tur } from './ferdigeTurer';
import { interesse, type InteresseId } from './interesser';
import { steder, type Sted, type Startpunkt } from './steder';
import { kanNas, type PlanlagtTur } from './planlegg';
import LesOppKnapp from './LesOppKnapp';
import BildeMedKreditt from './BildeMedKreditt';
import { bildeHtml } from './bilder';
import { Ikon, ikonHtml } from './ikoner';
import Kompass from './Kompass';
import { leggTilKartnavn } from './kartnavnLag';
import { AVKRYSNING, FORHOLD, SKOGVALG, lagreKartlag, lesKartlag, type Kartlagvalg } from './kartlag';
import { lagForhold, type Forhold, type Forholdsinfo } from './forhold/forhold';
import type { Fortelling, Underveis } from './fortellinger';
import type { LatLng } from './veinett';

/** Farger i kartet, samme som i style.css */
const BLEKK = '#2a1f16';
const SINOBER = '#a8321c';
const PERGAMENT = '#faf3e1';
/** Prikkene i ruten når den er tegnet inn: fotspor */
const FOTSPOR = '0.1 11';

export type Fane = 'planlegg' | 'ferdige';

/** Noe kartet følger langs turen: figuren i avspillingen, eller deg selv på tur */
export type Folger = {
  pos: LatLng;
  ikon: 'gaende' | 'meg';
  /** Indeks i turens stopp som skal fremheves, ellers null */
  stopp: number | null;
  fortelling: Fortelling | null;
  lukkFortelling?: () => void;
  /** Om fortellingen som vises leses opp akkurat nå */
  leserOpp?: boolean;
  /** «Funn 3 av 12» når fortellingen er funnet på tur */
  funn?: string;
  /** Bryter for å lese fortellingene høyt av seg selv (på tur) */
  lyd?: { pa: boolean; veksle: () => void };
  status: string;
  /** Vis statusen som en advarsel */
  varsel?: boolean;
  avslutt: () => void;
  avsluttTittel: string;
};

type Props = {
  fane: Fane;
  valgtTur: Tur | null;
  velgTur: (id: string) => void;
  planlagt: PlanlagtTur | null;
  underveis: Underveis[];
  start: Startpunkt;
  folger: Folger | null;
  /** Piksler nederst i kartet som dekkes av panelet (arket på mobil) */
  bunn: number;
  /** Om kartet skal vise hele turen når den endres; ikke når man endrer den fra kartet */
  tilpass: boolean;
  endreSted: (id: string, leggTil: boolean) => void;
  /** Når man trykker på et sted i kartet */
  stedTrykket: () => void;
  /** Stedene som er huket av i dag */
  besokt: Set<string>;
  /** Fortellingene som er funnet i dag, etter navn */
  funn: Set<string>;
};

const VEIERLAND: L.LatLngBoundsExpression = [[59.133, 10.335], [59.17, 10.368]];
/** Området eventyrkartet er tegnet for (kartbitene i public/eventyrkart) */
const EVENTYRKART: L.LatLngBoundsExpression = [[59.1309, 10.3272], [59.1731, 10.3765]];

export default function Kart(props: Props) {
  const { fane, valgtTur, velgTur, planlagt, underveis, start, folger, tilpass } = props;
  const elRef = useRef<HTMLDivElement>(null);
  const kartRef = useRef<L.Map | null>(null);
  const turLagRef = useRef<L.LayerGroup | null>(null);
  const linjerRef = useRef<Map<string, L.Polyline>>(new Map());
  const planLagRef = useRef<L.LayerGroup | null>(null);
  const stederLagRef = useRef<L.LayerGroup | null>(null);
  const klyngeRef = useRef<L.MarkerClusterGroup | null>(null);
  const posisjonRef = useRef<L.CircleMarker | null>(null);
  const ruteRef = useRef<L.Polyline | null>(null);
  const stoppMarkorerRef = useRef<L.Marker[]>([]);
  const folgerRef = useRef<L.Marker | null>(null);
  const fortellingMarkorerRef = useRef<Map<string, L.Marker>>(new Map());
  const forrigeStoppRef = useRef<number | null>(null);

  // Siste verdier, så markører og kort laget tidligere bruker dem
  const sist = useRef(props);
  sist.current = props;
  /** Luft rundt turen når kartet zoomer til den, over arket nederst */
  const kant = (): L.FitBoundsOptions => ({ paddingTopLeft: [30, 104], paddingBottomRight: [80, sist.current.bunn + 20] });

  // Har man flyttet kartet selv, lar vi det ligge når arket endrer høyde
  const autoRef = useRef(0);
  const selvFlyttetRef = useRef(false);
  const vis = (omrade: L.LatLngBoundsExpression) => {
    const kart = kartRef.current!;
    autoRef.current = Date.now();
    selvFlyttetRef.current = false;
    kart.fitBounds(omrade, kant());
  };

  // Opprett kartet én gang
  useEffect(() => {
    // Start med hele øya i bildet, litt over arket som dekker bunnen av kartet
    const kart = L.map(elRef.current!, { zoomControl: false, zoomSnap: 0.5, minZoom: 12 }).fitBounds(VEIERLAND, {
      paddingTopLeft: [10, 10],
      paddingBottomRight: [10, sist.current.bunn + 10],
    });
    L.control.zoom({ position: 'topright' }).addTo(kart);
    L.control.scale({ position: 'topright', imperial: false, maxWidth: 110 }).addTo(kart);

    // Eventyrkartet: vårt eget tegnede kart over øya, laget med verktoy/eventyrkart, for zoom 12–18.
    // Grunnkartet ligger nederst; trærne og husene er egne gjennomsiktige lag oppå, og
    // stedsnavnene et eget lag, så de kan slås av og på.
    // zIndex holder rekkefølgen fast: grunnkart, skogbunn, trær, hus
    const fliser = (mappe: string, zIndex: number, attribution?: string, maxNativeZoom = 18) =>
      L.tileLayer(`/${mappe}/{z}/{x}/{y}.webp`, { minZoom: 12, maxNativeZoom, maxZoom: 18, bounds: EVENTYRKART, zIndex, attribution });
    fliser('eventyrkart', 1, 'Tegnet etter &copy; <a href="https://www.kartverket.no/">Kartverket</a>').addTo(kart);
    kart.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');
    const navnerute = leggTilKartnavn(kart);
    const valg = lesKartlag();
    const lagFliser = {
      // Skogbunnen er en myk flate: zoom 17 forstørres på zoom 18
      gronn: fliser('eventyrkart-skog', 2, undefined, 17),
      traer: fliser('eventyrkart-traer', 3),
      hus: fliser('eventyrkart-hus', 4),
    };
    const bruk = (v: Kartlagvalg) => {
      const pa = { traer: v.skog === 'traer', gronn: v.skog === 'gronn', hus: v.hus };
      for (const id of ['gronn', 'traer', 'hus'] as const) {
        if (pa[id]) lagFliser[id].addTo(kart);
        else lagFliser[id].remove();
      }
      navnerute.style.display = v.navn ? '' : 'none';
      forhold.settSol(v.sol);
      forhold.settVind(v.vind);
    };
    const knapp = lagKartlagknapp(valg, (ny) => {
      bruk(ny);
      lagreKartlag(ny);
    }, (tid) => forhold.settTid(tid));
    const forhold: Forhold = lagForhold(kart, (info) => knapp.visInfo(info));
    knapp.addTo(kart);
    bruk(valg);

    const turLag = L.layerGroup();
    for (const tur of turer) {
      const linje = L.polyline(tur.linje, { color: BLEKK, weight: 3, opacity: 0.5, dashArray: '6 6' })
        .bindTooltip(tur.navn, { sticky: true })
        .on('click', () => velgTur(tur.id))
        .addTo(turLag);
      linjerRef.current.set(tur.id, linje);
    }
    turLagRef.current = turLag;

    stederLagRef.current = L.layerGroup().addTo(kart);
    // Steder som ligger tett slås sammen til én markør med antall, og deles når man zoomer inn
    klyngeRef.current = L.markerClusterGroup({
      maxClusterRadius: 50,
      showCoverageOnHover: false,
      zoomToBoundsOnClick: false,
      iconCreateFunction: lagKlyngeIkon,
    }).addTo(kart);
    // Trykk på en klynge zoomer inn over arket; er man helt inne, spres stedene ut
    klyngeRef.current.on('clusterclick', (e: L.LeafletEvent) => {
      const klynge = (e as L.LeafletEvent & { layer: L.MarkerCluster }).layer;
      if (kart.getZoom() >= kart.getMaxZoom() - 0.01) klynge.spiderfy();
      else kart.fitBounds(klynge.getBounds(), { ...kant(), maxZoom: kart.getMaxZoom() });
    });

    kart.on('movestart', () => {
      if (Date.now() - autoRef.current > 600) selvFlyttetRef.current = true;
    });
    // Fortellingene vises først når man har zoomet inn, så kartet ikke blir fullt
    const zoomKlasse = () => kart.getContainer().classList.toggle('langt-ute', kart.getZoom() < 14.5);
    kart.on('zoomend', zoomKlasse);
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

    kartRef.current = kart;
    return () => {
      kart.remove();
      linjerRef.current.clear();
    };
  }, [velgTur]);

  // Ferdige turer vises bare i sin fane
  useEffect(() => {
    const kart = kartRef.current!;
    const turLag = turLagRef.current!;
    if (fane === 'ferdige') turLag.addTo(kart);
    else turLag.remove();
  }, [fane]);

  // Stedene på øya med ikon etter type. Turens stopp får nummer; de andre blir små og bleke
  // når det finnes en tur, men kan fortsatt trykkes på og legges til.
  useEffect(() => {
    const lag = stederLagRef.current!;
    const klynge = klyngeRef.current!;
    lag.clearLayers();
    klynge.clearLayers();
    stoppMarkorerRef.current = [];
    const iKlynge: L.Marker[] = [];
    if (fane === 'ferdige' && valgtTur) return;
    const redigerbar = fane === 'planlegg';
    const nummer = new Map(redigerbar ? planlagt?.stopp.map((s, n) => [s.sted.id, n]) : []);
    const harTur = nummer.size > 0;

    for (const sted of steder) {
      const n = nummer.get(sted.id);
      const farge = interesse(sted.interesse).farge;
      // Steder utenfor turen er ukjent land: tegnet med blyant til man har vært der
      const klasse = ['sted-ikon', harTur && 'bleik', sist.current.besokt.has(sted.id) && 'besokt'].filter(Boolean).join(' ');
      const icon =
        n !== undefined
          ? stoppIkon(sted, n, sist.current.besokt.has(sted.id))
          : L.divIcon({
              className: klasse,
              html: `<span style="--farge:${farge}">${ikonHtml(sted.interesse, harTur ? 13 : 16)}</span>`,
              iconSize: harTur ? [26, 26] : [32, 32],
            });
      const markor = L.marker([sted.lat, sted.lng], {
        icon,
        title: sted.navn,
        zIndexOffset: n !== undefined ? 500 : 0,
        // Leses av klyngeikonet
        interesse: sted.interesse,
        bleik: harTur,
      } as L.MarkerOptions)
        .bindPopup(() => stedKort(sted, n, redigerbar), {
          maxWidth: 260,
          autoPanPaddingTopLeft: [20, 20],
          autoPanPaddingBottomRight: [20, sist.current.bunn + 20],
        })
        .on('click', () => sist.current.stedTrykket());
      // Turens stopp står alltid for seg selv, med nummer
      if (n !== undefined) markor.addTo(lag);
      else iKlynge.push(markor);
      if (n !== undefined) {
        markor.bindTooltip(`${n + 1}. ${sted.navn}`, { direction: 'top', offset: [0, -16] });
        stoppMarkorerRef.current[n] = markor;
      }
    }

    klynge.addLayers(iKlynge);

    // Kortet som åpnes når man trykker på et sted
    function stedKort(sted: Sted, n: number | undefined, redigerbar: boolean) {
      const i = interesse(sted.interesse);
      const kort = document.createElement('div');
      kort.className = 'sted-kort';
      kort.innerHTML =
        (sted.bilde ? bildeHtml(sted.bilde, sted.navn) : '') +
        `<div class="sted-type" style="color:${i.farge}">${ikonHtml(sted.interesse, 16)} ${i.navn}${sted.anbefalt ? ` · ${ikonHtml('stjerne', 14)} Anbefalt` : ''}</div>` +
        `<strong>${n !== undefined ? `${n + 1}. ` : ''}${sted.navn}</strong><p>${sted.beskrivelse}</p>` +
        (sted.nettside ? `<a href="${sted.nettside}" target="_blank" rel="noreferrer">Nettside</a>` : '');
      if (!redigerbar) return kort;
      if (!kanNas(sted)) {
        kort.insertAdjacentHTML('beforeend', '<p class="kan-ikke">Kan ikke nås til fots.</p>');
        return kort;
      }
      const knapp = document.createElement('button');
      knapp.className = n !== undefined ? 'fjern' : 'legg-til';
      knapp.textContent = n !== undefined ? 'Fjern fra turen' : 'Legg til i turen';
      knapp.onclick = () => {
        kartRef.current?.closePopup();
        sist.current.endreSted(sted.id, n === undefined);
      };
      kort.append(knapp);
      return kort;
    }
  }, [planlagt, fane, valgtTur]);

  // Avhukede stopp får en hake, uten å tegne stedene på nytt (så åpne kort blir stående)
  const { besokt } = props;
  useEffect(() => {
    if (fane !== 'planlegg' || !planlagt) return;
    stoppMarkorerRef.current.forEach((m, n) => {
      const sted = planlagt.stopp[n]?.sted;
      if (sted) m.setIcon(stoppIkon(sted, n, besokt.has(sted.id)));
    });
  }, [besokt, planlagt, fane]);

  // Funne fortellinger blekkes inn, uten å tegne ruten på nytt
  const { funn } = props;
  useEffect(() => {
    for (const [navn, m] of fortellingMarkorerRef.current) m.setIcon(fortellingIkon(funn.has(navn)));
  }, [funn, underveis]);

  // Fremhev valgt ferdig tur
  useEffect(() => {
    const kart = kartRef.current;
    if (!kart || fane !== 'ferdige') return;
    for (const [id, linje] of linjerRef.current) {
      const valgt = id === valgtTur?.id;
      linje.setStyle({
        color: valgt ? SINOBER : BLEKK,
        weight: valgt ? 5 : 3,
        opacity: valgtTur ? (valgt ? 1 : 0.25) : 0.5,
        dashArray: valgt ? FOTSPOR : '6 6',
      });
      if (valgt) {
        linje.bringToFront();
        vis(linje.getBounds());
      }
    }
  }, [valgtTur, fane]);

  // Tegn planlagt tur med nummererte stopp
  useEffect(() => {
    const kart = kartRef.current!;
    const lag = planLagRef.current!;
    lag.clearLayers();
    ruteRef.current = null;
    fortellingMarkorerRef.current.clear();
    if (fane !== 'planlegg') return;

    L.marker([start.lat, start.lng], {
      icon: L.divIcon({ className: 'start-ikon', html: `<span>${ikonHtml('flagg', 16)}</span>`, iconSize: [32, 32] }),
    })
      .bindTooltip(`Start: ${start.navn}`)
      .addTo(lag);
    if (!planlagt || planlagt.linje.length < 2) return;

    // Lys papirkant under ruten, så blekket står klart over veiene i kartet
    L.polyline(planlagt.linje, { color: PERGAMENT, weight: 11, opacity: 0.9, lineCap: 'round', lineJoin: 'round', interactive: false }).addTo(lag);
    const linje = L.polyline(planlagt.linje, {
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
        .bindPopup(`<div class="sted-kort"><div class="sted-type">${ikonHtml('fortelling', 16)} Fortelling</div><strong>${f.navn}</strong><p>${f.tekst.replace(/\n+/g, '<br><br>')}</p></div>`, { maxWidth: 260 })
        .addTo(lag);
      fortellingMarkorerRef.current.set(f.navn, m);
    }
    // Endrer man turen fra kartet, flytter ikke kartet seg med mindre turen går ut av bildet
    if (tilpass || !kart.getBounds().contains(linje.getBounds())) vis(linje.getBounds());
  }, [planlagt, underveis, start, fane]);

  // Når arket har fått ny høyde, vises turen (eller øya) i det synlige området igjen
  useEffect(() => {
    if (sist.current.folger || selvFlyttetRef.current) return;
    const tid = setTimeout(() => vis(ruteRef.current?.getBounds() ?? VEIERLAND), 320);
    return () => clearTimeout(tid);
  }, [props.bunn]);

  // Kartet følger figuren i avspillingen, eller deg selv på tur
  useEffect(() => {
    const kart = kartRef.current!;
    if (!folger) {
      if (folgerRef.current) {
        folgerRef.current.remove();
        folgerRef.current = null;
        stoppMarkorerRef.current.forEach((m) => m.closeTooltip());
        if (ruteRef.current) vis(ruteRef.current.getBounds());
      }
      forrigeStoppRef.current = null;
      return;
    }
    if (!folgerRef.current) {
      const html = folger.ikon === 'gaende' ? `<span>${ikonHtml('gaende', 20)}</span>` : '<span></span>';
      folgerRef.current = L.marker(folger.pos, {
        icon: L.divIcon({ className: `${folger.ikon}-ikon`, html, iconSize: [34, 34] }),
        zIndexOffset: 1000,
      }).addTo(kart);
      kart.setView(folger.pos, folger.ikon === 'meg' ? 17 : 16);
    } else {
      folgerRef.current.setLatLng(folger.pos);
      kart.panTo(folger.pos, { animate: folger.ikon === 'meg' });
    }
    if (folger.stopp !== forrigeStoppRef.current) {
      kart.closePopup();
      stoppMarkorerRef.current.forEach((m) => m.closeTooltip());
      if (folger.stopp !== null) stoppMarkorerRef.current[folger.stopp]?.openTooltip();
      forrigeStoppRef.current = folger.stopp;
    }
  }, [folger]);

  const visMinPosisjon = () => {
    const kart = kartRef.current;
    if (!kart || !navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const pos: L.LatLngTuple = [coords.latitude, coords.longitude];
        posisjonRef.current?.remove();
        posisjonRef.current = L.circleMarker(pos, {
          radius: 8,
          color: PERGAMENT,
          weight: 3,
          fillColor: '#2f4a7d',
          fillOpacity: 1,
        }).addTo(kart);
        kart.setView(pos, 16);
      },
      () => alert('Fikk ikke tilgang til posisjonen din.'),
      { enableHighAccuracy: true },
    );
  };

  return (
    <div className="kart-wrap">
      <div ref={elRef} className="kart" />
      <div className={folger ? 'kartusj skjult' : 'kartusj'} aria-hidden="true">
        <strong>Veierland</strong>
        <span>Turer på øya</span>
      </div>
      {folger?.fortelling && (
        <div className="fortelling-kort" key={folger.fortelling.navn}>
          {folger.lukkFortelling && (
            <button className="lukk" onClick={folger.lukkFortelling} title="Lukk" aria-label="Lukk fortellingen">
              <Ikon id="lukk" storrelse={20} />
            </button>
          )}
          <strong>
            <Ikon id="fortelling" storrelse={18} /> {folger.fortelling.navn}
          </strong>
          {folger.fortelling.bilde && <BildeMedKreditt bilde={folger.fortelling.bilde} alt={folger.fortelling.navn} />}
          <p>{folger.fortelling.tekst}</p>
          <div className="kort-fot">
            <LesOppKnapp fortelling={folger.fortelling} leserNa={folger.leserOpp} />
            {folger.funn && <span className="funn">{folger.funn}</span>}
          </div>
        </div>
      )}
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

/** Milepæl: nummerert stopp på turen, med type – eller sinoberstempel med hake når det er besøkt */
function stoppIkon(sted: Sted, n: number, besokt: boolean) {
  const farge = interesse(sted.interesse).farge;
  return L.divIcon({
    className: besokt ? 'stopp-ikon besokt' : 'stopp-ikon',
    html: besokt
      ? `<span>${n + 1}<i>${ikonHtml('hake', 11)}</i></span>`
      : `<span style="background:${farge}">${n + 1}<i style="color:${farge}">${ikonHtml(sted.interesse, 11)}</i></span>`,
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

/** Knappen i kartet som endrer lagene: et ark med valg for skogen, avkrysning for hus og navn,
 *  og sol og vind med et klokkeslett man kan dra i */
function lagKartlagknapp(
  start: Kartlagvalg,
  endre: (valg: Kartlagvalg) => void,
  endreTid: (tid: Date) => void,
): L.Control & { visInfo(info: Forholdsinfo): void } {
  const valg = { ...start };
  const info = document.createElement('p');
  info.className = 'forhold-info';
  info.setAttribute('aria-live', 'polite');
  const tidsrad = document.createElement('label');
  tidsrad.className = 'forhold-tid';
  const oppdaterSynlig = () => {
    tidsrad.hidden = !(valg.sol || valg.vind);
    info.hidden = tidsrad.hidden;
  };
  const Kontroll = L.Control.extend({
    onAdd() {
      const boks = L.DomUtil.create('div', 'kartlag leaflet-control');
      const knapp = L.DomUtil.create('button', 'kartlag-knapp', boks);
      knapp.type = 'button';
      knapp.title = 'Vis og skjul i kartet';
      knapp.setAttribute('aria-label', 'Vis og skjul i kartet');
      knapp.setAttribute('aria-expanded', 'false');
      knapp.innerHTML = ikonHtml('lag', 22);
      const ark = L.DomUtil.create('div', 'kartlag-ark', boks);
      ark.hidden = true;

      const avkrysning = (tittel: string, liste: { id: 'hus' | 'navn' | 'sol' | 'vind'; navn: string }[]) => {
        const gruppe = L.DomUtil.create('fieldset', 'kartlag-gruppe', ark);
        L.DomUtil.create('legend', '', gruppe).textContent = tittel;
        for (const { id, navn } of liste) {
          const rad = L.DomUtil.create('label', 'kartlag-valg', gruppe);
          const boksen = L.DomUtil.create('input', '', rad) as HTMLInputElement;
          boksen.type = 'checkbox';
          boksen.checked = valg[id];
          boksen.onchange = () => {
            valg[id] = boksen.checked;
            oppdaterSynlig();
            endre({ ...valg });
          };
          rad.append(navn);
        }
        return gruppe;
      };
      const forhold = avkrysning('Sol og vind', FORHOLD);

      // Klokkeslett i dag: nå og fram til 18 timer fram i tid, i halvtimer
      const tekst = document.createElement('span');
      const glider = document.createElement('input');
      glider.type = 'range';
      glider.min = '0';
      glider.max = '36';
      glider.step = '1';
      glider.value = '0';
      glider.setAttribute('aria-label', 'Klokkeslett for sol og vind');
      const settTekst = () => {
        const n = Number(glider.value);
        const t = new Date(Date.now() + n * 30 * 60000);
        if (n > 0) t.setMinutes(t.getMinutes() < 30 ? 0 : 30, 0, 0);
        tekst.textContent = n === 0 ? 'Nå' : `kl. ${t.toLocaleTimeString('nb-NO', { hour: '2-digit', minute: '2-digit' })}`;
        return t;
      };
      settTekst();
      glider.oninput = () => settTekst();
      glider.onchange = () => endreTid(settTekst());
      tidsrad.append(tekst, glider);
      forhold.append(tidsrad, info);
      oppdaterSynlig();

      const skog = L.DomUtil.create('fieldset', 'kartlag-gruppe', ark);
      L.DomUtil.create('legend', '', skog).textContent = 'Skog';
      for (const { id, navn } of SKOGVALG) {
        const rad = L.DomUtil.create('label', 'kartlag-valg', skog);
        const radio = L.DomUtil.create('input', '', rad) as HTMLInputElement;
        radio.type = 'radio';
        radio.name = 'kartlag-skog';
        radio.checked = valg.skog === id;
        radio.onchange = () => {
          if (!radio.checked) return;
          valg.skog = id;
          endre({ ...valg });
        };
        rad.append(navn);
      }

      avkrysning('Vis i kartet', AVKRYSNING);

      knapp.onclick = () => {
        ark.hidden = !ark.hidden;
        knapp.setAttribute('aria-expanded', String(!ark.hidden));
      };
      L.DomEvent.disableClickPropagation(boks);
      L.DomEvent.disableScrollPropagation(boks);
      return boks;
    },
  });
  const visInfo = ({ linjer, feil }: Forholdsinfo) => {
    info.replaceChildren();
    for (const l of linjer) {
      const s = document.createElement('span');
      s.textContent = l;
      info.append(s);
    }
    if (feil) {
      const s = document.createElement('span');
      s.className = 'feil';
      s.textContent = feil;
      info.append(s);
    }
  };
  return Object.assign(new Kontroll({ position: 'topright' }), { visInfo });
}
