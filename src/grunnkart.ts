// Kartene som kan vises i stedet for eventyrkartet. De hentes fra Kartverket og Esri mens man ser på
// dem, så de trenger nett; uten nett vises eventyrkartet (se Kart.tsx). maxNativeZoom er der kartet slutter å bli skarpere; etter det forstørres det.
import L from 'leaflet';
import type { Grunnkart } from './kartlag';

const kartverket = '&copy; <a href="https://www.kartverket.no/" target="_blank" rel="noreferrer">Kartverket</a>';

export function lagGrunnkart(zIndex: number): Record<Exclude<Grunnkart, 'tegnet'>, L.TileLayer> {
  const felles = { minZoom: 12, maxZoom: 18, zIndex };
  return {
    friluft: L.tileLayer('https://cache.kartverket.no/v1/wmts/1.0.0/topo/default/webmercator/{z}/{y}/{x}.png', {
      ...felles,
      attribution: kartverket,
    }),
    flyfoto: L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
      ...felles,
      attribution: 'Flyfoto &copy; <a href="https://www.esri.com/" target="_blank" rel="noreferrer">Esri</a>, Maxar, Earthstar Geographics',
    }),
    // Et gammelt oversiktskart i liten målestokk: tydelig for hele øya, grovt når man går nær
    historisk: L.tileLayer.wms('https://wms.geonorge.no/skwms1/wms.historiskekart', {
      ...felles,
      layers: 'historiskekart',
      format: 'image/png',
      maxNativeZoom: 14,
      attribution: kartverket,
    }),
  };
}
