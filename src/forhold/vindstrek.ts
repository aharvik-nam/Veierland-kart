// Vindstrekene: korte, bølgende blekkstreker som driver med vinden, som vindlinjer på gamle kart.
// Felles for det flate kartet, der x og y er skjermpunkter, og 3D, der de er meter i landskapet.
import { rute, type Terreng } from './terreng';

/** Alder, levetid og fart for strekene regnes i sekstidels sekunder */
export const BILDETID = 1000 / 60;
export type Vindstrek = { x: number; y: number; alder: number; levetid: number; lengde: number; fase: number };

/** Med negativ alder venter streken litt før den tegnes fram */
export const lagStrek = (x: number, y: number, ms: number, alder: number): Vindstrek => ({
  x,
  y,
  alder,
  levetid: 150 + Math.random() * 120,
  lengde: 16 + Math.random() * 18 + ms * 1.2,
  fase: Math.random() * 6.3,
});

/** Hvor mange streker en flate av skjermen skal ha: flere når det blåser */
export const antallStreker = (flate: number, ms: number) => Math.min(260, flate / 3200) * Math.min(1, 0.25 + ms / 8);

/** Hvor vinden blåser hen, med x mot øst og y mot sør, og hvor mange skjermpunkter strekene driver på en sekstidel */
export function vindretning(vindFra: number, ms: number) {
  const mot = ((vindFra + 180) * Math.PI) / 180;
  return { ux: Math.sin(mot), uy: -Math.cos(mot), fart: 0.25 + ms * 0.09 };
}

/** Hvor mye vinden merkes et sted: 1 åpent, 0 i le */
export function vindHer(g: Terreng, le: Float32Array, lat: number, lng: number): number {
  const r = rute(g, lat, lng);
  return r ? Math.max(0, 1 - le[r.r * g.kol + r.k] / 0.6) : 1;
}

/** Tegner én strek. sted gir skjermpunktet så langt langs vinden og på tvers av den, i skjermpunkter fra midten av streken */
export function tegnStrek(ctx: CanvasRenderingContext2D, s: Vindstrek, vind: number, sted: (langs: number, tvers: number) => { x: number; y: number }) {
  const t = s.alder / s.levetid;
  const a = Math.min(1, t * 5, (1 - t) * 4) * vind * 0.6;
  if (a < 0.03) return; // også streker som venter
  ctx.strokeStyle = `rgba(42, 31, 22, ${a.toFixed(3)})`;
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  const n = 10;
  for (let k = 0; k <= n; k++) {
    // To små buer
    const p = sted((k / n - 0.5) * s.lengde, Math.sin((k / n) * Math.PI * 2 + s.fase) * 2.2 * Math.sin((k / n) * Math.PI));
    if (k === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  }
  ctx.stroke();
}
