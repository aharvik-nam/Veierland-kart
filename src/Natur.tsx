// Naturen i stripa nederst: bladet med artsgruppene, lista over det man kan se nå og senere på
// året, kortet til én art, og alle funnene i en gruppe eller på ett sted.
import { Fragment, type ReactNode } from 'react';
import { Ikon } from './ikoner';
import { interesse } from './interesser';
import { Topp, type Skjerm } from './Meny';
import {
  MANEDER,
  artsbilde,
  artsgruppe,
  artsgrupper,
  bildefil,
  forITiden,
  harKort,
  lisensUrl,
  naaOgSenere,
  observasjonsTekst,
  sammeSted,
  statusTekst,
  tidTekst,
  utenFunn,
  utgivere,
  utvalgtArt,
  type Art,
  type Artsbilde,
  type Artsdata,
  type ArtsgruppeId,
  type Bruk,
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
  return <Alle key={`${skjerm.gruppe}${skjerm.her ?? ''}${skjerm.bareFor ?? ''}`} {...p} {...skjerm} />;
}

/** Rundt bilde av arten, eller gruppens ikon når vi ikke har et bilde */
function Bilde({ art, stort = false }: { art: Pick<Art, 'latin' | 'gruppe'>; stort?: boolean }) {
  const g = artsgruppe(art.gruppe);
  return (
    <span className={stort ? 'art-bilde stort' : 'art-bilde'} style={{ color: g.farge }}>
      {artsbilde(art.latin) ? <img src={`${import.meta.env.BASE_URL}arter/smaa/${bildefil(art.latin)}`} alt="" loading="lazy" /> : <Ikon id={g.ikon} storrelse={stort ? 56 : 26} />}
    </span>
  );
}

/** Fotoet på kortet, stort nok til å kjenne igjen arten på, med det lisensen krever under */
const Foto = ({ bilde, latin, navn }: { bilde: Artsbilde; latin: string; navn: string }) => (
  <figure className="art-foto">
    <img src={`${import.meta.env.BASE_URL}arter/${bildefil(latin)}`} alt={`Foto av ${navn}`} width={720} height={480} />
    <figcaption>
      Foto: {bilde.foto},{' '}
      <a href={bilde.kilde} target="_blank" rel="noreferrer">
        {bilde.via}
      </a>
      ,{' '}
      <a href={lisensUrl[bilde.lisens]} target="_blank" rel="noreferrer">
        {bilde.lisens}
      </a>
      . Beskåret.
    </figcaption>
  </figure>
);

/** Lenka til artene med tekst om før i tiden */
const FORTID: Record<ArtsgruppeId, string> = {
  fugler: 'Fuglene før i tiden',
  planter: 'Hva plantene ble brukt til før i tiden',
  sopp: 'Hva soppen ble brukt til før i tiden',
  dyr: 'Dyrene før i tiden',
};

const stor = (s: string) => s[0].toUpperCase() + s.slice(1);

