// Linja nederst i panelet: turen i korte trekk, og knappene for å spille den av eller gå den.
// Den synes alltid, også når arket er dratt helt ned.
import type { PlanlagtTur } from './planlegg';
import { km, varighet } from './format';
import { Ikon } from './ikoner';

type Props = { planlagt: PlanlagtTur; spillAv: () => void; startTuren: () => void; paTur: boolean };

export default function TurLinje({ planlagt, spillAv, startTuren, paTur }: Props) {
  return (
    <div className="turlinje">
      <div className="turlinje-tekst">
        <strong>{varighet(planlagt.minutter)}</strong>
        <span>
          {km(planlagt.meter)} · {planlagt.stopp.length} stopp
        </span>
      </div>
      <button className="spill" onClick={spillAv} title="Spill av turen" aria-label="Spill av turen">
        <Ikon id="spill" storrelse={20} />
      </button>
      <button className="start" onClick={startTuren} disabled={paTur}>
        {paTur ? (
          'På tur …'
        ) : (
          <>
            <Ikon id="gaende" storrelse={20} />
            Start turen
          </>
        )}
      </button>
    </div>
  );
}
