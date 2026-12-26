// Ruten fra der man står til stedet man vil gå til, langs veiene og stiene på øya.
// Se GLOSSARY.md for ordene.
import { apneKaier } from './ferge/ferge';
import type { Sted, Startpunkt } from './steder';
import { avstand, veinett, type Graf, type LatLng } from './veinett';

export const GANGFART_M_PER_MIN = 4000 / 60;
/** Steder lenger unna sti enn dette kan ikke nås til fots */
export const MAKS_AVSTAND_TIL_STI = 150;
/** Posisjoner lenger unna veinettet enn dette regnes som utenfor øya */
const MAKS_AVSTAND_PA_OYA = 300;

export type Stopp = {
  sted: Sted;
  /** Minutter fra start til man er fremme */
  ankomst: number;
  /** Meter gått fra start til man er fremme */
  meter: number;
};

export type Rute = {
  /** Målet; ruten har ett stopp, men turmodus og fortellingene regner med en liste */
  stopp: Stopp[];
  linje: LatLng[];
  meter: number;
  minutter: number;
};

/** Korteste vei til fots fra et startpunkt til et sted */
export function ruteTil(fra: Startpunkt, sted: Sted, graf: Graf = veinett()): Rute {
  const a = graf.naermesteNode(fra.lat, fra.lng);
  const b = graf.naermesteNode(sted.lat, sted.lng);
  const veier = graf.kortesteFra(a.node);
  const langs = a.node === b.node ? 0 : veier.meter[b.node];
  const meter = Math.round(a.meter + langs + b.meter);
  const linje: LatLng[] = [[fra.lat, fra.lng], ...(a.node === b.node ? [] : graf.sti(veier, b.node)), [sted.lat, sted.lng]];
  const minutter = Math.max(1, Math.round(meter / GANGFART_M_PER_MIN));
  return { stopp: [{ sted, ankomst: minutter, meter }], linje, meter, minutter };
}

/** Om man kan gå til et sted: det ligger nær nok en vei eller sti, og er ikke merket utenSti */
export function kanNas(sted: Sted, graf: Graf = veinett()): boolean {
  return !sted.utenSti && graf.naermesteNode(sted.lat, sted.lng).meter <= MAKS_AVSTAND_TIL_STI;
}

/** Om en posisjon er nær nok veinettet til at man er på øya */
export function erPaVeierland(lat: number, lng: number, graf: Graf = veinett()): boolean {
  return graf.naermesteNode(lat, lng).meter <= MAKS_AVSTAND_PA_OYA;
}

/** Fergekaien nærmest et punkt, blant dem ferga går til nå */
export function naermesteKai(pos: LatLng, kaier: Startpunkt[] = apneKaier()): Startpunkt {
  return kaier.reduce((a, b) => (avstand(pos, [b.lat, b.lng]) < avstand(pos, [a.lat, a.lng]) ? b : a));
}

/**
 * Hvor ruten starter: der man står hvis man er på øya, ellers fergekaien nærmest der man er
 * (eller nærmest stedet, når posisjonen ikke er kjent).
 */
export function startpunkt(pos: LatLng | null, sted: Sted, kaier: Startpunkt[] = apneKaier()): Startpunkt {
  if (pos && erPaVeierland(pos[0], pos[1])) return { id: 'her', navn: 'Der du står', lat: pos[0], lng: pos[1] };
  return naermesteKai(pos ?? [sted.lat, sted.lng], kaier);
}
