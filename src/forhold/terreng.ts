// Høydemodellen for øya: overflaten med trær og hus (DOM) og bakken (DTM) fra Kartverket,
// 15 m ruter. Brukes til å finne hvor sola når fram og hvor det er le for vinden.
// Fila public/terreng/hoyde.bin er de to rutenettene etter hverandre, desimeter som uint16,
// rad for rad fra nordvest. Beregningene er overført fra den gamle Veierland-kart-appen.

export type Terreng = {
  minLng: number;
  minLat: number;
  maxLng: number;
  maxLat: number;
  kol: number;
  rader: number;
  ruteM: number;
  /** Overflaten (trær, hus, åser), desimeter */
  overflate: Uint16Array;
  /** Bakken der man står, desimeter */
  bakke: Uint16Array;
};

export const TERRENG_RAMME = { minLng: 10.31, minLat: 59.12, maxLng: 10.4, maxLat: 59.21, kol: 342, rader: 668, ruteM: 15 };

let lasting: Promise<Terreng> | null = null;

/** Henter høydemodellen én gang (rundt 400 kB komprimert) */
export function hentTerreng(): Promise<Terreng> {
  lasting ??= fetch('/terreng/hoyde.bin')
    .then((svar) => {
      if (!svar.ok) throw new Error(`HTTP ${svar.status}`);
      return svar.arrayBuffer();
    })
    .then((buf) => lagTerreng(buf))
    .catch((feil) => {
      lasting = null;
      throw feil;
    });
  return lasting;
}

export function lagTerreng(buf: ArrayBuffer, ramme = TERRENG_RAMME): Terreng {
  const n = ramme.kol * ramme.rader;
  return { ...ramme, overflate: new Uint16Array(buf, 0, n), bakke: new Uint16Array(buf, n * 2, n) };
}

const overflate = (g: Terreng, r: number, k: number) =>
  r < 0 || r >= g.rader || k < 0 || k >= g.kol ? 0 : g.overflate[r * g.kol + k] / 10;
const bakke = (g: Terreng, r: number, k: number) =>
  r < 0 || r >= g.rader || k < 0 || k >= g.kol ? 0 : g.bakke[r * g.kol + k] / 10;

/** Over 2,5 m mellom bakke og overflate: man står i skogen eller under tak */
const underTak = (g: Terreng, r: number, k: number) => overflate(g, r, k) - bakke(g, r, k) > 2.5;
/** Sjøen har ingen høyde i modellen */
export const erSjo = (g: Terreng, r: number, k: number) => bakke(g, r, k) <= 0.3;

/** Største vinkel opp mot overflaten i en retning, sett fra øyehøyde der man står */
export function horisont(g: Terreng, r: number, k: number, retning: number, maksM: number, bareBakke = false): number {
  const h0 = bakke(g, r, k) + 1.6;
  const v = (retning * Math.PI) / 180;
  const dk = Math.sin(v);
  const dr = -Math.cos(v);
  let best = -90;
  const steg = Math.floor(maksM / g.ruteM);
  for (let s = 1; s <= steg; s++) {
    const h = (bareBakke ? bakke : overflate)(g, Math.round(r + dr * s), Math.round(k + dk * s));
    if (h <= 0) continue;
    const vinkel = (Math.atan2(h - h0, s * g.ruteM) * 180) / Math.PI;
    if (vinkel > best) best = vinkel;
  }
  return best;
}

/**
 * Sol på land for hver rute: 1 i sol, 0 i skygge fra åser, trær eller hus, 2 inne i skogen
 * eller under tak (alltid skygge, men trærne på kartet viser det allerede), -1 for sjøen.
 */
export function solfelt(g: Terreng, asimut: number, hoyde: number): Int8Array {
  const ut = new Int8Array(g.kol * g.rader);
  for (let r = 0; r < g.rader; r++) {
    for (let k = 0; k < g.kol; k++) {
      const i = r * g.kol + k;
      if (erSjo(g, r, k)) ut[i] = -1;
      else if (underTak(g, r, k)) ut[i] = 2;
      else if (hoyde <= 0) ut[i] = 0;
      else ut[i] = horisont(g, r, k, asimut, 400) < hoyde ? 1 : 0;
    }
  }
  return ut;
}

/**
 * Le for vinden fra en retning: 0 helt åpent, 1 godt i le. Rundt 8° opp mot noe
 * på vindsiden innen 300 m gir god le; i skogen er man i le.
 */
/** Le for hver rute på land, 0 åpent til 1 i fullt le. Uten skog: bare le bak åser og knauser. */
export function lefelt(g: Terreng, vindFra: number, medSkog = true): Float32Array {
  const ut = new Float32Array(g.kol * g.rader);
  for (let r = 0; r < g.rader; r++) {
    for (let k = 0; k < g.kol; k++) {
      if (erSjo(g, r, k)) continue;
      ut[r * g.kol + k] = medSkog
        ? underTak(g, r, k) ? 1 : Math.min(1, Math.max(0, horisont(g, r, k, vindFra, 300) / 8))
        : Math.min(1, Math.max(0, (horisont(g, r, k, vindFra, 300, true) - 1) / 6));
    }
  }
  return ut;
}

/** Ruta et punkt ligger i, eller null utenfor modellen */
export function rute(g: Terreng, lat: number, lng: number): { r: number; k: number } | null {
  const k = Math.round(((lng - g.minLng) / (g.maxLng - g.minLng)) * (g.kol - 1));
  const r = Math.round(((g.maxLat - lat) / (g.maxLat - g.minLat)) * (g.rader - 1));
  return r < 0 || r >= g.rader || k < 0 || k >= g.kol ? null : { r, k };
}
