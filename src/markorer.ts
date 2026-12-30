// Hvordan stedene, målet, starten og fortellingene ser ut på kartet. Det flate kartet (Kart.tsx) og
// 3D-visningen (tred/) tegner de samme merkene. Utseendet står i style.css, under «Markører i kartet».
import { ikonHtml } from './ikoner';
import { interesse, type InteresseId } from './interesser';
import type { Sted } from './steder';

export type Merkeform = { className: string; html: string; storrelse: number };

/** Et sted eller en fergekai. Med en rute blir de andre stedene små og bleke */
export function stedform(sted: Sted, bleik: boolean, besokt: boolean): Merkeform {
  const erKai = sted.interesse === 'ferge';
  return {
    className: ['sted-ikon', erKai && 'kai', bleik && 'bleik', besokt && 'besokt'].filter(Boolean).join(' '),
    html: `<span style="--farge:${interesse(sted.interesse).farge}">${ikonHtml(sted.interesse, bleik ? 13 : erKai ? 19 : 16)}</span>`,
    storrelse: bleik ? 26 : erKai ? 36 : 32,
  };
}

/** Flere steder tett i tett: antallet, med ikonet når alle er av samme type */
export function klyngeform(typer: InteresseId[], bleik: boolean): Merkeform {
  const enType = new Set(typer).size === 1 ? typer[0] : null;
  return {
    className: bleik ? 'klynge-ikon bleik' : 'klynge-ikon',
    html: `<span style="--farge:${enType ? interesse(enType).farge : '#2a1f16'}">${enType ? ikonHtml(enType, 13) : ''}<b>${typer.length}</b></span>`,
    storrelse: bleik ? 30 : 36,
  };
}

/** Målet: stedets ikon i typens farge, eller sinoberstempel med hake når man er fremme */
export function malform(sted: Sted, besokt: boolean): Merkeform {
  return {
    className: besokt ? 'stopp-ikon besokt' : 'stopp-ikon',
    html: besokt
      ? `<span>${ikonHtml('hake', 16)}</span>`
      : `<span style="background:${interesse(sted.interesse).farge}">${ikonHtml(sted.interesse, 16)}</span>`,
    storrelse: 32,
  };
}

/** Flagget der ruten starter */
export const startform = (): Merkeform => ({ className: 'start-ikon', html: `<span>${ikonHtml('flagg', 16)}</span>`, storrelse: 32 });

/** Fortelling langs ruten: blyantstrek til den er funnet, så sinober */
export const fortellingform = (funnet: boolean): Merkeform => ({
  className: funnet ? 'fortelling-ikon funnet' : 'fortelling-ikon',
  html: `<span>${ikonHtml('fortelling', 12)}</span>`,
  storrelse: 22,
});
