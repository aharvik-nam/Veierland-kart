// Svarer på hvilke turer ferga går en dato, gitt rutedata. Rene funksjoner uten klokke og nett.
// Reglene er de samme som i fergeappen (veierland-ferge, src/ruter), kortet ned til det vi trenger.

export type Fastland = 'tenvik' | 'engo';
export type Oykai = 'vestgarden' | 'tangen' | 'albykilen';
export type Kai = Fastland | Oykai;

/** En rundtur fra Tenvik og tilbake: klokkeslett («HH:MM») ved hver kai, ut og inn */
type Rundtur = {
  id: string;
  rowType?: string;
  deadline?: string;
  note?: string;
} & Partial<Record<'tenvikUt' | 'vestgardenUt' | 'albykilenUt' | 'tangenVia' | 'engoUt' | 'tangenUt' | 'tangenInn' | 'engoInn' | 'vestgardenInn' | 'albykilenInn' | 'tenvikInn', string | null>>;

type Uke = { monFri: Rundtur[]; sat: Rundtur[]; sun: Rundtur[] };

/** Formatet til timetable.json i fergeappen, version 1 */
export type Rutedata = {
  version: 1;
  generated: string;
  /** M/F Humla kjører for M/F Jutøya (ÅÅÅÅ-MM-DD) */
  maintenance?: { from: string; to: string };
  /** Engø anløpes fast (MM-DD, hvert år); ellers må det bestilles */
  engoSeason?: { from: string; to: string };
  /** Perioder med egne ruter; første treff gjelder */
  periods: { name: string; from: string; to: string; loops: Uke }[];
  summer: { from: string; to: string; loops: Uke };
  normal: { loops: Uke };
};

/** «Nå» i norsk tid: dato (ÅÅÅÅ-MM-DD) og minutter etter midnatt */
export type Naa = { dato: string; min: number };

export type Reise = {
  fra: Kai;
  til: Kai;
  dato: string;
  avgang: string;
  ankomst: string;
  /** Går bare når noen har bestilt */
  bestilles: boolean;
  /** Når bestillingen senest må være inne, i minutter etter midnatt på avreisedagen (kan være negativt) */
  frist: number | null;
};

// Feltene i den rekkefølgen ferga kjører
const FELT = [
  ['tenvikUt', 'tenvik'], ['vestgardenUt', 'vestgarden'], ['albykilenUt', 'albykilen'], ['tangenVia', 'tangen'],
  ['engoUt', 'engo'], ['tangenUt', 'tangen'], ['tangenInn', 'tangen'], ['engoInn', 'engo'],
  ['vestgardenInn', 'vestgarden'], ['albykilenInn', 'albykilen'], ['tenvikInn', 'tenvik'],
] as const;

export const tilMin = (tid: string) => {
  const [t, m] = tid.split(':').map(Number);
  return t * 60 + m;
};
const somUtc = (dato: string) => Date.parse(`${dato}T00:00:00Z`);
export const leggTilDager = (dato: string, n: number) => new Date(somUtc(dato) + n * 86_400_000).toISOString().slice(0, 10);
export const dagerMellom = (fra: string, til: string) => Math.round((somUtc(til) - somUtc(fra)) / 86_400_000);
/** 0 er søndag */
export const ukedag = (dato: string) => new Date(somUtc(dato)).getUTCDay();

const innenfor = (s: string, p: { from: string; to: string }) => s >= p.from && s <= p.to;

function uke(data: Rutedata, dato: string): Uke {
  const periode = data.periods.find((p) => innenfor(dato, p));
  if (periode) return periode.loops;
  return innenfor(dato.slice(5), data.summer) ? data.summer.loops : data.normal.loops;
}

function rundturer(data: Rutedata, dato: string): Rundtur[] {
  const u = uke(data, dato);
  const dag = ukedag(dato);
  return dag === 0 ? u.sun : dag === 6 ? u.sat : u.monFri;
}

const anlop = (r: Rundtur) =>
  FELT.flatMap(([felt, kai]) => {
    const tid = r[felt];
    return tid ? [{ kai: kai as Kai, tid }] : [];
  });

/** Kaiene ferga går til i sesongen datoen hører til */
export function kaier(data: Rutedata, dato: string): Kai[] {
  const u = uke(data, dato);
  const brukt = new Set([...u.monFri, ...u.sat, ...u.sun].flatMap((r) => anlop(r).map((a) => a.kai)));
  return (['tenvik', 'engo', 'vestgarden', 'tangen', 'albykilen'] as Kai[]).filter((k) => brukt.has(k));
}

function frist(deadline = ''): number {
  // Vanlig frist er kl. 18 samme dag; noen turer må bestilles kvelden før
  const kl = tilMin(/\d\d:\d\d/.exec(deadline)?.[0] ?? '18:00');
  return deadline.startsWith('kvelden før') ? kl - 1440 : kl;
}

/** Alle reiser fra en kai til en annen den dagen, etter avgangstid */
export function reiser(data: Rutedata, dato: string, fra: Kai, til: Kai): Reise[] {
  const humla = !!data.maintenance && innenfor(dato, data.maintenance);
  const engoFast = humla || innenfor(dato.slice(5), data.engoSeason ?? { from: '04-01', to: '09-28' });
  return rundturer(data, dato)
    .flatMap((r) => {
      const stopp = anlop(r);
      // Den korteste strekningen på rundturen, når kaien anløpes både ut og inn
      let best: { i: number; j: number; min: number } | null = null;
      stopp.forEach((a, i) => {
        if (a.kai !== fra) return;
        const j = stopp.findIndex((b, n) => n > i && b.kai === til);
        if (j < 0) return;
        const min = (tilMin(stopp[j].tid) - tilMin(a.tid) + 1440) % 1440;
        if (!best || min < best.min) best = { i, j, min };
      });
      if (!best) return [];
      const { i, j } = best as { i: number; j: number };
      const viaEngo = stopp.slice(i, j + 1).some((s) => s.kai === 'engo');
      const hele = r.rowType === 'booking';
      return [{
        fra, til, dato,
        avgang: stopp[i].tid,
        ankomst: stopp[j].tid,
        bestilles: hele || (viaEngo && (r.rowType === 'engo' || !engoFast)),
        frist: hele ? frist(r.deadline) : null,
      }];
    })
    .sort((a, b) => tilMin(a.avgang) - tilMin(b.avgang));
}

/** Minutter til avgangen */
export const minutterTil = (r: Pick<Reise, 'dato' | 'avgang'>, n: Naa) => dagerMellom(n.dato, r.dato) * 1440 + tilMin(r.avgang) - n.min;

/** De neste reisene man fortsatt kan rekke å ta (og å bestille), inntil en uke fram */
export function nesteReiser(data: Rutedata, n: Naa, fra: Kai, til: Kai, antall: number): Reise[] {
  const ut: Reise[] = [];
  for (let d = 0; d < 8 && ut.length < antall; d++) {
    const dato = leggTilDager(n.dato, d);
    ut.push(...reiser(data, dato, fra, til).filter((r) => minutterTil(r, n) >= 0 && (r.frist === null || d * 1440 + r.frist > n.min)));
  }
  return ut.slice(0, antall);
}
