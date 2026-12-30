import L from 'leaflet';
import { gardsnavn } from './gardsgrenser';
import { kartnavn, synligeNavn, type Kartnavn } from './kartnavn';

/** Navnet slik det skrives på kartet. Brukes også i 3D-visningen */
export function navneskilt(n: Pick<Kartnavn, 'navn' | 'type' | 'undertekst'>): HTMLElement {
  const el = document.createElement('div');
  el.className = `kartnavn kartnavn-${n.type}`;
  const tittel = document.createElement('span');
  tittel.textContent = n.navn;
  el.append(tittel);
  if (n.undertekst) {
    const under = document.createElement('small');
    under.textContent = n.undertekst;
    el.append(under);
  }
  return el;
}

function lagIkon(n: Kartnavn): L.DivIcon {
  const el = navneskilt(n);
  if (gardsnavn.has(n.navn)) el.classList.add('gardstun');
  if (n.vinkel) el.style.transform = `translate(-50%, -50%) rotate(${n.vinkel}deg)`;
  if (n.side === 'venstre') el.style.transform = 'translate(calc(-100% - 26px), -50%)';
  if (n.side === 'under') el.style.transform = 'translate(-50%, 21px)';
  return L.divIcon({ html: el, className: 'kartnavn-anker', iconSize: [0, 0] });
}

/**
 * Stedsnavnene ligger som et eget lag over kartbitene, under markørene.
 * De dukker opp etter hvert som man zoomer inn.
 */
export function leggTilKartnavn(kart: L.Map): HTMLElement {
  const rute = kart.createPane('kartnavn');
  rute.style.zIndex = '450';
  const lag = L.layerGroup().addTo(kart);
  const markorer = new Map(
    kartnavn.map((n) => [
      n,
      L.marker([n.lat, n.lng], { icon: lagIkon(n), pane: 'kartnavn', interactive: false, keyboard: false }),
    ]),
  );
  const oppdater = () => {
    const synlige = new Set(synligeNavn(kart.getZoom()));
    for (const [n, m] of markorer) {
      if (synlige.has(n)) lag.addLayer(m);
      else lag.removeLayer(m);
    }
  };
  kart.on('zoomend', oppdater);
  oppdater();
  return rute;
}
