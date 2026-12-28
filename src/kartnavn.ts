import navn from './data/kartnavn.json';

/** Et stedsnavn som står på kartet, ikke en markør man kan trykke på */
export type Kartnavn = {
  navn: string;
  /** grend: gårdene; tun: hus og husklynger; sted: odder, holmer og bakker */
  type: 'fjord' | 'grend' | 'topp' | 'vann' | 'kirke' | 'tun' | 'sted';
  lat: number;
  lng: number;
  /** Navnet vises først fra denne zoomen, så kartet ikke blir fullt når man ser hele øya */
  fraZoom: number;
  /** Grader med klokka, for navn som følger et sund eller et vann */
  vinkel?: number;
  undertekst?: string;
  /** Navnet står til venstre for eller under punktet, så det går klar av en markør der */
  side?: 'venstre' | 'under';
};

export const kartnavn = navn as Kartnavn[];

/** Navnene som skal stå på kartet ved en gitt zoom */
export function synligeNavn(zoom: number, alle: Kartnavn[] = kartnavn): Kartnavn[] {
  return alle.filter((n) => zoom >= n.fraZoom - 0.01);
}
