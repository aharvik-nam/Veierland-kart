// Kortet nederst over kartet: et sted med «Gå hit», eller en fortelling. Det ligger i stripa og
// kommer lite opp, med bare navnet og knappen, så kartet er synlig. Teksten får man ved å dra
// kortet opp (eller trykke på det); dras det ned, blir det lite igjen, og så lukkes det.
// Kortene viser ikke bilder foreløpig. I panelet på iPad og PC er det plass til hele teksten med en gang.
import { Fragment, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import LesOppKnapp from './LesOppKnapp';
import { Ikon } from './ikoner';
import { brukBredSkjerm } from './bredSkjerm';
import { interesse } from './interesser';
import { kanNas } from './rute';
import { KAINAVN, hjem, omTekst, type Fastland, type Naa } from './ferge/ferge';
import type { Kilde, Sted } from './steder';
import type { Fortelling } from './fortellinger';

/** Hvor høyt kortet kan dras opp: litt over halve skjermen */
const maksHoyde = () => Math.min(window.innerHeight * 0.55, 480);
/** Så langt ned man drar et lite kort før det lukkes */
const LUKK_ETTER = 60;

type ArkProps = {
  /** Det som alltid vises: typelinje og navn */
  hode: ReactNode;
  /** Det som vises når kortet er dratt opp: bilde og tekst */
  mer: ReactNode;
  /** Knappene nederst, som alltid vises */
  fot: ReactNode;
  lukk: () => void;
  hva: string;
};

function Ark({ hode, mer, fot, lukk, hva }: ArkProps) {
  const iPanelet = brukBredSkjerm();
  const [apen, setApen] = useState(false);
  /** Høyden på teksten mens man drar, ellers null */
  const [dra, setDra] = useState<number | null>(null);
  const merRef = useRef<HTMLDivElement>(null);
  const start = useRef<{ y: number; h: number; t: number; flyttet: boolean; dy: number } | null>(null);
  const grense = () => Math.min(merRef.current?.scrollHeight ?? 0, maksHoyde());

  const ned = (e: PointerEvent<HTMLDivElement>) => {
    if ((e.target as Element).closest('button, a')) return;
    start.current = { y: e.clientY, h: apen ? (merRef.current?.clientHeight ?? 0) : 0, t: e.timeStamp, flyttet: false, dy: 0 };
    // Hold på fingeren, også når den går utenfor kortet
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const flytt = (e: PointerEvent<HTMLDivElement>) => {
    const s = start.current;
    if (!s) return;
    s.dy = e.clientY - s.y;
    if (Math.abs(s.dy) > 6) s.flyttet = true;
    if (s.flyttet) setDra(Math.min(grense(), Math.max(0, s.h - s.dy)));
  };
  const opp = (e: PointerEvent<HTMLDivElement>) => {
    const s = start.current;
    start.current = null;
    if (!s) return;
    setDra(null);
    if (!s.flyttet) return setApen(!apen); // et trykk veksler
    const fart = s.dy / Math.max(1, e.timeStamp - s.t); // px per ms, positiv nedover
    if (!apen && s.dy > LUKK_ETTER) return lukk();
    const hoyde = s.h - s.dy;
    setApen(fart < -0.3 || (fart <= 0.3 && hoyde > grense() * 0.35));
  };

  const lukkeknapp = (
    <button className="lukk" onClick={lukk} title="Lukk" aria-label={`Lukk ${hva}`}>
      <Ikon id="lukk" storrelse={20} />
    </button>
  );
  if (iPanelet)
    return (
      <article className="info-kort">
        <div className="ark-hode">
          {lukkeknapp}
          {hode}
        </div>
        <div className="ark-mer apen">{mer}</div>
        <div className="info-fot">{fot}</div>
      </article>
    );

  return (
    <article className="info-kort">
      <div
        className="ark-hode"
        role="button"
        tabIndex={0}
        aria-expanded={apen}
        aria-label={apen ? 'Vis mindre' : 'Vis mer'}
        onPointerDown={ned}
        onPointerMove={flytt}
        onPointerUp={opp}
        onPointerCancel={() => {
          start.current = null;
          setDra(null);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setApen(!apen);
          }
        }}
      >
        {lukkeknapp}
        {hode}
      </div>
      <div
        ref={merRef}
        className={`ark-mer${apen ? ' apen' : ''}${dra !== null ? ' drar' : ''}`}
        style={dra !== null ? { maxHeight: dra } : undefined}
        aria-hidden={!apen && dra === null}
      >
        {mer}
      </div>
      <div className="info-fot">{fot}</div>
    </article>
  );
}

/** «Kilde: Veierland forteller, s. 205–211», med lenke når kilden ligger på nettet */
const Kildelinje = ({ kilder }: { kilder: Kilde[] }) => (
  <p className="kreditt">
    {kilder.length > 1 ? 'Kilder: ' : 'Kilde: '}
    {kilder.map((k, i) => (
      <Fragment key={k.navn}>
        {i > 0 && ' · '}
        {k.url ? (
          <a href={k.url} target="_blank" rel="noreferrer">
            {k.navn}
          </a>
        ) : (
          k.navn
        )}
      </Fragment>
    ))}
  </p>
);

export function StedKort({ sted, gaaHit, lukk }: { sted: Sted; gaaHit: () => void; lukk: () => void }) {
  const i = interesse(sted.interesse);
  return (
    <Ark
      key={sted.id}
      lukk={lukk}
      hva="kortet"
      hode={
        <>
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
        </>
      }
      mer={
        <>
          <p>{sted.beskrivelse}</p>
          {sted.kilder && <Kildelinje kilder={sted.kilder} />}
          {sted.nettside && (
            <a href={sted.nettside} target="_blank" rel="noreferrer">
              Nettside
            </a>
          )}
        </>
      }
      fot={
        kanNas(sted) ? (
          <button className="ga-hit" onClick={gaaHit}>
            <Ikon id="gaende" storrelse={18} /> Gå hit
          </button>
        ) : (
          <p className="kan-ikke">{sted.ikkeHit ?? (sted.utenSti ? 'Det går ingen sti hit.' : 'Kan ikke nås til fots.')}</p>
        )
      }
    />
  );
}

type KaiProps = { kai: Sted; merknad?: string; naa: Naa; fastland: Fastland; gaaHit: () => void; lukk: () => void };

/** Fergekaien, med de neste fergene derfra */
export function KaiKort({ kai, merknad, naa, fastland, gaaHit, lukk }: KaiProps) {
  const [neste, ...resten] = hjem(fastland, naa, 4, kai.id);
  return (
    <Ark
      key={kai.id}
      lukk={lukk}
      hva="kortet"
      hode={
        <>
          <div className="sted-type" style={{ color: interesse('ferge').farge }}>
            <Ikon id="ferge" storrelse={16} /> Fergekai
          </div>
          <h2>{kai.navn}</h2>
          {neste && (
            <p className="kai-neste">
              Neste ferge til {KAINAVN[fastland]}: <strong>{neste.tid}</strong>, {omTekst(neste)}
              {neste.bestilles && ' (må bestilles)'}
            </p>
          )}
          {merknad && <p className="turlinje-merknad">{merknad}</p>}
        </>
      }
      mer={
        <>
          {resten.length > 0 && (
            <p>
              Deretter {resten.map((a) => (a.dag ? `${a.dag} ${a.tid}` : a.tid) + (a.bestilles ? ' (må bestilles)' : '')).join(', ')}.
            </p>
          )}
          <p>{kai.beskrivelse}</p>
        </>
      }
      fot={
        <button className="ga-hit" onClick={gaaHit}>
          <Ikon id="gaende" storrelse={18} /> Gå hit
        </button>
      }
    />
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
    <Ark
      key={fortelling.navn}
      lukk={lukk}
      hva="fortellingen"
      hode={
        <>
          <div className="sted-type">
            <Ikon id="fortelling" storrelse={16} /> Fortelling
          </div>
          <h2>{fortelling.navn}</h2>
        </>
      }
      mer={
        <>
          <p>{fortelling.tekst}</p>
          {fortelling.kilder && <Kildelinje kilder={fortelling.kilder} />}
        </>
      }
      fot={
        <>
          <LesOppKnapp fortelling={fortelling} leserNa={leserOpp} />
          {funn && <span className="funn">{funn}</span>}
        </>
      }
    />
  );
}
