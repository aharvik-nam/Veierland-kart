import { useEffect, useState } from 'react';
import { Ikon } from './ikoner';
import { kanLeseOpp, lesOpp, opplesningstekst, stoppOpplesning } from './opplesning';
import type { Fortelling } from './fortellinger';

/** «Les opp» / «Stopp» for én fortelling. Vises ikke der nettleseren ikke kan lese opp. */
export default function LesOppKnapp({ fortelling, leserNa }: { fortelling: Fortelling; leserNa?: boolean }) {
  const [leser, setLeser] = useState(false);
  // Fortellinger som leses opp av seg selv på tur, vises også som «Stopp»
  useEffect(() => setLeser(!!leserNa), [leserNa, fortelling]);
  if (!kanLeseOpp()) return null;
  return (
    <button
      type="button"
      className="les-opp"
      aria-pressed={leser}
      onClick={() => {
        if (leser) {
          stoppOpplesning();
          setLeser(false);
        } else {
          setLeser(true);
          lesOpp(opplesningstekst(fortelling), () => setLeser(false));
        }
      }}
    >
      <Ikon id={leser ? 'lydAv' : 'lyd'} storrelse={16} /> {leser ? 'Stopp' : 'Les opp'}
    </button>
  );
}
