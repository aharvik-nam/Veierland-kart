import { useCallback, useEffect, useMemo, useState } from 'react';
import Kart, { type Fane } from './Kart';
import PlanleggTur from './PlanleggTur';
import FerdigeTurer from './FerdigeTurer';
import { turer } from './ferdigeTurer';
import { fergekaier } from './steder';
import { planleggTur, type Valg } from './planlegg';
import { fraLenke, tilLenke } from './lenke';

const standardValg: Valg = { start: fergekaier[0], interesser: [], minutter: 120, variant: 0 };

export default function App() {
  const [fane, setFane] = useState<Fane>('planlegg');
  const [valg, setValg] = useState<Valg>(() => fraLenke(location.search) ?? standardValg);
  const [valgtId, setValgtId] = useState<string | null>(null);

  const valgtTur = turer.find((t) => t.id === valgtId) ?? null;
  const velgTur = useCallback((id: string | null) => setValgtId(id), []);
  const planlagt = useMemo(() => (valg.interesser.length ? planleggTur(valg) : null), [valg]);

  // Adressen speiler valgene, så turen kan deles eller lagres som bokmerke
  useEffect(() => {
    history.replaceState(null, '', valg.interesser.length ? tilLenke(valg) : location.pathname);
  }, [valg]);

  return (
    <div className="app">
      <Kart fane={fane} valgtTur={valgtTur} velgTur={velgTur} planlagt={planlagt} start={valg.start} />
      <aside className="panel">
        <nav className="faner">
          <button aria-pressed={fane === 'planlegg'} onClick={() => setFane('planlegg')}>
            Planlegg tur
          </button>
          <button aria-pressed={fane === 'ferdige'} onClick={() => setFane('ferdige')}>
            Ferdige turer
          </button>
        </nav>
        {fane === 'planlegg' ? (
          <PlanleggTur valg={valg} settValg={setValg} planlagt={planlagt} />
        ) : (
          <FerdigeTurer valgtTur={valgtTur} velgTur={velgTur} />
        )}
      </aside>
    </div>
  );
}
