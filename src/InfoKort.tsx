// Kortet nederst over kartet: et sted med «Gå hit», eller en fortelling. Det ligger i stripa,
// så det aldri dekker tittelen eller går ut av skjermen; teksten rulles hvis den er lang.
import BildeMedKreditt from './BildeMedKreditt';
import LesOppKnapp from './LesOppKnapp';
import { Ikon } from './ikoner';
import { interesse } from './interesser';
import { kanNas } from './rute';
import type { Sted } from './steder';
import type { Fortelling } from './fortellinger';

function Lukk({ lukk, hva }: { lukk: () => void; hva: string }) {
  return (
    <button className="lukk" onClick={lukk} title="Lukk" aria-label={`Lukk ${hva}`}>
      <Ikon id="lukk" storrelse={20} />
    </button>
  );
}

export function StedKort({ sted, gaaHit, lukk }: { sted: Sted; gaaHit: () => void; lukk: () => void }) {
  const i = interesse(sted.interesse);
  return (
    <article className="info-kort">
      <div className="info-tekst">
        <Lukk lukk={lukk} hva="kortet" />
        <div className="sted-type" style={{ color: i.farge }}>
          <Ikon id={sted.interesse} storrelse={16} /> {i.navn}
          {sted.anbefalt && (
            <>
              {' · '}
              <Ikon id="stjerne" storrelse={14} /> Anbefalt
            </>
          )}
        </div>
        <h2>{sted.navn}</h2>
        {sted.bilde && <BildeMedKreditt bilde={sted.bilde} alt={sted.navn} />}
        <p>{sted.beskrivelse}</p>
        {sted.nettside && (
          <a href={sted.nettside} target="_blank" rel="noreferrer">
            Nettside
          </a>
        )}
      </div>
      <div className="info-fot">
        {kanNas(sted) ? (
          <button className="ga-hit" onClick={gaaHit}>
            <Ikon id="gaende" storrelse={18} /> Gå hit
          </button>
        ) : (
          <p className="kan-ikke">Kan ikke nås til fots.</p>
        )}
      </div>
    </article>
  );
}

type FortellingProps = {
  fortelling: Fortelling;
  lukk: () => void;
  /** «Funn 3 av 12» på tur */
  funn?: string;
  /** Om den leses opp av seg selv akkurat nå */
  leserOpp?: boolean;
};

export function FortellingKort({ fortelling, lukk, funn, leserOpp }: FortellingProps) {
  return (
    <article className="info-kort" key={fortelling.navn}>
      <div className="info-tekst">
        <Lukk lukk={lukk} hva="fortellingen" />
        <div className="sted-type">
          <Ikon id="fortelling" storrelse={16} /> Fortelling
        </div>
        <h2>{fortelling.navn}</h2>
        {fortelling.bilde && <BildeMedKreditt bilde={fortelling.bilde} alt={fortelling.navn} />}
        <p>{fortelling.tekst}</p>
      </div>
      <div className="info-fot">
        <LesOppKnapp fortelling={fortelling} leserNa={leserOpp} />
        {funn && <span className="funn">{funn}</span>}
      </div>
    </article>
  );
}
