// Kartene som kan vises i stedet for eventyrkartet. De hentes fra Kartverket og Esri mens man ser på
// dem, så de trenger nett; uten nett vises eventyrkartet (se Kart.tsx). 3D-visningen bruker de samme
// kartene (tred/kartbilde.ts), så det som står her, vet ikke om Leaflet.
import type { Grunnkart } from './kartlag';

export type AnnetKart = Exclude<Grunnkart, 'tegnet'>;
/** Kartene 3D-visningen kan legge på bakken: omrisset er det tegnede uten åser, skog og hus, for sol og vind */
export type Bakkekart = Grunnkart | 'omriss';

const lenke = (url: string, navn: string) => `&copy; <a href="${url}" target="_blank" rel="noreferrer">${navn}</a>`;
const kartverket = lenke('https://www.kartverket.no/', 'Kartverket');

const tegnet = `Tegnet etter ${kartverket} · veier ${lenke('https://www.openstreetmap.org/copyright', 'OpenStreetMap')}`;
/** Kildene som alltid står på kartet, som HTML */
export const KREDITT: Record<Bakkekart, string> = {
  tegnet,
  omriss: tegnet,
  friluft: kartverket,
  flyfoto: `Flyfoto ${lenke('https://www.esri.com/', 'Esri')}, Maxar, Earthstar Geographics`,
  historisk: kartverket,
};

/** skarpestZoom er der kartet slutter å bli skarpere; etter det forstørres det. wms: laget i en karttjeneste uten faste biter */
export const KARTKILDER: Record<AnnetKart | 'omriss', { adresse: string; wms?: string; skarpestZoom: number }> = {
  friluft: { adresse: 'https://cache.kartverket.no/v1/wmts/1.0.0/topo/default/webmercator/{z}/{y}/{x}.png', skarpestZoom: 18 },
  flyfoto: { adresse: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', skarpestZoom: 18 },
  omriss: { adresse: '/eventyrkart-omriss/{z}/{x}/{y}.webp', skarpestZoom: 18 },
  // Et gammelt oversiktskart i liten målestokk: tydelig for hele øya, grovt når man går nær
  historisk: { adresse: 'https://wms.geonorge.no/skwms1/wms.historiskekart', wms: 'historiskekart', skarpestZoom: 14 },
};

/** Halve jordas omkrets i kartprojeksjonen, i meter */
const HALV = Math.PI * 6378137;

/** Adressen til én kartbit, uten Leaflet */
export function flisadresse(kart: AnnetKart | 'omriss', z: number, x: number, y: number): string {
  const { adresse, wms } = KARTKILDER[kart];
  if (!wms) return adresse.replace('{z}', String(z)).replace('{x}', String(x)).replace('{y}', String(y));
  const side = (2 * HALV) / 2 ** z;
  const bbox = [x * side - HALV, HALV - (y + 1) * side, (x + 1) * side - HALV, HALV - y * side].join(',');
  return `${adresse}?${new URLSearchParams({ service: 'WMS', request: 'GetMap', layers: wms, styles: '', format: 'image/png', transparent: 'false', version: '1.1.1', width: '256', height: '256', srs: 'EPSG:3857', bbox })}`;
}
