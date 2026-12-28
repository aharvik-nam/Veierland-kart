// Ikoner for hver interesse, for fortellinger og for knappene. Strekene under er tegnet på et
// 24×24-rutenett; verktoy/ikoner/tegn_ikoner.py tegner dem om med pennen fra eventyrkartet
// (ujevn bredde, spisse ender) til fylte omriss i data/ikonerTegnet.json, som er det som vises.
// Brukes både i kartet (som HTML) og i panelet (som React).
import type { InteresseId } from './interesser';
import tegnet from './data/ikonerTegnet.json';

export type IkonId =
  | InteresseId
  | 'fortelling'
  | 'del'
  | 'lyd'
  | 'lydAv'
  | 'lukk'
  | 'spill'
  | 'stopp'
  | 'hake'
  | 'stjerne'
  | 'flagg'
  | 'ny'
  | 'angre'
  | 'sikte'
  | 'gaende'
  | 'tilbake'
  | 'lag'
  | 'sol'
  | 'vind'
  | 'hus'
  | 'navn'
  | 'skogbunn'
  | 'hoyder'
  | 'garder'
  | 'fugl'
  | 'blomst'
  | 'sopp'
  | 'pote';

const tegning: Record<IkonId, string> = {
  // Søylebygning
  historie: 'M3 9.5 12 4l9 5.5M4.5 9.5h15M6 9.5v8M10 9.5v8M14 9.5v8M18 9.5v8M3.5 20h17',
  // Hode, arm og bølger
  bading: 'M14.5 7.5a1.8 1.8 0 1 0 0-.01M5 12.5l4.5-2.5 3 2.5 3.5-1.5M3 16.5c1.5 0 1.5-1.2 3-1.2s1.5 1.2 3 1.2 1.5-1.2 3-1.2 1.5 1.2 3 1.2 1.5-1.2 3-1.2 1.5 1.2 3 1.2M3 20c1.5 0 1.5-1.2 3-1.2s1.5 1.2 3 1.2 1.5-1.2 3-1.2 1.5 1.2 3 1.2 1.5-1.2 3-1.2 1.5 1.2 3 1.2',
  // Kopp med damp
  mat: 'M5 10h11v4.5a4.5 4.5 0 0 1-4.5 4.5h-2A4.5 4.5 0 0 1 5 14.5zM16 11.5h1.5a2.5 2.5 0 0 1 0 5H16M8.5 3.5c-.8 1 .8 2 0 3M12 3.5c-.8 1 .8 2 0 3M4 21h14',
  // Gran
  natur: 'M12 3 7 10h3l-4 6h12l-4-6h3zM12 16v5',
  // Anker
  havn: 'M12 8v12.5M12 8a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4M8 11.5h8M4.5 13.5a7.5 7.5 0 0 0 15 0M4.5 13.5 3 15M4.5 13.5 6.5 15M19.5 13.5 21 15M19.5 13.5 17.5 15',
  // Oppslått bok
  fortelling: 'M12 6.5C10.5 5 8 4.5 4 4.5v13c4 0 6.5.5 8 2 1.5-1.5 4-2 8-2v-13c-4 0-6.5.5-8 2zM12 6.5v13',
  // Del-knappen i Safari: boks med pil opp
  del: 'M12 3v12M8 7l4-4 4 4M7 10H6a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2h-1',
  // Høyttaler med og uten lyd
  lyd: 'M4 9h4l5-4v14l-5-4H4zM16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12',
  lydAv: 'M4 9h4l5-4v14l-5-4H4zM17 9.5l5 5M22 9.5l-5 5',
  // Kryss
  lukk: 'M6 6l12 12M18 6 6 18',
  // Trekant mot høyre
  spill: 'M8 5.5v13l10.5-6.5z',
  // Firkant
  stopp: 'M7 7h10v10H7z',
  // Hake
  hake: 'M5 12.5l4.5 4.5L19 7',
  // Femtakket stjerne
  stjerne: 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z',
  // Flagg på stang
  flagg: 'M6 21V4M6 4.5h11l-2.5 4 2.5 4H6',
  // Ny runde: pil i sirkel
  ny: 'M19.5 12a7.5 7.5 0 1 1-2.2-5.3M19.5 4v4.5H15',
  // Tilbake: pil bakover i bue
  angre: 'M9 5 4.5 9.5 9 14M4.5 9.5h9a6 6 0 0 1 0 12H11',
  // Sikte: sirkel med streker
  sikte: 'M12 7.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9zM12 2.5v4M12 17.5v4M2.5 12h4M17.5 12h4',
  // Gående: hode, kropp, armer og bein
  gaende: 'M13 5a1.6 1.6 0 1 0 0-.01M12.5 8 10 13l3 2.5 1 5M10 13l-2 7.5M11.5 9.5 8 11M12.5 8l3.5 3.5',
  // Pil til venstre
  tilbake: 'M19 12H5M11 6l-6 6 6 6',
  // Kartlag: tre ark oppå hverandre
  lag: 'M12 4 3 8.5l9 4.5 9-4.5zM3 12.5l9 4.5 9-4.5M3 16.5l9 4.5 9-4.5',
  // Sol: skive med stråler
  sol: 'M12 8a4 4 0 1 0 0 8 4 4 0 1 0 0-8M12 2.5V5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8',
  // Vind: tre kast som krøller seg
  vind: 'M3 9h10.5a2.5 2.5 0 1 0-2.5-2.5M3 13h15a2.5 2.5 0 1 1-2.5 2.5M3 17h7.5',
  // Hus med dør
  hus: 'M4 11.5 12 5l8 6.5M6.5 10v10h11V10M10.5 20v-5h3v5',
  // Stedsnavn: veiskilt
  navn: 'M12 21V3.5M12 5h6.5l2.5 2.5-2.5 2.5H12M12 12H5.5L3 14.5 5.5 17H12',
  // Ferge: skrog, styrhus og en bølge under
  ferge: 'M3 13.5h18l-2.6 4.5H5.6zM6 13.5V9.5h9.5l2.5 4M8.5 9.5V6h4v3.5M3 21c1.5 0 1.5-1 3-1s1.5 1 3 1 1.5-1 3-1 1.5 1 3 1 1.5-1 3-1 1.5 1 3 1',
  // Artsgruppene: fugl, blomst, sopp og poteavtrykk
  fugl: 'M2.5 10.5 6 9a4.200 4.200 0 0 1 7.800-.6c.6 1.300 1.700 2.100 3.200 2.500L21.500 12l-5 1.700c-1.200 3-3.800 4.600-7 4C6.500 17.200 5.500 14 6 9M10.500 12.500c1.500 1.500 3.300 1.700 5.500 1.200M10 17.800V21M13 17.300V21',
  blomst: 'M10.300 8C7.500 6.500 9 3 12 5.200 15 3 16.500 6.500 13.700 8M13.700 8c3 .2 3 4-.3 3.400M10.300 8c-3 .2-3 4 .3 3.400M10.600 11.400c-.6 3 3.400 3 2.800 0M12 13.800V21M12 18.500c-2.500 0-4-1.200-4.500-3M12 19.800c2.500 0 4-1.200 4.500-3',
  sopp: 'M3.500 12.500C4 7.500 7.500 4.500 12 4.500s8 3 8.500 8zM9.500 12.500c.3 3-.2 4.500-1 7.500h7c-.8-3-1.300-4.500-1-7.500M8 9.500l1-1.200M13 7.500l1.200.8',
  pote: 'M12 12.500c-2.600 0-4.800 2.400-4.800 4.600 0 3 3 1.900 4.800 1.900s4.800 1.100 4.800-1.900c0-2.200-2.200-4.600-4.800-4.600M5.300 8.800a1.500 1.900 0 1 0 0 3.800 1.500 1.900 0 1 0 0-3.800M18.700 8.800a1.500 1.900 0 1 0 0 3.800 1.500 1.900 0 1 0 0-3.800M9.300 4.500a1.500 2 0 1 0 0 4 1.500 2 0 1 0 0-4M14.700 4.500a1.500 2 0 1 0 0 4 1.500 2 0 1 0 0-4',
  // Høydekurver: tre ringer rundt en topp
  hoyder: 'M12.500 4C6.500 4 2.800 7.800 3 12.500 3.200 17.300 7.500 20 12.500 19.800 17.800 19.600 21.300 16.500 21 11.800 20.700 7.200 17.300 4 12.500 4M12.800 7.600C9.300 7.600 6.800 9.700 6.800 12.300 6.800 14.900 9.200 16.500 12.200 16.400 15.400 16.300 17.500 14.500 17.400 11.900 17.300 9.300 15.500 7.600 12.800 7.600M12.700 11C11.300 11 10.500 11.700 10.600 12.500 10.700 13.300 11.500 13.500 12.300 13.400 13.300 13.300 13.900 12.800 13.800 12.100 13.700 11.400 13.300 11 12.700 11',
  // De gamle gårdene: jord delt i tre teiger
  garder: 'M4 6 11.5 3.5 20.5 6.500 19 19.500 10 21 3.500 17zM11.500 3.500 12.500 11.500 19.800 13M12.500 11.500 3.700 13.500',
  // Grønn skogbunn: gresstuster på bakken
  skogbunn: 'M3 19.5h18M6.5 19.5c0-3 .6-5.2 2-7M8.5 19.5c0-2.2.9-4 2.5-5M14 19.5c0-3 .6-5.2 2-7M16 19.5c0-2.2.9-4 2.5-5',
};

const omriss = tegnet as Partial<Record<IkonId, string>>;

/** Er ikonet tegnet med pennen, fylles omrisset; ellers vises den jevne streken */
function sti(id: IkonId) {
  const d = omriss[id];
  return d ? { d, fill: 'currentColor', stroke: 'none' } : { d: tegning[id], fill: 'none', stroke: 'currentColor' };
}

/** Ikonet som HTML, til Leaflet-markører */
export function ikonHtml(id: IkonId, storrelse = 16): string {
  const { d, fill, stroke } = sti(id);
  return `<svg viewBox="0 0 24 24" width="${storrelse}" height="${storrelse}" fill="${fill}" stroke="${stroke}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
}

/** Ikonet som React-element */
export function Ikon({ id, storrelse = 16 }: { id: IkonId; storrelse?: number }) {
  const { d, fill, stroke } = sti(id);
  return (
    <svg
      viewBox="0 0 24 24"
      width={storrelse}
      height={storrelse}
      fill={fill}
      stroke={stroke}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={d} />
    </svg>
  );
}
