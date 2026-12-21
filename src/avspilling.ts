// Avspilling av en planlagt tur: hvor man er på turen etter et gitt antall sekunder avspilling.
// Gangen spilles av på GANG_SEKUNDER uansett turens lengde, og hvert stopp får en kort pause.
import { GANGFART_M_PER_MIN, type PlanlagtTur } from './planlegg';
import { avstand, type LatLng } from './veinett';

export const GANG_SEKUNDER = 20;
export const PAUSE_SEKUNDER = 1.5;

export type Posisjon = {
  pos: LatLng;
  /** Minutter fra start, som i turens klokke */
  minutt: number;
  /** Meter gått fra start */
  meter: number;
  /** Indeks i turens stopp når man står ved et stopp, ellers null */
  stopp: number | null;
  ferdig: boolean;
};

export function varighet(tur: PlanlagtTur): number {
  return GANG_SEKUNDER + tur.stopp.length * PAUSE_SEKUNDER;
}

export function posisjonEtter(tur: PlanlagtTur, sekunder: number): Posisjon {
  const meterPerSekund = tur.meter / GANG_SEKUNDER;
  let t = 0;
  let meter = 0;
  let minutt = 0;
  let stopp: number | null = null;

  const ga = (tilMeter: number) => {
    const igjen = (tilMeter - meter) / meterPerSekund;
    const del = Math.min(1, Math.max(0, (sekunder - t) / igjen || 0));
    const gatt = (tilMeter - meter) * del;
    meter += gatt;
    minutt += gatt / GANGFART_M_PER_MIN;
    t += igjen;
    return del < 1;
  };

  let underveis = false;
  for (let i = 0; i < tur.stopp.length && !underveis; i++) {
    const s = tur.stopp[i];
    if (ga(s.meter)) {
      underveis = true;
      break;
    }
    if (sekunder < t + PAUSE_SEKUNDER) {
      stopp = i;
      minutt = s.ankomst + (s.opphold * (sekunder - t)) / PAUSE_SEKUNDER;
      underveis = true;
      break;
    }
    t += PAUSE_SEKUNDER;
    minutt = s.ankomst + s.opphold;
  }
  if (!underveis) ga(tur.meter);

  return {
    pos: punktLangs(tur.linje, meter / Math.max(tur.meter, 1)),
    minutt: Math.round(minutt),
    meter: Math.round(meter),
    stopp,
    ferdig: sekunder >= varighet(tur),
  };
}

/** Punktet en gitt andel (0–1) ut langs linjen */
export function punktLangs(linje: LatLng[], andel: number): LatLng {
  const deler = linje.slice(1).map((p, i) => avstand(linje[i], p));
  let igjen = Math.min(1, Math.max(0, andel)) * deler.reduce((a, b) => a + b, 0);
  for (let i = 0; i < deler.length; i++) {
    if (igjen <= deler[i]) {
      const f = deler[i] ? igjen / deler[i] : 0;
      const [a, b] = [linje[i], linje[i + 1]];
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
    }
    igjen -= deler[i];
  }
  return linje[linje.length - 1];
}
