// iPad og PC: der står menyen og kortene i et fast panel til venstre for kartet, i stedet for i
// stripa nederst. En telefon på tvers er bred nok, men for lav, så den beholder stripa.
import { useSyncExternalStore } from 'react';

export const BRED_SKJERM = '(min-width: 700px) and (min-height: 500px)';

const folg = (endret: () => void) => {
  const m = matchMedia(BRED_SKJERM);
  m.addEventListener('change', endret);
  return () => m.removeEventListener('change', endret);
};

export const brukBredSkjerm = (): boolean => useSyncExternalStore(folg, () => matchMedia(BRED_SKJERM).matches);
