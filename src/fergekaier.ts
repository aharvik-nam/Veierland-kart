// Fergekaiene på øya, og hvilke av dem ferga går til på en gitt dag. Ruter starter ved en av dem
// når man ikke er på øya. Periodene er de samme som i fergeappen (veierland-ferge, src/data.ts);
// kilden er veierland.org. Endres datoen fergen er tilbake, må den endres her også.
import type { Startpunkt } from './steder';

const VESTGARDEN: Startpunkt = { id: 'vestgarden', navn: 'Vestgården fergeleie', lat: 59.1650133, lng: 10.3434834 };
const TANGEN: Startpunkt = { id: 'tangen', navn: 'Tangen fergekai', lat: 59.1535242, lng: 10.3380491 };
/** Midlertidig kai: der veien ender ved båtforeningen, rett innenfor der ferga ligger */
const ALBYKILEN: Startpunkt = { id: 'albykilen', navn: 'Albykilen fergekai', lat: 59.165599, lng: 10.356444 };

const VANLIG = [VESTGARDEN, TANGEN];
/** Dager (fra og med, til og med) da ferga går til andre kaier enn vanlig */
const PERIODER = [
  // M/F Jutøya er på verksted, og M/F Humla går bare til Albykilen
  { fra: '2026-11-23', til: '2027-04-15', kaier: [ALBYKILEN] },
];

/** Kaiene ferga går til den dagen */
export function apneKaier(na = new Date()): Startpunkt[] {
  const dag = na.toLocaleDateString('sv-SE', { timeZone: 'Europe/Oslo' }); // ÅÅÅÅ-MM-DD
  return PERIODER.find((p) => dag >= p.fra && dag <= p.til)?.kaier ?? VANLIG;
}
