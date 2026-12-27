// Naturen i stripa nederst: bladet med artsgruppene, lista over det man kan se nå og senere på
// året, kortet til én art, og alle funnene i en gruppe eller på ett sted.
import type { ReactNode } from 'react';
import { Ikon } from './ikoner';
import { interesse } from './interesser';
import { Topp, type Skjerm } from './Meny';
import {
  MANEDER,
  artsgruppe,
  artsgrupper,
  forfattere,
  harKort,
  naaOgSenere,
  sammeSted,
  statusTekst,
  tidTekst,
  utvalgtArt,
  type Art,
  type Artsdata,
  type ArtsgruppeId,
  type Leksikonsitat,
  type Naturskjerm,
  type UtvalgtArt,
} from './natur';

/** Bladet «Natur»: artsgruppene, og stedene i naturen man kan gå til */
export function NaturRad({ apne, medSteder }: { apne: (s: Skjerm) => void; medSteder: boolean }) {
  return (
    <nav className="meny-rad" aria-label="Naturen på øya">
      {artsgrupper.map((g) => (
        <button key={g.id} style={{ color: g.farge }} onClick={() => apne({ vis: 'gruppe', gruppe: g.id })}>
          <Ikon id={g.ikon} storrelse={26} />
          <small>{g.navn}</small>
        </button>
      ))}
      {medSteder && (
        <button className="skilt-ut" style={{ color: interesse('natur').farge }} onClick={() => apne({ vis: 'liste', interesse: 'natur' })}>
          <Ikon id="natur" storrelse={26} />
          <small>Steder</small>
        </button>
      )}
    </nav>
  );
}

type Props = {
  skjerm: Naturskjerm;
  apne: (s: Skjerm) => void;
  tilbake: () => void;
  /** Måneden nå, 1–12 */
  mnd: number;
  /** Alle funnene; null mens de hentes */
  data: Artsdata | null;
};

export default function Natur(p: Props) {
  const { skjerm } = p;
  if (skjerm.vis === 'gruppe') return <Gruppe key={skjerm.gruppe} {...p} gruppe={skjerm.gruppe} />;
  if (skjerm.vis === 'art') return <Artskort key={skjerm.latin} {...p} latin={skjerm.latin} />;
  return <Alle key={`${skjerm.gruppe}${skjerm.her ?? ''}`} {...p} gruppe={skjerm.gruppe} her={skjerm.her} />;
}

/** Bildet av arten, eller gruppens ikon til vi har et bilde */
function Bilde({ art, stort = false }: { art: Pick<UtvalgtArt, 'gruppe' | 'bilde'>; stort?: boolean }) {
  const g = artsgruppe(art.gruppe);
  return (
    <span className={stort ? 'art-bilde stort' : 'art-bilde'} style={{ color: g.farge }}>
      {art.bilde ? <img src={`${import.meta.env.BASE_URL}arter/${art.bilde.fil}`} alt="" loading="lazy" /> : <Ikon id={g.ikon} storrelse={stort ? 56 : 26} />}
    </span>
  );
}

const stor = (s: string) => s[0].toUpperCase() + s.slice(1);

function Gruppe({ gruppe, apne, tilbake, mnd, data }: Props & { gruppe: ArtsgruppeId }) {
  const g = artsgruppe(gruppe);
  const { naa, senere } = naaOgSenere(gruppe, mnd);
  const antall = data?.arter.filter((a) => a.gruppe === gruppe).length;
  const rad = (a: UtvalgtArt) => (
    <li key={a.latin}>
      <button className="art-rad" onClick={() => apne({ vis: 'art', latin: a.latin })}>
        <Bilde art={a} />
        <span>
          <strong>{stor(a.navn)}</strong>
          <em>{a.kjennetegn}</em>
        </span>
        <small>{tidTekst(a.tid, true)}</small>
      </button>
    </li>
  );
  return (
    <div className="meny">
      <Topp tittel={`${g.navn} i ${MANEDER[mnd - 1]}`} tilbake={tilbake} />
      <div className="stedsliste arter">
        <ul>
          {naa.map(rad)}
          {!naa.length && <li className="arter-tom">Ingen i utvalget er å se nå.</li>}
        </ul>
        {senere.length > 0 && (
          <>
            <h3>Senere på året</h3>
            <ul>{senere.map(rad)}</ul>
          </>
        )}
        {gruppe === 'sopp' && <Soppvarsel />}
        <button className="meny-lenke" onClick={() => apne({ vis: 'alle', gruppe })}>
          {antall ? `Alle ${antall} som er funnet på øya` : 'Alle som er funnet på øya'}
        </button>
      </div>
    </div>
  );
}

const Soppvarsel = () => <p className="arter-merknad">Appen er ikke en soppbok. Spis aldri en sopp du ikke er helt sikker på.</p>;

