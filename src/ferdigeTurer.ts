// De 6 ferdige turene, hentet fra Veierland-kart (src/data/turkart.geojson).
import turerJson from './data/turer.json';

export type Tur = {
  id: string;
  navn: string;
  km: string;
  tid: string;
  vanskelighet: 'Lett' | 'Middels' | 'Krevende' | string;
  beskrivelse: string;
  stigning: string;
  minHoyde: number;
  maxHoyde: number;
  /** [meter fra start, høyde] */
  hoydeprofil: [number, number][];
  /** [lat, lng] */
  linje: [number, number][];
};

export const turer: Tur[] = turerJson.features.map((f: any) => ({
  id: f.properties.id,
  navn: f.properties.navn,
  km: f.properties.km,
  tid: f.properties.tid,
  vanskelighet: f.properties.vanskelighet,
  beskrivelse: f.properties.no ?? '',
  stigning: f.properties.stigning,
  minHoyde: f.properties.minHoyde,
  maxHoyde: f.properties.maxHoyde,
  hoydeprofil: f.properties.hoydeprofil ?? [],
  linje: f.geometry.coordinates.map(([lng, lat]: number[]) => [lat, lng]),
}));

export const vanskelighetFarge: Record<string, string> = {
  Lett: '#3f6a1f',
  Middels: '#8a5a10',
  Krevende: '#9b2a1a',
};
