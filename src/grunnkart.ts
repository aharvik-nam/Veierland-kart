// Kartene fra kartkilder.ts som lag på det flate kartet
import L from 'leaflet';
import { KARTKILDER, KREDITT, type AnnetKart } from './kartkilder';

export function lagGrunnkart(zIndex: number): Record<AnnetKart, L.TileLayer> {
  const lag = (kart: AnnetKart) => {
    const { adresse, wms, skarpestZoom } = KARTKILDER[kart];
    const valg = { minZoom: 12, maxZoom: 18, maxNativeZoom: skarpestZoom, zIndex, attribution: KREDITT[kart] };
    return wms ? L.tileLayer.wms(adresse, { ...valg, layers: wms, format: 'image/png' }) : L.tileLayer(adresse, valg);
  };
  return { friluft: lag('friluft'), flyfoto: lag('flyfoto'), historisk: lag('historisk') };
}