function Artskort({ latin, tilbake, mnd, data }: Props & { latin: string }) {
  const utvalgt = utvalgtArt(latin);
  const funn = data?.arter.find((a) => a.latin === latin);
  const art = utvalgt ?? funn;
  if (!art) return null;
  const status = funn && statusTekst(funn);
  const bilde = utvalgt?.bilde;
  return (
    <div className="meny artskort">
      <Topp tittel={stor(art.navn ?? latin)} tilbake={tilbake}>
        <small lang="la">{latin}</small>
      </Topp>
      {utvalgt && (
        <>
          <div className="art-tekst">
            <Bilde art={utvalgt} stort />
            <p>
              <strong>{utvalgt.kjennetegn}.</strong> {utvalgt.tekst}
            </p>
          </div>
          <div className="aret" role="img" aria-label={`Lettest å se: ${tidTekst(utvalgt.tid)}`}>
            {MANEDER.map((m, i) => (
              <span key={m} className={[utvalgt.tid.includes(i + 1) && 'tid', i + 1 === mnd && 'naa'].filter(Boolean).join(' ')}>
                {m[0].toUpperCase()}
              </span>
            ))}
          </div>
        </>
      )}
      {funn?.snl && <Sitat {...funn.snl} />}
      {art.gruppe === 'sopp' && <Soppvarsel />}
      {funn && (
        <p className="meny-siste">
          {status && (
            <>
              <strong>{status}.</strong>{' '}
            </>
          )}
          Registrert {funn.antall === 1 ? 'én gang' : `${funn.antall} ganger`} på øya, sist i {funn.siste}. {stedTekst(funn)}
        </p>
      )}
      <p className="kreditt">
        {bilde && (
          <>
            <a href={bilde.kilde} target="_blank" rel="noreferrer">
              {bilde.kreditt}
            </a>
            {' · '}
          </>
        )}
        <Kreditt />
      </p>
    </div>
  );
}

const Sitat = ({ sitat, av, url }: Leksikonsitat) => (
  <figure className="sitat">
    <blockquote cite={url}>«{sitat}»</blockquote>
    <figcaption>
      {av && `${forfattere(av)} i `}
      <a href={url} target="_blank" rel="noreferrer">
        Store norske leksikon
      </a>
    </figcaption>
  </figure>
);

function stedTekst(a: Art): string {
  if (a.steder) return a.steder.length === 1 ? 'Prikken viser omtrent hvor.' : 'Prikkene viser omtrent hvor.';
  if (a.skjermet) return 'Vi viser ikke hvor, for å skjerme den.';
  return 'Stedet er ikke oppgitt nøyaktig.';
}

const Kreditt = (): ReactNode => (
  <>
    Funn fra Artsobservasjoner og museene via{' '}
    <a href="https://www.gbif.org/" target="_blank" rel="noreferrer">
      GBIF
    </a>
    ,{' '}
    <a href="https://creativecommons.org/licenses/by/4.0/deed.no" target="_blank" rel="noreferrer">
      CC BY 4.0
    </a>
  </>
);

function Alle({ gruppe, her, apne, tilbake, data }: Props & { gruppe: ArtsgruppeId; her?: [number, number] }) {
  const g = artsgruppe(gruppe);
  const arter = (data?.arter ?? [])
    .filter((a) => a.gruppe === gruppe && (!her || a.steder?.some((s) => sammeSted(s, her))))
    .sort((a, b) => Number(!a.navn) - Number(!b.navn) || (a.navn ?? a.latin).localeCompare(b.navn ?? b.latin, 'nb'));
  return (
    <div className="meny">
      <Topp tittel={her ? `${g.navn} her` : `Alle ${g.navn.toLowerCase()}`} tilbake={tilbake}>
        <small>{data && (arter.length === 1 ? '1 art' : `${arter.length} arter`)}</small>
      </Topp>
      <div className="stedsliste arter alle">
        {!data && <p className="arter-merknad">Henter funnene …</p>}
        <ul>
          {arter.map((a) => {
            const innhold = (
              <>
                <span>
                  <strong>{stor(a.navn ?? a.latin)}</strong>
                  <em>{[a.navn && a.latin, statusTekst(a)].filter(Boolean).join(' · ')}</em>
                </span>
                <small>
                  {a.antall} funn
                  <br />
                  {a.siste ? `sist ${a.siste}` : ''}
                </small>
              </>
            );
            return (
              <li key={a.latin}>
                {harKort(a) ? <button onClick={() => apne({ vis: 'art', latin: a.latin })}>{innhold}</button> : <div>{innhold}</div>}
              </li>
            );
          })}
        </ul>
        {data && !her && (
          <details className="kilder">
            <summary>Hvor funnene kommer fra</summary>
            <p>
              <Kreditt />. Navnene og rødlista er fra Artsdatabanken. Hentet {new Date(data.hentet).toLocaleDateString('nb-NO', { dateStyle: 'long' })}.
              {gruppe === 'planter' && ` Sitatene om plantene er fra Store norske leksikon, hentet ${new Date(data.snlHentet).toLocaleDateString('nb-NO', { dateStyle: 'long' })}.`}
            </p>
            <ul>
              {data.kilder.map((k) => (
                <li key={k.doi}>
                  <a href={`https://doi.org/${k.doi}`} target="_blank" rel="noreferrer">
                    {k.tittel}
                  </a>{' '}
                  ({k.funn})
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>
    </div>
  );
}
