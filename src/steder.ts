// Alle steder ligger i src/data/steder.json. Legg til nye der.
import stederJson from './data/steder.json';
import type { InteresseId } from './interesser';
import type { Bilde } from './bilder';

/** En bok eller en nettside. Nettsider har adresse */
export type Kilde = { navn: string; url?: string };

export type Sted = {
  /** Fast id laget av navnet, brukt i delelenker */
  id: string;
  navn: string;
  interesse: InteresseId;
  beskrivelse: string;
  /** Hvor historien er hentet fra, vist under teksten */
  kilder?: Kilde[];
  /** Fortelles også som fortelling når ruten går forbi */
  underveis?: boolean;
  nettside?: string;
  bilde?: Bilde;
  /** Velges foran nærmere steder med samme interesse når tiden rekker */
  anbefalt?: boolean;
  /** Man går ikke hit, selv om det ligger en sti i nærheten. Stedet står på kartet, uten «Gå hit» */
  utenSti?: boolean;
  /** Hvorfor man ikke går hit, i stedet for «Det går ingen sti hit» */
  ikkeHit?: string;
  lat: number;
  lng: number;
};

export const steder: Sted[] = medId(stederJson as Omit<Sted, 'id'>[]);

/** Lager id av navnet, f.eks. «Alby, Gravhaug» → «alby-gravhaug». Like navn får -2, -3 … */
export function medId<T extends { navn: string }>(liste: T[]): (T & { id: string })[] {
  const brukt = new Map<string, number>();
  return liste.map((s) => {
    const grunn = s.navn
      .toLowerCase()
      .replace(/æ/g, 'ae')
      .replace(/ø/g, 'o')
      .replace(/å/g, 'a')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const n = (brukt.get(grunn) ?? 0) + 1;
    brukt.set(grunn, n);
    return { ...s, id: n === 1 ? grunn : `${grunn}-${n}` };
  });
}

export type Startpunkt = {
  id: string;
  navn: string;
  lat: number;
  lng: number;
};
