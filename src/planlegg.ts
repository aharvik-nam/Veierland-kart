// Lager en planlagt tur: en rundtur fra et startpunkt innom steder som passer interessene,
// innenfor tiden man har. Se GLOSSARY.md for ordene.
import { interesse, type InteresseId } from './interesser';
import { steder as alleSteder, type Sted, type Startpunkt } from './steder';
import { veinett, type Graf, type LatLng } from './veinett';

export const GANGFART_M_PER_MIN = 4000 / 60;
/** Steder lenger unna sti enn dette kan ikke nås til fots */
export const MAKS_AVSTAND_TIL_STI = 150;

export type Valg = {
  start: Startpunkt;
  interesser: InteresseId[];
  minutter: number;
  /** 0 gir standardforslaget; andre tall gir et annet forslag */
  variant: number;
  /** Steder man har valgt selv (id-er). Da besøkes akkurat disse, i beste rekkefølge. */
  egne?: string[];
};

export type Stopp = {
  sted: Sted;
  /** Minutter fra start til man er fremme */
  ankomst: number;
  /** Meter gått fra start til man er fremme */
  meter: number;
  opphold: number;
};

export type PlanlagtTur = {
  stopp: Stopp[];
  linje: LatLng[];
  meter: number;
  minutter: number;
  /** Valgte interesser det ikke ble tid til */
  mangler: InteresseId[];
};

type Punkt = { pos: LatLng; node: number; tilSti: number; opphold: number; sted?: Sted };

export function planleggTur(valg: Valg, steder: Sted[] = alleSteder, graf: Graf = veinett()): PlanlagtTur {
  const tilPunkt = (pos: LatLng, opphold: number, sted?: Sted): Punkt => {
    const { node, meter } = graf.naermesteNode(pos[0], pos[1]);
    return { pos, node, tilSti: meter, opphold, sted };
  };

  const start = tilPunkt([valg.start.lat, valg.start.lng], 0);
  const egne = valg.egne && new Set(valg.egne);
  const grense = egne ? Infinity : valg.minutter;
  const kandidater = steder
    .filter((s) => (egne ? egne.has(s.id) : valg.interesser.includes(s.interesse)))
    .map((s) => tilPunkt([s.lat, s.lng], interesse(s.interesse).opphold, s))
    .filter((p) => p.tilSti <= MAKS_AVSTAND_TIL_STI);

  // Punkt 0 er start, resten er kandidater
  const punkter = [start, ...kandidater];
  const veier = punkter.map((p) => graf.kortesteFra(p.node));
  const meter = (a: number, b: number) =>
    a === b ? 0 : punkter[a].tilSti + veier[a].meter[punkter[b].node] + punkter[b].tilSti;

  const tid = (rute: number[]) => {
    let min = 0;
    for (let i = 1; i < rute.length; i++) min += meter(rute[i - 1], rute[i]) / GANGFART_M_PER_MIN + punkter[rute[i]].opphold;
    return min;
  };

  // Et annet forslag får litt tilfeldig vekting av hvert sted
  const tilfeldig = lagTilfeldig(valg.variant);
  const vekt = punkter.map(() => (valg.variant === 0 ? 1 : 0.4 + tilfeldig() * 1.2));

  const besokt = new Set<number>();
  let rute = [0, 0];

  // Billigste sted å sette inn blant `aktuelle`, som fortsatt får plass i tiden
  const billigsteInnsetting = (aktuelle: number[]) => {
    let beste: { rute: number[]; poeng: number } | null = null;
    const forTid = tid(rute);
    for (const k of aktuelle) {
      if (besokt.has(k) || !Number.isFinite(meter(0, k))) continue;
      for (let i = 1; i < rute.length; i++) {
        const ny = [...rute.slice(0, i), k, ...rute.slice(i)];
        const nyTid = tid(ny);
        if (nyTid > grense) continue;
        const poeng = (nyTid - forTid) * vekt[k];
        if (!beste || poeng < beste.poeng) beste = { rute: ny, poeng };
      }
    }
    return beste?.rute ?? null;
  };

  // Anbefalte steder går foran nærmere steder når tiden rekker
  const besteInnsetting = (aktuelle: number[]) =>
    billigsteInnsetting(aktuelle.filter((k) => punkter[k].sted?.anbefalt)) ?? billigsteInnsetting(aktuelle);

  const settInn = (ny: number[]) => {
    rute = forbedreRekkefolge(ny, tid);
    ny.forEach((k) => besokt.add(k));
  };

  const alle = kandidater.map((_, i) => i + 1);
  if (egne) {
    // Egne steder: alle med, i den rekkefølgen som gir kortest tur
    for (let ny = billigsteInnsetting(alle); ny; ny = billigsteInnsetting(alle)) settInn(ny);
    return lagTur([], rute);
  }

  // Først minst ett sted fra hver valgt interesse, billigste først
  const dekket = () => new Set([...besokt].flatMap((k) => (k ? [punkter[k].sted!.interesse] : [])));
  for (;;) {
    const udekket = alle.filter((k) => !dekket().has(punkter[k].sted!.interesse));
    const ny = besteInnsetting(udekket);
    if (!ny) break;
    settInn(ny);
  }
  const mangler = valg.interesser.filter((id) => !dekket().has(id));

  // Så så mange flere som tiden rekker
  for (let ny = besteInnsetting(alle); ny; ny = besteInnsetting(alle)) settInn(ny);
  return lagTur(mangler, rute);

  // Gjør rekkefølgen om til en tur med linje, stopp og tider
  function lagTur(mangler: InteresseId[], rute: number[]): PlanlagtTur {
    const stopp: Stopp[] = [];
    const linje: LatLng[] = [start.pos];
    let totalMeter = 0;
    let klokke = 0;
    for (let i = 1; i < rute.length; i++) {
      const [fra, til] = [rute[i - 1], rute[i]];
      if (fra === til) continue;
      totalMeter += meter(fra, til);
      klokke += meter(fra, til) / GANGFART_M_PER_MIN;
      linje.push(...graf.sti(veier[fra], punkter[til].node), punkter[til].pos);
      const sted = punkter[til].sted;
      if (sted) {
        stopp.push({ sted, ankomst: Math.round(klokke), meter: Math.round(totalMeter), opphold: punkter[til].opphold });
        klokke += punkter[til].opphold;
      }
    }

    return { stopp, linje, meter: Math.round(totalMeter), minutter: Math.round(klokke), mangler };
  }
}

