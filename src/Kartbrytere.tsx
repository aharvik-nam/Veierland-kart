// Bladet «Kart»: hvilket kart som ligger i bunnen, eller øya i 3D, og hva som tegnes på det. Åsene kan byttes ut med høydekurver. Skogen vises som tegnede trær eller som grønn
// skogbunn, eller ikke i det hele tatt; husene, stedsnavnene og de gamle gårdsgrensene slås av og på.
import { Fragment } from 'react';
import { Ikon, type IkonId } from './ikoner';
import { GRUNNKART, kanViseNavn, visBareOmriss, type Grunnkart, type Kartlagvalg } from './kartlag';

const KARTNAVN: Record<Grunnkart, string> = { tegnet: 'Tegnet', friluft: 'Friluft', flyfoto: 'Flyfoto', historisk: 'Historisk' };

export function Bryter({ ikon, navn, pa, trykk }: { ikon: IkonId; navn: string; pa: boolean; trykk: () => void }) {
  return (
    <button type="button" className="bryter" aria-pressed={pa} onClick={trykk}>
      <span>
        <Ikon id={ikon} storrelse={21} />
      </span>
      <small>{navn}</small>
    </button>
  );
}

type Props = {
  lag: Kartlagvalg;
  endre: (v: Kartlagvalg) => void;
  /** Øya i 3D. Mangler på tur, for da følger det flate kartet deg */
  tred?: { pa: boolean; vis: (pa: boolean) => void };
};

export default function Kartbrytere({ lag, endre, tred }: Props) {
  const skog = (visning: 'traer' | 'gronn') => endre({ ...lag, skog: lag.skog === visning ? 'av' : visning });
  const i3D = tred?.pa ?? false;
  const tegnet = lag.grunn === 'tegnet' && !i3D;
  return (
    <div className="blad-kart">
      <div className="meny-bryter" role="group" aria-label="Kart">
        {GRUNNKART.map((g) => (
          <Fragment key={g}>
            <button
              type="button"
              aria-pressed={lag.grunn === g && !i3D}
              onClick={() => {
                tred?.vis(false);
                endre({ ...lag, grunn: g });
              }}
            >
              {KARTNAVN[g]}
            </button>
            {/* 3D er det tegnede kartet, reist opp */}
            {g === 'tegnet' && tred && (
              <button type="button" aria-pressed={i3D} onClick={() => tred.vis(true)}>
                3D
              </button>
            )}
          </Fragment>
        ))}
      </div>
      <div className="meny-rad">
        {tegnet && (
          <>
            <Bryter ikon="hoyder" navn="Høyder" pa={lag.kurver} trykk={() => endre({ ...lag, kurver: !lag.kurver })} />
            <Bryter ikon="natur" navn="Trær" pa={lag.skog === 'traer'} trykk={() => skog('traer')} />
            <Bryter ikon="skogbunn" navn="Skogbunn" pa={lag.skog === 'gronn'} trykk={() => skog('gronn')} />
            <Bryter ikon="hus" navn="Hus" pa={lag.hus} trykk={() => endre({ ...lag, hus: !lag.hus })} />
          </>
        )}
        {i3D && (
          <>
            <Bryter ikon="natur" navn="Trær" pa={lag.skog === 'traer'} trykk={() => skog('traer')} />
            <Bryter ikon="hus" navn="Hus" pa={lag.hus} trykk={() => endre({ ...lag, hus: !lag.hus })} />
          </>
        )}
        {(kanViseNavn(lag) || i3D) && (
          <Bryter ikon="navn" navn="Stedsnavn" pa={lag.navn} trykk={() => endre({ ...lag, navn: !lag.navn })} />
        )}
        {!i3D && <Bryter ikon="garder" navn="Gårder" pa={lag.garder} trykk={() => endre({ ...lag, garder: !lag.garder })} />}
      </div>
      {i3D ? (
        <p className="blad-merknad">Åsene er tegnet halvannen gang så høye som de er</p>
      ) : visBareOmriss(lag) ? (
        <p className="blad-merknad">{tegnet ? 'Høyder, skog, hus og gårder' : `${KARTNAVN[lag.grunn]} og gårder`} vises ikke mens sol eller vind er på.</p>
      ) : (
        lag.garder && (
          <p className="blad-merknad">
            Etter kart i boken{' '}
            <a href="http://urn.nb.no/URN:NBN:no-nb_digibok_2013091008016" target="_blank" rel="noreferrer">
              Veierlandsminner
            </a>{' '}
            (Veierland vel, 1998). Viser ikke dagens eiendomsgrenser.
          </p>
        )
      )}
      {!i3D && !visBareOmriss(lag) && lag.grunn === 'historisk' && (
        <p className="blad-merknad">Gammelt oversiktskart, best når du ser hele øya</p>
      )}
    </div>
  );
}