function Gruppe({ gruppe, apne, tilbake, mnd, data }: Props & { gruppe: ArtsgruppeId }) {
  const g = artsgruppe(gruppe);
  const { naa, senere } = naaOgSenere(gruppe, mnd);
  const funnet = data?.arter.filter((a) => a.gruppe === gruppe);
  const antall = funnet?.length;
  const medFortid = funnet?.filter((a) => forITiden(a.latin)).length ?? 0;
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
        {medFortid > 0 && (
          <button className="meny-lenke" onClick={() => apne({ vis: 'alle', gruppe, bareFor: true })}>
            {FORTID[gruppe]}
          </button>
        )}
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
  const funn = (data?.arter ?? []).concat(utenFunn).find((a) => a.latin === latin);
  const art = utvalgt ?? funn;
  if (!art) return null;
  const status = funn && statusTekst(funn);
  const bilde = artsbilde(latin);
  const bruk = forITiden(latin);
  return (
    <div className="meny artskort">
      <Topp tittel={stor(art.navn ?? latin)} tilbake={tilbake}>
        <small lang="la">{latin}</small>
      </Topp>
      {bilde && <Foto bilde={bilde} latin={latin} navn={art.navn ?? latin} />}
      {utvalgt && (
        <>
          <div className="art-tekst">
            {!bilde && <Bilde art={utvalgt} stort />}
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
      {bruk && (
        <section className="for-i-tiden">
          <h3>{bruk.tittel ?? 'Før i tiden'}</h3>
          {bruk.tekst.split('\n').map((avsnitt, i, alle) => (
            <p key={i}>
              {avsnitt}
              {bruk.forbehold && !bruk.obs && i === alle.length - 1 && <em> Dette er historie, ikke råd.</em>}
            </p>
          ))}
          {bruk.bruktTil && (
            <p>
              <strong>Brukt til:</strong> {bruk.bruktTil}.
            </p>
          )}
          {bruk.obs && (
            <p>
              <strong className="obs">Obs:</strong> {bruk.obs}
            </p>
          )}
        </section>
      )}
      {art.gruppe === 'sopp' && <Soppvarsel />}
      {funn && (
        <p className="meny-siste">
          {status && (
            <>
              <strong>{status}.</strong>{' '}
            </>
          )}
          {funn.antall > 0 ? `${observasjonsTekst(funn)} ${stedTekst(funn)}` : 'Ingen observasjoner er meldt inn fra øya.'}
        </p>
      )}
      <p className="kreditt">
        {bruk && bruk.kilder.length > 0 && <Kilder kilder={bruk.kilder} />}
        <Kreditt />
      </p>
    </div>
  );
}

/** «Historien bygger på Nøtterøy Historielag (Skutene fra Veierland) og Store norske leksikon (eik) · » */
const Kilder = ({ kilder }: Pick<Bruk, 'kilder'>) => (
  <>
    Historien bygger på{' '}
    {utgivere(kilder).map(([utgiver, artikler], i, alle) => (
      <Fragment key={utgiver}>
        {i > 0 && (i < alle.length - 1 ? ', ' : ' og ')}
        {utgiver} (
        {artikler.map((a, n) => (
          <Fragment key={a.url}>
            {n > 0 && ', '}
            <a href={a.url} target="_blank" rel="noreferrer">
              {a.navn}
            </a>
          </Fragment>
        ))}
        )
      </Fragment>
    ))}
    {' · '}
  </>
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

function Alle({ gruppe, her, bareFor, apne, tilbake, data }: Props & Extract<Naturskjerm, { vis: 'alle' }>) {
  const g = artsgruppe(gruppe);
  const arter = (data?.arter ?? [])
    .concat(data && bareFor ? utenFunn : [])
    .filter((a) => a.gruppe === gruppe && (!bareFor || forITiden(a.latin)) && (!her || a.steder?.some((s) => sammeSted(s, her))))
    .sort((a, b) => Number(!a.navn) - Number(!b.navn) || (a.navn ?? a.latin).localeCompare(b.navn ?? b.latin, 'nb'));
  return (
    <div className="meny">
      <Topp tittel={her ? `${g.navn} her` : bareFor ? `${g.navn} før i tiden` : `Alle ${g.navn.toLowerCase()}`} tilbake={tilbake}>
        <small>{data && (arter.length === 1 ? '1 art' : `${arter.length} arter`)}</small>
      </Topp>
      <div className="stedsliste arter alle">
        {!data && <p className="arter-merknad">Henter funnene …</p>}
        <ul>
          {arter.map((a) => {
            const innhold = (
              <>
                <Bilde art={a} />
                <span>
                  <strong>{stor(a.navn ?? a.latin)}</strong>
                  <em>{[a.navn && a.latin, statusTekst(a)].filter(Boolean).join(' · ')}</em>
                </span>
                <small>
                  {a.antall ? `${a.antall} ${a.antall === 1 ? 'observasjon' : 'observasjoner'}` : 'ikke meldt inn'}
                  <br />
                  {a.antall ? a.siste > 0 && `${a.antall === 1 ? 'i' : 'sist'} ${a.siste}` : 'fra øya'}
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
        {data && !her && !bareFor && (
          <details className="kilder">
            <summary>Hvor funnene kommer fra</summary>
            <p>
              <Kreditt />. Navnene og rødlista er fra Artsdatabanken. Hentet {new Date(data.hentet).toLocaleDateString('nb-NO', { dateStyle: 'long' })}.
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
