// Landskapet i 3D-visningen: fra bredde- og lengdegrad til meter fra midten av kartutsnittet, og
// høyden der. x går mot øst, z mot sør og y oppover, som i three.js.
import { TERRENG_RAMME, type Terreng } from '../forhold/terreng';
import type { LatLng } from '../veinett';

/** Utsnittet av det tegnede kartet. Samme som i verktoy/tred/lag_tred.py */
export const RAMME = { vest: 10.3272, ost: 10.3765, sor: 59.1309, nord: 59.1731 };
/** Selve øya, uten nabolandet: hjørnene den ligger innenfor */
const OYA = { vest: 10.333, ost: 10.3705, sor: 59.132, nord: 59.1705 };
/** Øya er lav, så åsene tegnes litt høyere enn de er. Endres tallet, må teksten i Kartbrytere.tsx følge med */
export const OVERDREVET = 1.5;

const rad = (grader: number) => (grader * Math.PI) / 180;
const mercator = (lat: number) => Math.asinh(Math.tan(rad(lat)));
const M = 6378137 * Math.cos(rad((RAMME.sor + RAMME.nord) / 2));
export const BREDDE = rad(RAMME.ost - RAMME.vest) * M;
export const LENGDE = (mercator(RAMME.nord) - mercator(RAMME.sor)) * M;

export function tilMeter([lat, lng]: LatLng): { x: number; z: number } {
  return { x: rad(lng - RAMME.vest) * M - BREDDE / 2, z: (mercator(RAMME.nord) - mercator(lat)) * M - LENGDE / 2 };
}

export function tilLatLng(x: number, z: number): LatLng {
  const y = mercator(RAMME.nord) - (z + LENGDE / 2) / M;
  return [(Math.atan(Math.sinh(y)) * 180) / Math.PI, RAMME.vest + (((x + BREDDE / 2) / M) * 180) / Math.PI];
}

/** Fra plassen på kartutsnittet til plassen på høydemodellen, begge fra 0 til 1 mot øst og nord: ganger og pluss for hver */
export const TIL_TERRENG = (() => {
  const { minLng, maxLng, minLat, maxLat } = TERRENG_RAMME;
  const [b, h] = [maxLng - minLng, maxLat - minLat];
  return [(RAMME.ost - RAMME.vest) / b, (RAMME.nord - RAMME.sor) / h, (RAMME.vest - minLng) / b, (RAMME.sor - minLat) / h] as const;
})();

const mykt = (fra: number, til: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - fra) / (til - fra)));
  return t * t * (3 - 2 * t);
};

/** Gir høyden over sjøen et sted i landskapet, i overdrevne meter. Nabolandet i kanten blekner ut og er flatt */
export function lagHoyde(terreng: Terreng): (x: number, z: number) => number {
  const { kol, rader, bakke } = terreng;
  const { minLng, maxLng, minLat, maxLat } = TERRENG_RAMME;
  // Rutene jevnes litt ut, så åsene blir runde og ikke trappetrinn
  const glatt = new Float32Array(kol * rader);
  const VEKT = [1, 2, 1];
  for (let r = 1; r < rader - 1; r++)
    for (let k = 1; k < kol - 1; k++) {
      let sum = 0;
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) sum += bakke[(r + i) * kol + k + j] * VEKT[i + 1] * VEKT[j + 1];
      glatt[r * kol + k] = sum / 160;
    }
  return (x, z) => {
    const [lat, lng] = tilLatLng(x, z);
    const k = ((lng - minLng) / (maxLng - minLng)) * kol - 0.5;
    const r = ((maxLat - lat) / (maxLat - minLat)) * rader - 0.5;
    const k0 = Math.floor(k);
    const r0 = Math.floor(r);
    if (k0 < 0 || r0 < 0 || k0 >= kol - 1 || r0 >= rader - 1) return 0;
    const [dk, dr] = [k - k0, r - r0];
    const i = r0 * kol + k0;
    const h = (glatt[i] * (1 - dk) + glatt[i + 1] * dk) * (1 - dr) + (glatt[i + kol] * (1 - dk) + glatt[i + kol + 1] * dk) * dr;
    const tilKant = Math.min(0.5 - Math.abs(x / BREDDE), 0.5 - Math.abs(z / LENGDE));
    return h * OVERDREVET * mykt(0.06, 0.13, tilKant);
  };
}

/** Punkter spredt over land på øya, for å finne ut om hele får plass i bildet */
export function punkterPaOya(hoydeVed: (x: number, z: number) => number, avstand = 130): { x: number; z: number }[] {
  const nv = tilMeter([OYA.nord, OYA.vest]);
  const so = tilMeter([OYA.sor, OYA.ost]);
  const ut: { x: number; z: number }[] = [];
  for (let x = nv.x; x <= so.x; x += avstand) for (let z = nv.z; z <= so.z; z += avstand) if (hoydeVed(x, z) > 1.5 * OVERDREVET) ut.push({ x, z });
  return ut;
}

/** Punkter tett langs en linje, så den kan følge bakken */
export function langsBakken(linje: LatLng[], avstand = 12): { x: number; z: number }[] {
  const ut: { x: number; z: number }[] = [];
  linje.map(tilMeter).forEach((p, i, alle) => {
    const forrige = alle[i - 1];
    if (forrige) {
      const biter = Math.ceil(Math.hypot(p.x - forrige.x, p.z - forrige.z) / avstand);
      for (let b = 1; b < biter; b++) ut.push({ x: forrige.x + ((p.x - forrige.x) * b) / biter, z: forrige.z + ((p.z - forrige.z) * b) / biter });
    }
    ut.push(p);
  });
  return ut;
}

/** Et punkt på skjermen, og hvor mye plass det tar til hver side */
export type Merke = { id: string; x: number; y: number; r: number };

/**
 * Merker som ville dekket hverandre, slås sammen under det første av dem.
 * Gir id-ene hvert synlig merke står for; det første er merket selv.
 */
export function samleMerker(merker: Merke[], naerhet = 0.8): Map<string, string[]> {
  const synlige: { m: Merke; ider: string[] }[] = [];
  for (const m of merker) {
    const under = synlige.find((s) => Math.hypot(s.m.x - m.x, s.m.y - m.y) < (s.m.r + m.r) * naerhet);
    if (under) under.ider.push(m.id);
    else synlige.push({ m, ider: [m.id] });
  }
  return new Map(synlige.map((s) => [s.m.id, s.ider]));
}
