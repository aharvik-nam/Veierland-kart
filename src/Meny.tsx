// Forsiden i stripa nederst, under kartet. Første gang spør den om man skal til øya eller er der.
// Etterpå er den bladet «Turer»: en smal rad med det man kan gjøre, og ferga. I panelet på iPad og
// PC er det plass til både valgene og fergetidene på bladet.
import { useState } from 'react';
import type { BladId } from './Blader';
import { Ikon, type IkonId } from './ikoner';
import { interesse, type InteresseId } from './interesser';
import { erPaVeierland, kanNas, ruteTil } from './rute';
import { steder, type Startpunkt, type Sted } from './steder';
import {
  FERGEAPP,
  FERGETELEFON,
  KAINAVN,
  apneKaier,
  gaarTilEngo,
  hjem,
  kaisted,
  omTekst,
  sisteHjem,
  tilOya,
  type Avgang,
  type Fastland,
  type Naa,
} from './ferge/ferge';
import { tilMin } from './ferge/ruter';
import { km, varighet } from './format';
import type { LatLng } from './veinett';
import type { Naturskjerm } from './natur';

/** Det man kan velge på «Hva har du lyst til?» */
export type MenyInteresse = Extract<InteresseId, 'bading' | 'mat' | 'natur' | 'historie'>;
export type Skjerm =
  | { vis: 'velkommen' | 'ferge' | 'hjem' | 'hva' }
  /** Bladene; «blad» velger hvilket som vises */
  | { vis: 'rad'; blad?: BladId }
  | { vis: 'liste'; interesse: MenyInteresse }
  | Naturskjerm;

const INTERESSER: { id: MenyInteresse; navn: string; kort: string; under: string }[] = [
  { id: 'bading', navn: 'Bade', kort: 'Bade', under: 'Strender og svaberg' },
  { id: 'mat', navn: 'Spise', kort: 'Spise', under: 'Kafeene på øya' },
  { id: 'natur', navn: 'Se natur', kort: 'Natur', under: 'Fugler, blomster og utsikt' },
  { id: 'historie', navn: 'Finne gamle spor', kort: 'Historie', under: 'Kirke og gravhauger' },
];

export type MenyProps = {
  skjerm: Skjerm;
  /** Åpne en skjerm; tilbake går dit man kom fra */
  apne: (s: Skjerm) => void;
  tilbake: () => void;
  naa: Naa;
  fastland: Fastland;
  settFastland: (f: Fastland) => void;
  /** Posisjonen din, når den er kjent */
  pos: LatLng | null;
  paOya: boolean;
  velgPlass: (paOya: boolean) => void;
  /** Vis kortet til et sted eller en fergekai */
  velg: (s: Sted) => void;
  gaaHit: (s: Sted) => void;
};

export default function Meny(p: MenyProps) {
  const { skjerm } = p;
  if (skjerm.vis === 'velkommen') return <Velkommen {...p} />;
  if (skjerm.vis === 'ferge' || skjerm.vis === 'hjem') return <Ferge {...p} hjemover={skjerm.vis === 'hjem'} />;
  if (skjerm.vis === 'hva') return <Hva {...p} />;
  if (skjerm.vis === 'liste') return <Liste key={skjerm.interesse} {...p} valgt={skjerm.interesse} />;
  return <Rad {...p} />;
}

/** Der du står, som startpunkt, når du er på øya */
const herFra = (pos: LatLng | null): Startpunkt | null =>
  pos && erPaVeierland(pos[0], pos[1]) ? { id: 'her', navn: 'Der du står', lat: pos[0], lng: pos[1] } : null;

/** Minutter å gå til kaien avgangen går fra, når vi vet hvor du er */
function gangtid(a: Avgang, her: Startpunkt | null): number | null {
  const kai = kaisted(a.fra);
  return her && kai ? ruteTil(her, kai).minutter : null;
}
const rekker = (a: Avgang, her: Startpunkt | null) => (gangtid(a, her) ?? 0) <= a.om;

export function Topp({ tittel, tilbake, children }: { tittel: string; tilbake?: () => void; children?: React.ReactNode }) {
  return (
    <div className="meny-topp">
      {tilbake && (
        <button className="meny-tilbake" onClick={tilbake} aria-label="Tilbake">
          <Ikon id="tilbake" storrelse={20} />
        </button>
      )}
      <h2>{tittel}</h2>
      {children}
    </div>
  );
}

