import { useEffect, useRef } from 'react';
import L from 'leaflet';

import 'leaflet/dist/leaflet.css';
import { turer, vanskelighetFarge, type Tur } from './ferdigeTurer';
import { interesse } from './interesser';
import { steder, type Startpunkt } from './steder';
import type { PlanlagtTur } from './planlegg';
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
};

const VEIERLAND: L.LatLngBoundsExpression = [[59.133, 10.335], [59.17, 10.368]];

export default function Kart({ fane, valgtTur, velgTur, planlagt, underveis, start, folger }: Props) {
  const elRef = useRef<HTMLDivElement>(null);
  const kartRef = useRef<L.Map | null>(null);
  const turLagRef = useRef<L.LayerGroup | null>(null);
  const linjerRef = useRef<Map<string, L.Polyline>>(new Map());
  const planLagRef = useRef<L.LayerGroup | null>(null);
  const stederLagRef = useRef<L.LayerGroup | null>(null);
  const posisjonRef = useRef<L.CircleMarker | null>(null);
  const ruteRef = useRef<L.Polyline | null>(null);
  const stoppMarkorerRef = useRef<L.Marker[]>([]);
  const folgerRef = useRef<L.Marker | null>(null);
  const forrigeStoppRef = useRef<number | null>(null);

  // Opprett kartet én gang
  useEffect(() => {
    // Start med hele øya i bildet, litt over arket som dekker bunnen av kartet
    const kart = L.map(elRef.current!, { zoomControl: false, zoomSnap: 0.5 }).fitBounds(VEIERLAND, {
      paddingTopLeft: [10, 10],
      paddingBottomRight: [10, 40],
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

    const stederLag = L.layerGroup().addTo(kart);
    for (const sted of steder) {
      const i = interesse(sted.interesse);
      const lenke = sted.nettside ? `<br><a href="${sted.nettside}" target="_blank" rel="noreferrer">Nettside</a>` : '';
      L.circleMarker([sted.lat, sted.lng], { radius: 5, color: '#fff', weight: 2, fillColor: i.farge, fillOpacity: 0.9 })
        .bindPopup(`<strong>${sted.navn}</strong><br><small>${i.ikon} ${i.navn}${sted.anbefalt ? ' · ★ Anbefalt' : ''}</small><p>${sted.beskrivelse}</p>${lenke}`)
        .addTo(stederLag);
    }
    stederLagRef.current = stederLag;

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

  // Alle stedene på øya vises bare når ingen tur er tegnet; ellers bare turens egne stopp
  const visTur = fane === 'planlegg' ? !!planlagt?.stopp.length : !!valgtTur;
  useEffect(() => {
    const kart = kartRef.current!;
    const lag = stederLagRef.current!;
    if (visTur) lag.remove();
    else lag.addTo(kart);
  }, [visTur]);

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
        kart.fitBounds(linje.getBounds(), { paddingTopLeft: [30, 30], paddingBottomRight: [30, 52] });
      }
    }
  }, [valgtTur, fane]);

  // Tegn planlagt tur med nummererte stopp
  useEffect(() => {
    const kart = kartRef.current!;
    const lag = planLagRef.current!;
    lag.clearLayers();
    ruteRef.current = null;
    stoppMarkorerRef.current = [];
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
      L.circleMarker([f.lat, f.lng], { radius: 4, color: HAV, weight: 2, fillColor: SAND, fillOpacity: 1 })
        .bindPopup(`<strong>📜 ${f.navn}</strong><p>${f.tekst.replace(/\n+/g, '<br><br>')}</p>`)
        .addTo(lag);
    }
    stoppMarkorerRef.current = planlagt.stopp.map((s, n) => {
      const i = interesse(s.sted.interesse);
      return L.marker([s.sted.lat, s.sted.lng], {
        icon: L.divIcon({
          className: 'stopp-ikon',
          html: `<span style="background:${i.farge}">${n + 1}</span>`,
          iconSize: [26, 26],
        }),
      })
        .bindTooltip(`${n + 1}. ${s.sted.navn}`, { direction: 'top', offset: [0, -14] })
        .bindPopup(`<strong>${n + 1}. ${s.sted.navn}</strong><br><small>${i.ikon} ${i.navn}${s.sted.anbefalt ? ' · ★ Anbefalt' : ''}</small><p>${s.sted.beskrivelse}</p>`)
        .addTo(lag);
    });
    kart.fitBounds(linje.getBounds(), { paddingTopLeft: [30, 30], paddingBottomRight: [30, 52]});
  }, [planlagt, underveis, start, fane]);

  // Kartet følger figuren i avspillingen, eller deg selv på tur
  useEffect(() => {
    const kart = kartRef.current!;
    if (!folger) {
      if (folgerRef.current) {
        folgerRef.current.remove();
        folgerRef.current = null;
        stoppMarkorerRef.current.forEach((m) => m.closeTooltip());
        if (ruteRef.current) kart.fitBounds(ruteRef.current.getBounds(), { paddingTopLeft: [30, 30], paddingBottomRight: [30, 52] });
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
          <strong>📜 {folger.fortelling.navn}</strong>
          <p>{folger.fortelling.tekst}</p>
        </div>
      )}
      {folger && (
        <div className={folger.varsel ? 'statuslinje varsel' : 'statuslinje'}>
          <span>{folger.status}</span>
          <button onClick={folger.avslutt} title={folger.avsluttTittel}>■</button>
        </div>
      )}
      <button className="posisjon-knapp" onClick={visMinPosisjon} title="Vis min posisjon">
        ◎
      </button>
    </div>
  );
}
