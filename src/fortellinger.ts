// Fortellinger: stedsnavn og lokalhistorie som vises når turen går forbi.
// Alle ligger i src/data/fortellinger.json. Legg til nye der.
import fortellingerJson from './data/fortellinger.json';
import type { PlanlagtTur } from './planlegg';
import { avstand, type LatLng } from './veinett';

export type Fortelling = {
  navn: string;
  tekst: string;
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
  tur: PlanlagtTur,
  liste: Fortelling[] = fortellinger,
  maks = MAKS_AVSTAND_TIL_RUTE,
): Underveis[] {
  const { linje } = tur;
  const deler = linje.slice(1).map((p, i) => avstand(linje[i], p));
  const lengde = deler.reduce((a, b) => a + b, 0);
  if (!lengde) return [];
  // Linjen måles i luftlinje mellom punktene; skaler til turens meter
  const skala = tur.meter / lengde;

  const ut: Underveis[] = [];
  for (const f of liste) {
    const p: LatLng = [f.lat, f.lng];
    let gatt = 0;
    for (let i = 0; i < deler.length; i++) {
      const { punkt, andel } = naermestePaStrekning(p, linje[i], linje[i + 1]);
      if (avstand(p, punkt) <= maks) {
        ut.push({ fortelling: f, meter: Math.round((gatt + deler[i] * andel) * skala) });
        break; // første gang man passerer
      }
      gatt += deler[i];
    }
  }
  return ut.sort((a, b) => a.meter - b.meter);
}

// Nærmeste punkt på strekningen a–b, i en flat tilnærming som holder over korte avstander
function naermestePaStrekning(p: LatLng, a: LatLng, b: LatLng) {
  const k = Math.cos((p[0] * Math.PI) / 180);
  const [ax, ay, bx, by, px, py] = [a[1] * k, a[0], b[1] * k, b[0], p[1] * k, p[0]];
  const dx = bx - ax;
  const dy = by - ay;
  const l2 = dx * dx + dy * dy;
  const andel = l2 ? Math.min(1, Math.max(0, ((px - ax) * dx + (py - ay) * dy) / l2)) : 0;
  return { punkt: [a[0] + (b[0] - a[0]) * andel, a[1] + (b[1] - a[1]) * andel] as LatLng, andel };
}
