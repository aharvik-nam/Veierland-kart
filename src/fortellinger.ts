// Fortellinger: stedsnavn og lokalhistorie som vises når turen går forbi.
// Alle ligger i src/data/fortellinger.json. Legg til nye der.
import fortellingerJson from './data/fortellinger.json';
import type { Rute } from './rute';
import type { Bilde } from './bilder';
import { linjelengde, passeringer } from './veinett';

export type Fortelling = {
  navn: string;
  tekst: string;
  /** Hvor historien er hentet fra, vist under teksten */
  kilde?: string;
  /** Meter fra ruten den kan ses på, for noe som synes godt på avstand. Ellers MAKS_AVSTAND_TIL_RUTE */
  synligFra?: number;
  bilde?: Bilde;
  lat: number;
  lng: number;
};

export const fortellinger = fortellingerJson as Fortelling[];

/** Fortellinger lenger unna ruten enn dette tas ikke med */
export const MAKS_AVSTAND_TIL_RUTE = 120;

export type Underveis = {
  fortelling: Fortelling;
  /** Meter gått fra start når man passerer, som i turens stopp */
  meter: number;
};

/** Fortellingene turen passerer, i den rekkefølgen man kommer til dem */
export function fortellingerLangs(
  tur: Rute,
  liste: Fortelling[] = fortellinger,
  maks = MAKS_AVSTAND_TIL_RUTE,
): Underveis[] {
  const lengde = linjelengde(tur.linje);
  if (!lengde) return [];
  // Linjen måles i luftlinje mellom punktene; skaler til turens meter
  const skala = tur.meter / lengde;

  const ut: Underveis[] = [];
  for (const f of liste) {
    // Første gang man passerer innenfor avstanden
    const forbi = passeringer(tur.linje, [f.lat, f.lng]).find((p) => p.avstand <= Math.max(maks, f.synligFra ?? 0));
    if (forbi) ut.push({ fortelling: f, meter: Math.round(forbi.meter * skala) });
  }
  return ut.sort((a, b) => a.meter - b.meter);
}
