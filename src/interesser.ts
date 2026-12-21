export type InteresseId = 'historie' | 'bading' | 'mat' | 'natur' | 'havn';

export type Interesse = {
  id: InteresseId;
  navn: string;
  ikon: string;
  farge: string;
  /** Minutter man blir på hvert stopp med denne interessen */
  opphold: number;
};

export const interesser: Interesse[] = [
  { id: 'historie', navn: 'Historie og kulturminner', ikon: '🏛️', farge: '#a16207', opphold: 5 },
  { id: 'bading', navn: 'Bading', ikon: '🏊', farge: '#0e7490', opphold: 30 },
  { id: 'mat', navn: 'Mat og kafé', ikon: '☕', farge: '#c2410c', opphold: 45 },
  { id: 'natur', navn: 'Natur og friluft', ikon: '🌲', farge: '#15803d', opphold: 10 },
  { id: 'havn', navn: 'Havn og sjø', ikon: '⛴️', farge: '#4f46e5', opphold: 5 },
];

export const interesse = (id: InteresseId): Interesse => interesser.find((i) => i.id === id)!;

export const erInteresseId = (s: string): s is InteresseId => interesser.some((i) => i.id === s);
