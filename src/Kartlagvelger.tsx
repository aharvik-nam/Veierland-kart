// Kartlagene som små runde ikoner: knappen med arkene åpner en smal stolpe under seg med sol,
// vind, skog, hus og stedsnavn. Et trykk slår av og på (skogen veksler mellom trær, grønn
// skogbunn og av), og et lite skilt ved siden av sier hva som skjedde. Forklaringen på sol og
// vind står i kortet nederst, ikke her.
import { useEffect, useRef, useState } from 'react';
import { Ikon, type IkonId } from './ikoner';
import { visBareOmriss, type Kartlagvalg, type Skogvisning } from './kartlag';

const NESTE_SKOG: Record<Skogvisning, Skogvisning> = { traer: 'gronn', gronn: 'av', av: 'traer' };
const SKOGNAVN: Record<Skogvisning, string> = { traer: 'Tegnede trær', gronn: 'Grønn skogbunn', av: 'Skog av' };

type Valg = {
  id: string;
  ikon: IkonId;
  navn: string;
  pa: boolean;
  /** Virker ikke nå (hus og skog mens bare omrisset vises) */
  dempet?: boolean;
  trykk: () => { ny: Kartlagvalg; skilt: string };
};

export default function Kartlagvelger({ valg, endre }: { valg: Kartlagvalg; endre: (v: Kartlagvalg) => void }) {
  const [apen, setApen] = useState(false);
  const [skilt, setSkilt] = useState<{ id: string; tekst: string } | null>(null);
  const tidtaker = useRef<number>(undefined);
  useEffect(() => () => window.clearTimeout(tidtaker.current), []);

  const omriss = visBareOmriss(valg);
  const bryter = (id: 'sol' | 'vind' | 'hus' | 'navn', navn: string) => () => ({
    ny: { ...valg, [id]: !valg[id] },
    skilt: `${navn} ${valg[id] ? 'av' : 'på'}`,
  });
  const liste: Valg[] = [
    { id: 'sol', ikon: 'sol', navn: 'Sol og skygge', pa: valg.sol, trykk: bryter('sol', 'Sol og skygge') },
    { id: 'vind', ikon: 'vind', navn: 'Vind og le', pa: valg.vind, trykk: bryter('vind', 'Vind og le') },
    {
      id: 'skog',
      ikon: valg.skog === 'gronn' ? 'skogbunn' : 'natur',
      navn: `Skog: ${SKOGNAVN[valg.skog].toLowerCase()}`,
      pa: valg.skog !== 'av',
      dempet: omriss,
      trykk: () => ({ ny: { ...valg, skog: NESTE_SKOG[valg.skog] }, skilt: SKOGNAVN[NESTE_SKOG[valg.skog]] }),
    },
    { id: 'hus', ikon: 'hus', navn: 'Hus og brygger', pa: valg.hus, dempet: omriss, trykk: bryter('hus', 'Hus og brygger') },
    { id: 'navn', ikon: 'navn', navn: 'Stedsnavn', pa: valg.navn, trykk: bryter('navn', 'Stedsnavn') },
  ];

  const vis = (id: string, tekst: string) => {
    setSkilt({ id, tekst });
    window.clearTimeout(tidtaker.current);
    tidtaker.current = window.setTimeout(() => setSkilt(null), 1600);
  };

  return (
    <div className="kartlag">
      <button
        type="button"
        className="kartlag-knapp"
        title="Vis og skjul i kartet"
        aria-label="Vis og skjul i kartet"
        aria-expanded={apen}
        onClick={() => setApen(!apen)}
      >
        <Ikon id="lag" storrelse={22} />
      </button>
      {apen && (
        <div className="kartlag-stolpe" role="group" aria-label="Kartlag">
          {liste.map((v) => (
            <div className="kartlag-plass" key={v.id}>
              {skilt?.id === v.id && (
                <span className="kartlag-skilt" role="status">
                  {skilt.tekst}
                  {v.dempet && ' (vises ikke med sol eller vind)'}
                </span>
              )}
              <button
                type="button"
                className={`kartlag-ikon${v.dempet ? ' virker-ikke' : ''}`}
                aria-pressed={v.pa}
                title={v.navn}
                aria-label={v.navn}
                onClick={() => {
                  const { ny, skilt } = v.trykk();
                  endre(ny);
                  vis(v.id, skilt);
                }}
              >
                <Ikon id={v.ikon} storrelse={20} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
