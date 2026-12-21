// Gangbare veier og stier på Veierland, fra OpenStreetMap (se scripts/lag-veinett.mjs).
import veinettJson from './data/veinett.json';

export type LatLng = [number, number];

export type Veinett = {
  /** [lat, lng] per node */
  nodes: LatLng[];
  /** [fra, til, meter, ...] */
  edges: number[][];
};

export type KortesteVeier = {
  meter: Float64Array;
  forrige: Int32Array;
};

export type Graf = {
  nodes: LatLng[];
  naermesteNode: (lat: number, lng: number) => { node: number; meter: number };
  kortesteFra: (node: number) => KortesteVeier;
  sti: (veier: KortesteVeier, til: number) => LatLng[];
};

export function avstand(a: LatLng, b: LatLng): number {
  const R = 6371000;
  const rad = Math.PI / 180;
  const dLat = (b[0] - a[0]) * rad;
  const dLng = (b[1] - a[1]) * rad;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

export type Passering = {
  /** Meter langs linjen (i luftlinje mellom punktene) til punktet nærmest p */
  meter: number;
  /** Meter fra p til linjen der */
  avstand: number;
};

/** For hver strekning i linjen: hvor nær p den kommer, og hvor langt ut langs linjen det er */
export function passeringer(linje: LatLng[], p: LatLng): Passering[] {
  const ut: Passering[] = [];
  let gatt = 0;
  for (let i = 1; i < linje.length; i++) {
    const [a, b] = [linje[i - 1], linje[i]];
    const lengde = avstand(a, b);
    // Nærmeste punkt på strekningen, i en flat tilnærming som holder over korte avstander
    const k = Math.cos((p[0] * Math.PI) / 180);
    const [dx, dy] = [(b[1] - a[1]) * k, b[0] - a[0]];
    const l2 = dx * dx + dy * dy;
    const andel = l2 ? Math.min(1, Math.max(0, ((p[1] - a[1]) * k * dx + (p[0] - a[0]) * dy) / l2)) : 0;
    const punkt: LatLng = [a[0] + (b[0] - a[0]) * andel, a[1] + (b[1] - a[1]) * andel];
    ut.push({ meter: gatt + lengde * andel, avstand: avstand(p, punkt) });
    gatt += lengde;
  }
  return ut;
}

/** Linjens lengde i luftlinje mellom punktene */
export function linjelengde(linje: LatLng[]): number {
  let sum = 0;
  for (let i = 1; i < linje.length; i++) sum += avstand(linje[i - 1], linje[i]);
  return sum;
}

export function lagGraf(nett: Veinett): Graf {
  const naboer: [number, number][][] = nett.nodes.map(() => []);
  for (const [a, b, m] of nett.edges) {
    naboer[a].push([b, m]);
    naboer[b].push([a, m]);
  }

  const naermesteNode = (lat: number, lng: number) => {
    let node = 0;
    let meter = Infinity;
    nett.nodes.forEach((p, i) => {
      const d = avstand([lat, lng], p);
      if (d < meter) {
        meter = d;
        node = i;
      }
    });
    return { node, meter };
  };

  // Dijkstra med binær haug
  const kortesteFra = (start: number): KortesteVeier => {
    const meter = new Float64Array(nett.nodes.length).fill(Infinity);
    const forrige = new Int32Array(nett.nodes.length).fill(-1);
    const haug: [number, number][] = [[0, start]];
    meter[start] = 0;
    while (haug.length) {
      const [d, n] = taUt(haug);
      if (d > meter[n]) continue;
      for (const [nabo, m] of naboer[n]) {
        const ny = d + m;
        if (ny < meter[nabo]) {
          meter[nabo] = ny;
          forrige[nabo] = n;
          leggTil(haug, [ny, nabo]);
        }
      }
    }
    return { meter, forrige };
  };

  const sti = (veier: KortesteVeier, til: number): LatLng[] => {
    const ut: LatLng[] = [];
    for (let n = til; n !== -1; n = veier.forrige[n]) ut.push(nett.nodes[n]);
    return ut.reverse();
  };

  return { nodes: nett.nodes, naermesteNode, kortesteFra, sti };
}

function leggTil(haug: [number, number][], x: [number, number]) {
  haug.push(x);
  let i = haug.length - 1;
  while (i > 0) {
    const p = (i - 1) >> 1;
    if (haug[p][0] <= haug[i][0]) break;
    [haug[p], haug[i]] = [haug[i], haug[p]];
    i = p;
  }
}

function taUt(haug: [number, number][]): [number, number] {
  const topp = haug[0];
  const siste = haug.pop()!;
  if (haug.length) {
    haug[0] = siste;
    let i = 0;
    for (;;) {
      const v = 2 * i + 1;
      const h = v + 1;
      let min = i;
      if (v < haug.length && haug[v][0] < haug[min][0]) min = v;
      if (h < haug.length && haug[h][0] < haug[min][0]) min = h;
      if (min === i) break;
      [haug[min], haug[i]] = [haug[i], haug[min]];
      i = min;
    }
  }
  return topp;
}

let standardGraf: Graf | null = null;
export const veinett = (): Graf => (standardGraf ??= lagGraf(veinettJson as unknown as Veinett));
