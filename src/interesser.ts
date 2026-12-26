export type InteresseId = 'historie' | 'bading' | 'mat' | 'natur' | 'havn' | 'ferge';

export type Interesse = {
  id: InteresseId;
  navn: string;
  ikon: string;
  farge: string;
};

export const interesser: Interesse[] = [
  { id: 'historie', navn: 'Historie og kulturminner', ikon: '🏛️', farge: '#7c5220' },
  { id: 'bading', navn: 'Bading', ikon: '🏊', farge: '#23675f' },
  { id: 'mat', navn: 'Mat og kafé', ikon: '☕', farge: '#9b2f45' },
  { id: 'natur', navn: 'Natur og friluft', ikon: '🌲', farge: '#4d6a23' },
  { id: 'havn', navn: 'Havn og sjø', ikon: '⚓', farge: '#2f4a7d' },
  { id: 'ferge', navn: 'Fergekai', ikon: '⛴️', farge: '#2f4a7d' },
];

export const interesse = (id: InteresseId): Interesse => interesser.find((i) => i.id === id)!;

export const erInteresseId = (s: string): s is InteresseId => interesser.some((i) => i.id === s);
