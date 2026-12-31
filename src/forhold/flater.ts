// Fargene for sol, skygge og le, malt på et lerret som dekker hele høydemodellen. Det flate kartet og
// 3D-visningen legger dem hver på sin måte.
import { lefelt, solfelt, type Terreng } from './terreng';
import { solposisjon, type Solposisjon } from './sol';

const SOLTONE = [240, 180, 60];
/** Le: varm, lys rosa oker, som et lunt sted i solveggen */
const LETONE = [206, 118, 74];
const SKYGGETONE = [62, 78, 118];
/** Hvor sterk skyggen under trekronene er, mot skygge på åpen mark */
const SKOGSKYGGE = 0.55;

/** Et lerret og hvor sterkt det skal males */
export type Flate = [HTMLCanvasElement, number];

/** Ganger rutene opp og glatter dem, så kantene blir myke i stedet for 15 m store firkanter */
const OPP = 3;
function glatt(felt: Float32Array, kol: number, rader: number): Float32Array {
  const b = kol * OPP;
  const h = rader * OPP;
  let a = new Float32Array(b * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < b; x++) a[y * b + x] = felt[((y / OPP) | 0) * kol + ((x / OPP) | 0)];
  // to omganger boksglatting, vannrett og loddrett, gir nesten en gaussisk kant
  const r = 2;
  for (let omgang = 0; omgang < 2; omgang++) {
    const t = new Float32Array(b * h);
    for (let y = 0; y < h; y++) {
      let sum = 0;
      for (let x = -r; x <= r; x++) sum += a[y * b + Math.min(b - 1, Math.max(0, x))];
      for (let x = 0; x < b; x++) {
        t[y * b + x] = sum / (2 * r + 1);
        sum += a[y * b + Math.min(b - 1, x + r + 1)] - a[y * b + Math.max(0, x - r)];
      }
    }
    const u = new Float32Array(b * h);
    for (let x = 0; x < b; x++) {
      let sum = 0;
      for (let y = -r; y <= r; y++) sum += t[Math.min(h - 1, Math.max(0, y)) * b + x];
      for (let y = 0; y < h; y++) {
        u[y * b + x] = sum / (2 * r + 1);
        sum += t[Math.min(h - 1, y + r + 1) * b + x] - t[Math.max(0, y - r) * b + x];
      }
    }
    a = u;
  }
  return a;
}

/** En glattet maske fra et felt, til å strekke ut over kartet */
function maske(g: Terreng, verdi: (i: number) => number, farge: number[]): HTMLCanvasElement {
  const felt = new Float32Array(g.kol * g.rader);
  for (let i = 0; i < felt.length; i++) felt[i] = verdi(i);
  const a = glatt(felt, g.kol, g.rader);
  const c = document.createElement('canvas');
  c.width = g.kol * OPP;
  c.height = g.rader * OPP;
  const ctx = c.getContext('2d')!;
  const bilde = ctx.createImageData(c.width, c.height);
  for (let i = 0; i < a.length; i++) {
    if (a[i] <= 0.004) continue;
    bilde.data[i * 4] = farge[0];
    bilde.data[i * 4 + 1] = farge[1];
    bilde.data[i * 4 + 2] = farge[2];
    bilde.data[i * 4 + 3] = Math.round(255 * Math.min(1, a[i]));
  }
  ctx.putImageData(bilde, 0, 0);
  return c;
}

/** Sol og skygge et tidspunkt: fargene, og masken for skyggen på åpen mark, som skraveres */
export function solflater(g: Terreng, tid: Date): { farger: Flate[]; skygge: HTMLCanvasElement; sol: Solposisjon } {
  const sol = solposisjon(tid, (g.minLat + g.maxLat) / 2, (g.minLng + g.maxLng) / 2);
  const felt = solfelt(g, sol.asimut, sol.hoyde);
  const skygge = maske(g, (i) => (felt[i] === 0 ? 1 : 0), SKYGGETONE);
  // Under trekronene er det skygge, men kartet viser bare omrisset uten trær når sola er på:
  // skogen får en svakere skyggefarge uten skravur, så den skiller seg fra skygge på åpen mark
  const skog = maske(g, (i) => (felt[i] === 2 ? SKOGSKYGGE : 0), SKYGGETONE);
  // Lav sol gir svakere gyllen tone
  const styrke = Math.min(1, Math.max(0, sol.hoyde / 20)) * 0.42;
  const lys = maske(g, (i) => (felt[i] === 1 ? styrke : 0), SOLTONE);
  // Skyggen som vannfarge oppå solgløden
  return { farger: [[lys, 1], [skygge, 0.3], [skog, 0.3]], skygge, sol };
}

/** Lune steder når vinden kommer fra denne kanten: verdien i hver rute, og fargen */
export function leflate(g: Terreng, vindFra: number): { le: Float32Array; farge: Flate } {
  const le = lefelt(g, vindFra);
  return { le, farge: [maske(g, (i) => le[i], LETONE), 0.4] };
}

/** Maler flatene oppå hverandre */
export function malFlater(paa: HTMLCanvasElement, flater: Flate[]): void {
  paa.width = flater[0][0].width;
  paa.height = flater[0][0].height;
  const ctx = paa.getContext('2d')!;
  for (const [flate, styrke] of flater) {
    ctx.globalAlpha = styrke;
    ctx.drawImage(flate, 0, 0);
  }
}
