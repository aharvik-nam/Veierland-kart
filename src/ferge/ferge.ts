// Ferga slik appen viser den: kaiene på øya, og de neste avgangene til øya og hjem.
import type { Sted } from '../steder';
import { rutedata } from './rutedata';
import { dagerMellom, kaier, minutterTil, nesteReiser, reiser, tilMin, ukedag, type Fastland, type Kai, type Naa, type Oykai, type Reise } from './ruter';

export type { Fastland, Naa } from './ruter';

export const FERGETELEFON = '918 88 219';
export const FERGEAPP = 'https://veierland-ferge.vercel.app';

export const KAINAVN: Record<Kai, string> = {
  tenvik: 'Tenvik', engo: 'Engø', vestgarden: 'Vestgården', tangen: 'Tangen', albykilen: 'Albykilen',
};

/** Kaiene på øya, som steder man kan gå til */
const KAISTEDER: Record<Oykai, Sted> = {
  vestgarden: {
    id: 'vestgarden', navn: 'Vestgården fergeleie', interesse: 'ferge', lat: 59.1650133, lng: 10.3434834,
    beskrivelse: 'Fergekaien nord på øya. Her er det leskur og sykler til gratis utlån.',
  },
  tangen: {
    id: 'tangen', navn: 'Tangen fergekai', interesse: 'ferge', lat: 59.1535242, lng: 10.3380491,
    beskrivelse: 'Fergekaien vest på øya. Her er det venterom, toalett og drikkevann.',
  },
  // Der veien ender ved båtforeningen, rett innenfor der ferga ligger
  albykilen: {
    id: 'albykilen', navn: 'Albykilen fergekai', interesse: 'ferge', lat: 59.165599, lng: 10.356444,
    beskrivelse: 'Midlertidig fergekai nordøst på øya, ved båtforeningen.',
  },
};
export const kaisteder: Sted[] = Object.values(KAISTEDER);
const paOya = (k: Kai): k is Oykai => k in KAISTEDER;

/** Klokka i Norge, uansett hvor telefonen tror den er */
export function naa(na = new Date()): Naa {
  const [dato, tid] = na.toLocaleString('sv-SE', { timeZone: 'Europe/Oslo' }).split(' ');
  return { dato, min: tilMin(tid) };
}

let husket: { data: unknown; dato: string; kaier: Sted[] } | null = null;
/** Kaiene på øya som ferga går til den dagen. Samme liste til dagen eller rutene endres */
export function apneKaier(na = new Date()): Sted[] {
  const data = rutedata();
  const { dato } = naa(na);
  if (husket?.data !== data || husket.dato !== dato)
    husket = { data, dato, kaier: kaier(data, dato).filter(paOya).map((k) => KAISTEDER[k]) };
  return husket.kaier;
}

/** Om ferga går til Engø i denne sesongen, i tillegg til Tenvik */
export const gaarTilEngo = (n: Naa) => kaier(rutedata(), n.dato).includes('engo');

export type Avgang = {
  id: string;
  /** Kaien den går fra */
  fra: Kai;
  dato: string;
  tid: string;
  /** Minutter til den går */
  om: number;
  /** «i morgen» eller ukedagen, tomt når den går i dag */
  dag: string;
  /** Kaiene man kan gå av på, i rekkefølge */
  til: { kai: Kai; tid: string }[];
  bestilles: boolean;
};

const DAGER = ['søndag', 'mandag', 'tirsdag', 'onsdag', 'torsdag', 'fredag', 'lørdag'];
const dagnavn = (dato: string, n: Naa) => {
  const om = dagerMellom(n.dato, dato);
  return om === 0 ? '' : om === 1 ? 'i morgen' : DAGER[ukedag(dato)];
};

/** Reisene slått sammen til avganger: samme ferge til flere kaier er én avgang */
function avganger(par: [Kai, Kai][], n: Naa, antall: number): Avgang[] {
  const etter = new Map<string, Reise[]>();
  for (const [fra, til] of par)
    for (const r of nesteReiser(rutedata(), n, fra, til, antall)) {
      const id = `${r.dato} ${r.avgang} ${r.fra}`;
      etter.set(id, [...(etter.get(id) ?? []), r]);
    }
  return [...etter]
    .map(([id, r]) => ({
      id,
      fra: r[0].fra,
      dato: r[0].dato,
      tid: r[0].avgang,
      om: minutterTil(r[0], n),
      dag: dagnavn(r[0].dato, n),
      til: r.map((x) => ({ kai: x.til, tid: x.ankomst })).sort((a, b) => tilMin(a.tid) - tilMin(b.tid)),
      bestilles: r.every((x) => x.bestilles),
    }))
    .sort((a, b) => a.om - b.om)
    .slice(0, antall);
}

const oykaier = (n: Naa) => kaier(rutedata(), n.dato).filter(paOya);

export const tilOya = (fra: Fastland, n: Naa, antall: number) => avganger(oykaier(n).map((k) => [fra, k]), n, antall);
/** Avgangene hjem fra øya, eller bare fra én av kaiene */
export const hjem = (til: Fastland, n: Naa, antall: number, fra?: string) =>
  avganger(oykaier(n).filter((k) => !fra || k === fra).map((k) => [k, til]), n, antall);

/** Den siste ferga hjem en dag som går uten bestilling, eller null når den har gått */
export function sisteHjem(til: Fastland, n: Naa, dato = n.dato): { tid: string; fra: Kai } | null {
  const siste = oykaier(n)
    .flatMap((k) => reiser(rutedata(), dato, k, til))
    .filter((r) => !r.bestilles)
    .sort((a, b) => tilMin(a.avgang) - tilMin(b.avgang))
    .at(-1);
  return siste && minutterTil(siste, n) >= 0 ? { tid: siste.avgang, fra: siste.fra } : null;
}

export const kaisted = (k: Kai): Sted | null => (paOya(k) ? KAISTEDER[k] : null);

/** «om 20 min», «om 1 t 5 min», «går nå», eller dagen når den ikke går i dag */
export function omTekst(a: Pick<Avgang, 'om' | 'dag'>): string {
  if (a.dag) return a.dag;
  if (a.om < 1) return 'går nå';
  const t = Math.floor(a.om / 60);
  const m = a.om % 60;
  return `om ${[t && `${t} t`, (m || !t) && `${m} min`].filter(Boolean).join(' ')}`;
}
