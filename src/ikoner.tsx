// Enkle strekikoner for hver interesse, og for fortellinger. Tegnet på et 24×24-rutenett.
// Brukes både i kartet (som HTML) og i panelet (som React).
import type { InteresseId } from './interesser';

export type IkonId = InteresseId | 'fortelling' | 'del' | 'lyd' | 'lydAv';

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
};

const attrs = 'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';

/** Ikonet som HTML, til Leaflet-markører */
export function ikonHtml(id: IkonId, storrelse = 16): string {
  return `<svg ${attrs} width="${storrelse}" height="${storrelse}" aria-hidden="true"><path d="${tegning[id]}"/></svg>`;
}

/** Ikonet som React-element */
export function Ikon({ id, storrelse = 16 }: { id: IkonId; storrelse?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={storrelse}
      height={storrelse}
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={tegning[id]} />
    </svg>
  );
}
