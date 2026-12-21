// Leser fortellinger høyt med telefonens egen talestemme, så man kan gå og lytte i stedet
// for å se ned på skjermen. Bruker en norsk stemme når telefonen har en.
import type { Fortelling } from './fortellinger';

const tale = (): SpeechSynthesis | null => (typeof speechSynthesis === 'undefined' ? null : speechSynthesis);

export const kanLeseOpp = () => tale() !== null;

/** Beste norske stemme: bokmål, så norsk generelt, så nynorsk */
export function norskStemme(stemmer: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  const med = (re: RegExp) => stemmer.find((s) => re.test(s.lang.replace('_', '-')));
  return med(/^nb\b/i) ?? med(/^no\b/i) ?? med(/^nn\b/i) ?? null;
}

/** Teksten som leses: navnet, en liten pause, og fortellingen */
export const opplesningstekst = (f: Fortelling) => `${f.navn}. ${f.tekst.replace(/\s*\n+\s*/g, ' ')}`;

/** Leser teksten høyt og avbryter det som ble lest før. `ferdig` kalles når den er lest eller avbrutt. */
export function lesOpp(tekst: string, ferdig?: () => void) {
  const t = tale();
  if (!t) return;
  t.cancel();
  const ytring = new SpeechSynthesisUtterance(tekst);
  ytring.lang = 'nb-NO';
  ytring.rate = 0.95;
  const stemme = norskStemme(t.getVoices());
  if (stemme) ytring.voice = stemme;
  if (ferdig) ytring.onend = ytring.onerror = () => ferdig();
  t.speak(ytring);
}

export function stoppOpplesning() {
  tale()?.cancel();
}

/**
 * Safari på iPhone leser bare opp etter at brukeren har trykket på noe.
 * Kalles fra «Start turen», så senere opplesning underveis får lov.
 */
export function vekkTalen() {
  const t = tale();
  if (!t) return;
  const stille = new SpeechSynthesisUtterance('');
  stille.volume = 0;
  t.speak(stille);
}

const NOKKEL = 'veierland-opplesning';

/** Om opplesning er slått på; på som standard */
export function lagretOpplesning(): boolean {
  try {
    return localStorage.getItem(NOKKEL) !== 'av';
  } catch {
    return true;
  }
}

export function lagreOpplesning(pa: boolean) {
  try {
    localStorage.setItem(NOKKEL, pa ? 'pa' : 'av');
  } catch {
    // Uten lagring gjelder valget bare til appen lukkes
  }
}