function Velkommen({ apne, velgPlass, naa, fastland }: MenyProps) {
  const neste = tilOya(fastland, naa, 1)[0];
  return (
    <div className="meny velkomst">
      <h2>Velkommen til Veierland</h2>
      <button
        className="meny-valg rod"
        onClick={() => {
          velgPlass(false);
          apne({ vis: 'ferge' });
        }}
      >
        <Ikon id="ferge" storrelse={30} />
        <span>
          <strong>Jeg skal til øya</strong>
          <small>{neste ? `Neste ferge fra ${KAINAVN[fastland]}: ${[neste.dag, neste.tid].filter(Boolean).join(' ')}` : 'Se når ferga går'}</small>
        </span>
      </button>
      <button
        className="meny-valg"
        onClick={() => {
          velgPlass(true);
          apne({ vis: 'hva' });
        }}
      >
        <Ikon id="gaende" storrelse={30} />
        <span>
          <strong>Jeg er på øya</strong>
          <small>Finn noe å gjøre i nærheten</small>
        </span>
      </button>
      <button className="meny-lenke" onClick={() => apne({ vis: 'rad' })}>
        Bare vis kartet
      </button>
    </div>
  );
}

/** «bytt» er satt på bladet i panelet: der snur fergetidene på stedet, og det er ikke noe å gå tilbake til */
function Ferge({ hjemover, bytt, apne, tilbake, naa, fastland, settFastland, pos, velg, gaaHit }: MenyProps & { hjemover: boolean; bytt?: () => void }) {
  const engo = gaarTilEngo(naa);
  const land = engo ? fastland : 'tenvik';
  const her = herFra(pos);
  const liste = hjemover ? hjem(land, naa, apneKaier().length > 1 ? 4 : 3) : tilOya(land, naa, 3);
  // Siste ferge hjem den dagen man kommer over
  const forst = liste[0];
  const siste = sisteHjem(land, naa, hjemover ? naa.dato : forst?.dato);
  const dag = (!hjemover && forst?.dag) || 'i dag';
  /** Den første ferga over kommer fram etter at den siste har gått hjem */
  const ingenRetur = !hjemover && forst && (!siste || tilMin(siste.tid) <= tilMin(forst.til[0].tid));
  // Den neste du rekker framheves; knappen går til den nærmeste kaien av dem du rekker noe fra
  const neste = liste.find((a) => !hjemover || rekker(a, her)) ?? forst;
  const gaaTil = hjemover ? liste.filter((a) => rekker(a, her)).sort((a, b) => (gangtid(a, her) ?? 0) - (gangtid(b, her) ?? 0))[0] ?? forst : null;

  return (
    <div className="meny">
      <Topp tittel={hjemover ? 'Ferge hjem' : 'Ferge til øya'} tilbake={bytt ? undefined : tilbake}>
        <button className="meny-bytt" onClick={bytt ?? (() => apne({ vis: hjemover ? 'ferge' : 'hjem' }))}>
          {hjemover ? 'Til øya' : 'Hjem igjen'}
        </button>
      </Topp>
      {engo && (
        <div className="meny-bryter" role="group" aria-label="Kai på fastlandet">
          {(['tenvik', 'engo'] as const).map((k) => (
            <button key={k} aria-pressed={land === k} onClick={() => settFastland(k)}>
              {hjemover ? 'Til' : 'Fra'} {KAINAVN[k]}
            </button>
          ))}
        </div>
      )}
      <ol className="avganger">
        {liste.map((a) => {
          const min = hjemover ? gangtid(a, her) : null;
          const innhold = (
            <>
              <strong>{a.tid}</strong>
              <span>
                {hjemover ? (
                  <span className="anlop">{KAINAVN[a.fra]}</span>
                ) : (
                  a.til.map((t) => (
                    <span className="anlop" key={t.kai}>
                      {KAINAVN[t.kai]} {t.tid}
                    </span>
                  ))
                )}
                {a.bestilles && <em>Må bestilles</em>}
              </span>
              <small>
                {(a === neste || a.dag || hjemover) && omTekst(a)}
                {min !== null && !a.dag && <span className="gange">{rekker(a, her) ? `${varighet(min)} å gå` : 'rekker du ikke'}</span>}
              </small>
            </>
          );
          const klasse = [a === neste && 'forst', hjemover && !rekker(a, her) && 'for-sent'].filter(Boolean).join(' ');
          return (
            <li key={a.id} className={klasse}>
              {hjemover ? <button onClick={() => velg(kaisted(a.fra)!)}>{innhold}</button> : <div>{innhold}</div>}
            </li>
          );
        })}
        {!liste.length && <li>Fant ingen avganger den neste uka.</li>}
      </ol>
      <p className="meny-siste">
        {ingenRetur ? (
          `Ingen ferge hjem igjen ${dag} uten bestilling.`
        ) : siste ? (
          <>
            Siste ferge {hjemover ? '' : 'hjem '}
            {dag}: <strong>{siste.tid}</strong> fra {KAINAVN[siste.fra]}.
          </>
        ) : (
          hjemover && 'Siste ferge i dag har gått.'
        )}{' '}
        {liste.some((a) => a.bestilles) && (
          <>
            Bestill på <a href={`tel:+47${FERGETELEFON.replace(/ /g, '')}`}>{FERGETELEFON}</a>.{' '}
          </>
        )}
        <a href={FERGEAPP} target="_blank" rel="noreferrer">
          Alle avganger
        </a>
      </p>
      {hjemover
        ? gaaTil && (
            <button className="ga-hit" onClick={() => gaaHit(kaisted(gaaTil.fra)!)}>
              <Ikon id="gaende" storrelse={18} /> Gå til {KAINAVN[gaaTil.fra]}
            </button>
          )
        : !bytt && (
            <button className="ga-hit" onClick={() => apne({ vis: 'hva' })}>
              Hva kan jeg gjøre der?
            </button>
          )}
    </div>
  );
}

