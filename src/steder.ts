// Alle steder ligger i src/data/steder.json. Legg til nye der.
import stederJson from './data/steder.json';
import type { InteresseId } from './interesser';

export type Sted = {
  navn: string;
  interesse: InteresseId;
  beskrivelse: string;
  nettside?: string;
  /** Velges foran nærmere steder med samme interesse når tiden rekker */
  anbefalt?: boolean;
  lat: number;
  lng: number;
};

export const steder = stederJson as Sted[];

export type Startpunkt = {
  id: string;
  navn: string;
  lat: number;
  lng: number;
};

export const fergekaier: Startpunkt[] = [
  { id: 'vestgarden', navn: 'Vestgården fergeleie', lat: 59.1650133, lng: 10.3434834 },
  { id: 'tangen', navn: 'Tangen fergekai', lat: 59.1535242, lng: 10.3380491 },
];
