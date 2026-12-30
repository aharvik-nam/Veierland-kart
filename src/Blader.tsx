// Bladene i stripa nederst: Turer, Natur, Kart og Vær. Man sveiper mellom dem eller trykker på
// navnet. Mens man har en rute, er de lagt sammen til bare navnene, så kartet får plassen;
// et trykk åpner bladet, og et trykk til legger det sammen. I panelet på iPad og PC står de fast,
// og et kort eller en liste åpnes under navnene.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';

export type BladId = 'turer' | 'natur' | 'kart' | 'vaer';
export type Blad = { id: BladId; navn: string; innhold: ReactNode };
type Props = {
  valgt: BladId;
  velg: (id: BladId) => void;
  blader: Blad[];
  /** Satt når bladene kan legges sammen til bare navnene */
  sammen?: { apen: boolean; settApen: (apen: boolean) => void };
  /** Satt i panelet: «over» er kortet eller lista som er åpen, og dekker bladet så lenge */
  fast?: { over: ReactNode };
};

export default function Blader({ valgt, velg, blader, sammen, fast }: Props) {
  const apen = sammen?.apen ?? true;
  const spor = useRef<HTMLDivElement>(null);
  const nr = Math.max(0, blader.findIndex((b) => b.id === valgt));
  /** Bladet vi ruller til etter et trykk; bladene man passerer på veien, teller ikke */
  const paVei = useRef<number | null>(null);
  const forste = useRef(true);
  const [hoyde, setHoyde] = useState<number>();

  // Rull til det valgte bladet, om det ikke var et sveip som valgte det
  useLayoutEffect(() => {
    const el = spor.current;
    if (!el) {
      forste.current = true;
      return;
    }
    const rolig = forste.current || matchMedia('(prefers-reduced-motion: reduce)').matches;
    forste.current = false;
    if (Math.round(el.scrollLeft / el.clientWidth) === nr) return;
    paVei.current = nr;
    el.scrollTo({ left: nr * el.clientWidth, behavior: rolig ? 'instant' : 'smooth' });
  }, [nr, apen]);

  // Stripa er så høy som bladet man ser på
  useLayoutEffect(() => {
    const blad = spor.current?.children[nr] as HTMLElement | undefined;
    if (blad && blad.offsetHeight !== hoyde) setHoyde(blad.offsetHeight);
  });

  // Snur man telefonen, blir bladene bredere; da står det valgte fortsatt i vinduet
  useEffect(() => {
    const paPlass = () => spor.current?.scrollTo({ left: nr * spor.current.clientWidth, behavior: 'instant' });
    window.addEventListener('resize', paPlass);
    return () => window.removeEventListener('resize', paPlass);
  }, [nr]);

  const trykk = (id: BladId) => {
    sammen?.settApen(!(apen && id === valgt));
    velg(id);
  };

  return (
    <div className="blader">
      <div className="blad-navn" role="tablist" aria-label="Blader">
        {blader.map((b, i) => (
          <button
            key={b.id}
            role="tab"
            id={`blad-${b.id}`}
            aria-selected={apen && i === nr}
            aria-controls={`blad-${b.id}-innhold`}
            tabIndex={i === nr ? 0 : -1}
            onClick={() => trykk(b.id)}
            onKeyDown={(e) => {
              const steg = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
              const neste = blader[i + steg];
              if (!steg || !neste) return;
              velg(neste.id);
              document.getElementById(`blad-${neste.id}`)?.focus();
            }}
          >
            {b.navn}
          </button>
        ))}
      </div>
      {fast ? (
        <>
          {/* Bladene blir liggende under kortet, så lista står der man var når det lukkes */}
          {blader.map((b, i) => (
            <section key={b.id} className="blad-flate" role="tabpanel" id={`blad-${b.id}-innhold`} aria-labelledby={`blad-${b.id}`} hidden={!!fast.over || i !== nr}>
              {b.innhold}
            </section>
          ))}
          {fast.over && <section className="blad-flate">{fast.over}</section>}
        </>
      ) : apen && (
        <div
          className="blad-spor"
          ref={spor}
          style={{ height: hoyde }}
          onPointerDown={() => (paVei.current = null)}
          onScroll={(e) => {
            const el = e.currentTarget;
            const naa = Math.round(el.scrollLeft / el.clientWidth);
            if (paVei.current !== null) {
              if (naa === paVei.current) paVei.current = null;
              return;
            }
            if (naa !== nr && blader[naa]) velg(blader[naa].id);
          }}
        >
          {blader.map((b, i) => (
            <section key={b.id} role="tabpanel" id={`blad-${b.id}-innhold`} aria-labelledby={`blad-${b.id}`} inert={i !== nr}>
              {b.innhold}
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
