import { useEffect, useRef } from 'react';
import L from 'leaflet';

import 'leaflet/dist/leaflet.css';
import 'leaflet.markercluster';
import 'leaflet.markercluster/dist/MarkerCluster.css';
import { turer, vanskelighetFarge, type Tur } from './ferdigeTurer';
import { interesse, type InteresseId } from './interesser';
import { steder, type Sted, type Startpunkt } from './steder';
import { kanNas, type PlanlagtTur } from './planlegg';
import LesOppKnapp from './LesOppKnapp';
import BildeMedKreditt from './BildeMedKreditt';
import { bildeHtml } from './bilder';
import { Ikon, ikonHtml } from './ikoner';
import type { Fortelling, Underveis } from './fortellinger';
import type { LatLng } from './veinett';

/** Farger i kartet, samme som i style.css */
const HAV = '#0f4c5c';
const KORALL = '#e76f51';
const SAND = '#fbf7ef';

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
};

const VEIERLAND: L.LatLngBoundsExpression = [[59.133, 10.335], [59.17, 10.368]];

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
  const forrigeStoppRef = useRef<number | null>(null);

  // Siste verdier, så markører og kort laget tidligere bruker dem
  const sist = useRef(props);
  sist.current = props;
  /** Luft rundt turen når kartet zoomer til den, over arket nederst */
  const kant = (): L.FitBoundsOptions => ({ paddingTopLeft: [30, 30], paddingBottomRight: [30, sist.current.bunn + 20] });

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
    const kart = L.map(elRef.current!, { zoomControl: false, zoomSnap: 0.5 }).fitBounds(VEIERLAND, {
      paddingTopLeft: [10, 10],
      paddingBottomRight: [10, sist.current.bunn + 10],
    });
    L.control.zoom({ position: 'topright' }).addTo(kart);

    L.tileLayer('https://cache.kartverket.no/v1/wmts/1.0.0/topo/default/webmercator/{z}/{y}/{x}.png', {
      maxZoom: 18,
      attribution: '&copy; <a href="https://www.kartverket.no/">Kartverket</a>, &copy; OpenStreetMap',
    }).addTo(kart);

    const turLag = L.layerGroup();
    for (const tur of turer) {
      const linje = L.polyline(tur.linje, { color: HAV, weight: 4, opacity: 0.35 })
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
      const icon =
        n !== undefined
          ? stoppIkon(sted, n, sist.current.besokt.has(sted.id))
          : L.divIcon({
              className: harTur ? 'sted-ikon bleik' : 'sted-ikon',
              html: `<span style="background:${farge}">${ikonHtml(sted.interesse, harTur ? 12 : 15)}</span>`,
              iconSize: harTur ? [22, 22] : [28, 28],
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
        `<div class="sted-type" style="color:${i.farge}">${ikonHtml(sted.interesse, 14)} ${i.navn}${sted.anbefalt ? ' · ★ Anbefalt' : ''}</div>` +
        `<strong>${n !== undefined ? `${n + 1}. ` : ''}${sted.navn}</strong><p>${sted.beskrivelse}</p>` +
        (sted.nettside ? `<a href="${sted.nettside}" target="_blank" rel="noreferrer">Nettside</a>` : '');
      if (!redigerbar) return kort;
      if (!kanNas(sted)) {
        kort.insertAdjacentHTML('beforeend', '<p class="kan-ikke">Kan ikke nås til fots.</p>');
        return kort;
      }
      const knapp = document.createElement('button');
      knapp.className = n !== undefined ? 'fjern' : 'legg-til';
      knapp.textContent = n !== undefined ? '− Fjern fra turen' : '+ Legg til i turen';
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

  // Fremhev valgt ferdig tur
  useEffect(() => {
    const kart = kartRef.current;
    if (!kart || fane !== 'ferdige') return;
    for (const [id, linje] of linjerRef.current) {
      const valgt = id === valgtTur?.id;
      linje.setStyle({
        color: valgt ? vanskelighetFarge[valgtTur!.vanskelighet] ?? HAV : HAV,
        weight: valgt ? 6 : 4,
        opacity: valgtTur ? (valgt ? 1 : 0.2) : 0.35,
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
    if (fane !== 'planlegg') return;

    L.marker([start.lat, start.lng], {
      icon: L.divIcon({ className: 'start-ikon', html: '<span>⚑</span>', iconSize: [30, 30] }),
    })
      .bindTooltip(`Start: ${start.navn}`)
      .addTo(lag);
    if (!planlagt || planlagt.linje.length < 2) return;

    // Hvit kant under ruten, så den synes godt mot det gule og grønne i kartet
    L.polyline(planlagt.linje, { color: '#fff', weight: 10, opacity: 0.85, lineCap: 'round', lineJoin: 'round', interactive: false }).addTo(lag);
    const linje = L.polyline(planlagt.linje, { color: KORALL, weight: 6, opacity: 0.95, lineCap: 'round', lineJoin: 'round' }).addTo(lag);
    ruteRef.current = linje;
    for (const { fortelling: f } of underveis) {
      L.marker([f.lat, f.lng], {
        icon: L.divIcon({ className: 'fortelling-ikon', html: `<span>${ikonHtml('fortelling', 10)}</span>`, iconSize: [18, 18] }),
        title: f.navn,
      })
        .bindPopup(`<div class="sted-kort"><div class="sted-type">${ikonHtml('fortelling', 14)} Fortelling</div><strong>${f.navn}</strong><p>${f.tekst.replace(/\n+/g, '<br><br>')}</p></div>`, { maxWidth: 260 })
        .addTo(lag);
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
      const html = folger.ikon === 'gaende' ? '<span>🚶</span>' : '<span></span>';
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
          color: '#fff',
          weight: 3,
          fillColor: '#2563eb',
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
      {folger?.fortelling && (
        <div className="fortelling-kort">
          {folger.lukkFortelling && (
            <button className="lukk" onClick={folger.lukkFortelling} title="Lukk">✕</button>
          )}
          <strong>
            <Ikon id="fortelling" storrelse={18} /> {folger.fortelling.navn}
          </strong>
          {folger.fortelling.bilde && <BildeMedKreditt bilde={folger.fortelling.bilde} alt={folger.fortelling.navn} />}
          <p>{folger.fortelling.tekst}</p>
          <LesOppKnapp fortelling={folger.fortelling} leserNa={folger.leserOpp} />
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
          <button onClick={folger.avslutt} title={folger.avsluttTittel}>■</button>
        </div>
      )}
      <button className="posisjon-knapp" onClick={visMinPosisjon} title="Vis min posisjon">
        ◎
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
  const farge = enType ? interesse(enType).farge : HAV;
  const bleik = valg.every((o) => o.bleik);
  const antall = klynge.getChildCount();
  return L.divIcon({
    className: bleik ? 'klynge-ikon bleik' : 'klynge-ikon',
    html: `<span style="--farge:${farge}">${enType ? ikonHtml(enType, 12) : ''}<b>${antall}</b></span>`,
    iconSize: bleik ? [30, 30] : [36, 36],
  });
}

/** Nummerert ikon for et stopp på turen, med type – eller en hake når det er besøkt */
function stoppIkon(sted: Sted, n: number, besokt: boolean) {
  const farge = interesse(sted.interesse).farge;
  return L.divIcon({
    className: besokt ? 'stopp-ikon besokt' : 'stopp-ikon',
    html: besokt
      ? `<span style="background:${farge}">${n + 1}<i>✓</i></span>`
      : `<span style="background:${farge}">${n + 1}<i style="color:${farge}">${ikonHtml(sted.interesse, 10)}</i></span>`,
    iconSize: [30, 30],
  });
}