/** Om et sted ligger nær nok en vei eller sti til å kunne være med på en tur */
export function kanNas(sted: Sted, graf: Graf = veinett()): boolean {
  return graf.naermesteNode(sted.lat, sted.lng).meter <= MAKS_AVSTAND_TIL_STI;
}

// 2-opt: snu deler av ruten så lenge det gir kortere tid. Start og slutt ligger fast.
function forbedreRekkefolge(rute: number[], tid: (r: number[]) => number): number[] {
  let beste = rute;
  let besteTid = tid(rute);
  let bedre = true;
  while (bedre) {
    bedre = false;
    for (let i = 1; i < beste.length - 2; i++) {
      for (let j = i + 1; j < beste.length - 1; j++) {
        const ny = [...beste.slice(0, i), ...beste.slice(i, j + 1).reverse(), ...beste.slice(j + 1)];
        const nyTid = tid(ny);
        if (nyTid < besteTid - 0.01) {
          beste = ny;
          besteTid = nyTid;
          bedre = true;
        }
      }
    }
  }
  return beste;
}

// Enkel tilfeldighetsgenerator med frø, så samme variant alltid gir samme tur
function lagTilfeldig(fro: number) {
  let a = (fro * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Om en posisjon (f.eks. «min posisjon») er nær nok veinettet til å starte en tur */
export function erPaVeierland(lat: number, lng: number, graf: Graf = veinett()): boolean {
  return graf.naermesteNode(lat, lng).meter <= 300;
}