/** Bladet «Turer» i panelet: det man kan gjøre, og de neste fergene under */
export function Panelforside(p: MenyProps) {
  const [snudd, setSnudd] = useState(false);
  return (
    <>
      <nav className="meny" aria-labelledby="hva-tittel">
        <h2 id="hva-tittel">Hva har du lyst til?</h2>
        <ul className="stedsliste">
          {INTERESSER.map((t) => (
            <li key={t.id}>
              <button className="rad-med-ikon" onClick={() => p.apne(velgInteresse(t.id))}>
                <span style={{ color: interesse(t.id).farge }}>
                  <Ikon id={t.id as IkonId} storrelse={28} />
                </span>
                <span>
                  <strong>{t.navn}</strong>
                  <em>{t.under}</em>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </nav>
      <Ferge {...p} hjemover={p.paOya !== snudd} bytt={() => setSnudd(!snudd)} />
    </>
  );
}

/** Naturen har sitt eget blad; de andre har en liste over stedene */
const velgInteresse = (id: MenyInteresse): Skjerm => (id === 'natur' ? { vis: 'rad', blad: 'natur' } : { vis: 'liste', interesse: id });

function Hva({ apne, tilbake }: MenyProps) {
  return (
    <div className="meny">
      <Topp tittel="Hva har du lyst til?" tilbake={tilbake} />
      <div className="meny-rutenett">
        {INTERESSER.map((t) => (
          <button key={t.id} className="meny-interesse" style={{ color: interesse(t.id).farge }} onClick={() => apne(velgInteresse(t.id))}>
            <Ikon id={t.id as IkonId} storrelse={30} />
            <strong>{t.navn}</strong>
            <small>{t.under}</small>
          </button>
        ))}
      </div>
      <button className="meny-lenke" onClick={() => apne({ vis: 'rad' })}>
        Vis alt på kartet
      </button>
    </div>
  );
}

function Liste({ valgt, tilbake, pos, velg }: MenyProps & { valgt: MenyInteresse }) {
  const her = herFra(pos);
  // Fra der du står, ellers fra den nærmeste kaien ferga går til
  const rader = steder
    .filter((s) => s.interesse === valgt && kanNas(s))
    .map((sted) => ({ sted, rute: (her ? [her] : apneKaier()).map((fra) => ruteTil(fra, sted)).sort((a, b) => a.meter - b.meter)[0] }))
    .sort((a, b) => a.rute.meter - b.rute.meter);
  return (
    <div className="meny">
      <Topp tittel={valgt === 'natur' ? 'Steder i naturen' : INTERESSER.find((i) => i.id === valgt)!.navn} tilbake={tilbake}>
        <small>{her ? 'fra der du står' : 'fra fergekaien'}</small>
      </Topp>
      <ul className="stedsliste">
        {rader.map(({ sted, rute }) => (
          <li key={sted.id}>
            <button onClick={() => velg(sted)}>
              <strong>
                {sted.navn}
                {sted.anbefalt && <Ikon id="stjerne" storrelse={15} />}
              </strong>
              <small>
                {varighet(rute.minutter)}
                <br />
                {km(rute.meter)}
              </small>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Rad({ apne, naa, fastland, pos, paOya }: MenyProps) {
  const land = gaarTilEngo(naa) ? fastland : 'tenvik';
  const neste = paOya ? hjem(land, naa, 6).find((a) => rekker(a, herFra(pos))) : tilOya(land, naa, 1)[0];
  return (
    <nav className="meny-rad" aria-label="Hva vil du gjøre?">
      {INTERESSER.filter((t) => t.id !== 'natur').map((t) => (
        <button key={t.id} style={{ color: interesse(t.id).farge }} onClick={() => apne({ vis: 'liste', interesse: t.id })}>
          <Ikon id={t.id as IkonId} storrelse={24} />
          <small>{t.kort}</small>
        </button>
      ))}
      <button className="ferge" onClick={() => apne({ vis: paOya ? 'hjem' : 'ferge' })} aria-label={paOya ? 'Ferge hjem' : 'Ferge til øya'}>
        <Ikon id="ferge" storrelse={24} />
        <small>{neste && !neste.dag ? `${paOya ? 'Hjem' : 'Ferge'} ${neste.tid}` : 'Ferge'}</small>
      </button>
    </nav>
  );
}
