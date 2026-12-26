// Rutetidene. Appen har med seg en kopi (src/data/fergetider.json) og henter nye fra fergeappen
// når den åpnes. Det nyeste settet gjelder, så tidene bare trenger å vedlikeholdes i fergeappen.
import innebygd from '../data/fergetider.json';
import type { Rutedata } from './ruter';

const KILDE = 'https://veierland-ferge.vercel.app/timetable.json';
const NOKKEL = 'veierland-fergetider';
const HENT_ETTER = 30 * 60_000;

/** Rutedata fra tekst, eller null når formatet ikke er det vi kjenner */
export function tolkRutedata(tekst: string | null): Rutedata | null {
  try {
    const t = JSON.parse(tekst ?? '') as Rutedata | null;
    const uke = (l: Rutedata['normal'] | undefined) => [l?.loops?.monFri, l?.loops?.sat, l?.loops?.sun].every(Array.isArray);
    return t?.version === 1 && typeof t.generated === 'string' && Array.isArray(t.periods) && t.periods.every(uke) && uke(t.summer) && uke(t.normal)
      ? t
      : null;
  } catch {
    return null;
  }
}

function lagret(): Rutedata | null {
  try {
    return tolkRutedata(localStorage.getItem(NOKKEL));
  } catch {
    return null;
  }
}

const nyeste = (a: Rutedata, b: Rutedata | null) => (b && b.generated > a.generated ? b : a);
let gjeldende = nyeste(innebygd as unknown as Rutedata, lagret());
let sistHentet = 0;

export const rutedata = () => gjeldende;

/** Hent nye tider. Svarer om de er endret; uten nett beholdes de vi har */
export async function oppdaterRutedata(): Promise<boolean> {
  if (Date.now() - sistHentet < HENT_ETTER) return false;
  sistHentet = Date.now();
  try {
    const svar = await fetch(KILDE);
    const tekst = svar.ok ? await svar.text() : null;
    const ny = nyeste(gjeldende, tolkRutedata(tekst));
    if (ny === gjeldende) return false;
    gjeldende = ny;
    localStorage.setItem(NOKKEL, tekst!);
    return true;
  } catch {
    return false;
  }
}
