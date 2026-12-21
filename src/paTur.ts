// På tur: hvor man er på den planlagte turen ut fra posisjonen sin, hva som er neste stopp,
// og hvilke fortellinger man er nær nok til at de skal vises.
import { GANGFART_M_PER_MIN, type PlanlagtTur } from './planlegg';
import type { Underveis } from './fortellinger';
import { avstand, linjelengde, passeringer, type LatLng } from './veinett';

/** Fortellinger og stopp vises når man er så nær dem */
export const NAER_FORTELLING = 80;
/** …eller når man passerer stedet på ruten der fortellingen hører til */
const PASSERT_ETTER = 150;
export const NAER_STOPP = 40;
/** Lenger enn dette fra ruten regnes som å ha gått feil */
export const UTENFOR_RUTEN = 80;
/** Hvor langt bakover på ruten man kan ha gått siden sist, f.eks. fordi GPS-en hopper */
const SLINGRINGSMONN = 50;

export type TurStatus = {
  /** Meter gått langs turen, som i turens stopp */
  meter: number;
  /** Meter fra ruten */
  avvik: number;
  /** Indeks i turens stopp for neste stopp, eller null når alle er passert */
  nesteStopp: number | null;
  /** Meter langs ruten til neste stopp, eller tilbake til start */
  igjen: number;
  /** Omtrentlige minutter gange dit */
  minutterIgjen: number;
  /** Indeks i turens stopp når man står ved et stopp, ellers null */
  vedStopp: number | null;
  /** Indekser i fortellingene underveis som man er nær eller nettopp har passert */
  naer: number[];
};

/**
 * Status for en posisjon på turen. `forrigeMeter` er hvor langt man var kommet sist, så
 * en rute som går samme vei fram og tilbake regner med at man er på vei videre.
 */
export function statusPaTur(tur: PlanlagtTur, underveis: Underveis[], pos: LatLng, forrigeMeter = 0): TurStatus {
  const skala = tur.meter / Math.max(linjelengde(tur.linje), 1);
  const alle = passeringer(tur.linje, pos).map((p) => ({ meter: p.meter * skala, avstand: p.avstand }));
  const naermest = (liste: typeof alle) => liste.reduce((a, b) => (b.avstand < a.avstand ? b : a), liste[0]);

  // Foretrekk passeringer framover på ruten når de er nær nok
  const framover = alle.filter((p) => p.meter >= forrigeMeter - SLINGRINGSMONN);
  const forslag = framover.length ? naermest(framover) : null;
  const her = forslag && forslag.avstand <= UTENFOR_RUTEN ? forslag : naermest(alle);
  const meter = Math.max(0, Math.min(tur.meter, her?.meter ?? 0));

  const vedStopp = tur.stopp.findIndex((s) => avstand(pos, [s.sted.lat, s.sted.lng]) <= NAER_STOPP);
  const neste = tur.stopp.findIndex((s, i) => s.meter > meter && i !== vedStopp);
  const igjen = Math.max(0, (neste >= 0 ? tur.stopp[neste].meter : tur.meter) - meter);

  return {
    meter: Math.round(meter),
    avvik: Math.round(her?.avstand ?? 0),
    nesteStopp: neste >= 0 ? neste : null,
    igjen: Math.round(igjen),
    minutterIgjen: Math.round(igjen / GANGFART_M_PER_MIN),
    vedStopp: vedStopp >= 0 ? vedStopp : null,
    naer: underveis.flatMap((u, i) =>
      avstand(pos, [u.fortelling.lat, u.fortelling.lng]) <= NAER_FORTELLING ||
      ((her?.avstand ?? 0) <= UTENFOR_RUTEN && meter >= u.meter && meter <= u.meter + PASSERT_ETTER)
        ? [i]
        : [],
    ),
  };
}
