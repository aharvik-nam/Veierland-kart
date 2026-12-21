// Avspilling av en planlagt tur: hvor man er på turen etter et gitt antall sekunder avspilling.
// Gangen spilles av på GANG_SEKUNDER uansett turens lengde. Hvert stopp får en kort pause,
// og hver fortelling underveis en pause som er lang nok til å lese den.
import { GANGFART_M_PER_MIN, type PlanlagtTur } from './planlegg';
import type { Underveis } from './fortellinger';
import { avstand, type LatLng } from './veinett';

export const GANG_SEKUNDER = 20;
export const PAUSE_SEKUNDER = 1.5;

/** Sekunder til å lese en fortelling: 3 for en kort setning, opptil 10 for flere avsnitt */
export function lesetid(tekst: string): number {
  return Math.min(10, Math.max(3, 1.5 + tekst.length / 50));
}

export type Posisjon = {
  pos: LatLng;
  /** Minutter fra start, som i turens klokke */
  minutt: number;
  /** Meter gått fra start */
  meter: number;
  /** Indeks i turens stopp når man står ved et stopp, ellers null */
  stopp: number | null;
  /** Indeks i fortellingene underveis når man leser en, ellers null */
  fortelling: number | null;
  ferdig: boolean;
};

type Hendelse = { meter: number; pause: number; stopp?: number; fortelling?: number };

function hendelser(tur: PlanlagtTur, underveis: Underveis[]): Hendelse[] {
  return [
    ...tur.stopp.map((s, i) => ({ meter: s.meter, pause: PAUSE_SEKUNDER, stopp: i })),
    ...underveis.map((u, i) => ({ meter: u.meter, pause: lesetid(u.fortelling.tekst), fortelling: i })),
  ].sort((a, b) => a.meter - b.meter);
}

export function varighet(tur: PlanlagtTur, underveis: Underveis[] = []): number {
  return GANG_SEKUNDER + hendelser(tur, underveis).reduce((sum, h) => sum + h.pause, 0);
}

export function posisjonEtter(tur: PlanlagtTur, sekunder: number, underveis: Underveis[] = []): Posisjon {
  const meterPerSekund = tur.meter / GANG_SEKUNDER;
  let t = 0;
  let meter = 0;
  let minutt = 0;

  // Gå mot `tilMeter`; sant hvis man fortsatt er underveis dit
  const ga = (tilMeter: number) => {
    const igjen = (tilMeter - meter) / meterPerSekund;
    const del = Math.min(1, Math.max(0, (sekunder - t) / igjen || 0));
    const gatt = (tilMeter - meter) * del;
    meter += gatt;
    minutt += gatt / GANGFART_M_PER_MIN;
    t += igjen;
    return del < 1;
  };

  const svar = (stopp: number | null = null, fortelling: number | null = null): Posisjon => ({
    pos: punktLangs(tur.linje, meter / Math.max(tur.meter, 1)),
    minutt: Math.round(minutt),
    meter: Math.round(meter),
    stopp,
    fortelling,
    ferdig: sekunder >= varighet(tur, underveis),
  });

  for (const h of hendelser(tur, underveis)) {
    if (ga(h.meter)) return svar();
    const s = h.stopp !== undefined ? tur.stopp[h.stopp] : null;
    if (sekunder < t + h.pause) {
      // Klokka går med oppholdet på et stopp, men ikke mens man leser en fortelling
      if (s) minutt = s.ankomst + (s.opphold * (sekunder - t)) / h.pause;
      return svar(h.stopp ?? null, h.fortelling ?? null);
    }
    t += h.pause;
    if (s) minutt = s.ankomst + s.opphold;
  }
  ga(tur.meter);
  return svar();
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
