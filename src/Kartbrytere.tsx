// Bladet «Kart»: hvilket kart som ligger i bunnen, om det er flatt eller i 3D, og hva som tegnes på det. Åsene kan byttes ut med høydekurver. Skogen vises som tegnede trær eller som grønn
// skogbunn, eller ikke i det hele tatt; husene, stedsnavnene og de gamle gårdsgrensene slås av og på.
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

/** Kartet i 3D. Mangler på tur, for da følger det flate kartet deg */
export type Tredvalg = { pa: boolean; vis: (pa: boolean) => void } | undefined;

/** Virker sammen med alle kartene, og med sol og vind */
export function Bryter3D({ tred }: { tred: Tredvalg }) {
  return tred ? (
    <button type="button" className="bryter-3d" aria-pressed={tred.pa} onClick={() => tred.vis(!tred.pa)}>
      <span>3D</span>
    </button>
  ) : null;
}

type Props = {
  lag: Kartlagvalg;
  endre: (v: Kartlagvalg) => void;
  tred: Tredvalg;
};

export default function Kartbrytere({ lag, endre, tred }: Props) {
  const skog = (visning: 'traer' | 'gronn') => endre({ ...lag, skog: lag.skog === visning ? 'av' : visning });
  const i3D = tred?.pa ?? false;
  const tegnet = lag.grunn === 'tegnet';
  /** Det som er borte når sol eller vind er på */
  const skjult = i3D ? (tegnet ? 'Skog og hus' : KARTNAVN[lag.grunn]) : `${tegnet ? 'Høyder, skog, hus' : KARTNAVN[lag.grunn]} og gårder`;
  return (
    <div className="blad-kart">
      <div className="kartvalg">
        <div className="meny-bryter" role="group" aria-label="Kart">
          {GRUNNKART.map((g) => (
            <button type="button" key={g} aria-pressed={lag.grunn === g} onClick={() => endre({ ...lag, grunn: g })}>
              {KARTNAVN[g]}
            </button>
          ))}
        </div>
        <Bryter3D tred={tred} />
      </div>
      <div className="meny-rad">
        {tegnet && !i3D && (
          <>
            <Bryter ikon="hoyder" navn="Høyder" pa={lag.kurver} trykk={() => endre({ ...lag, kurver: !lag.kurver })} />
            <Bryter ikon="natur" navn="Trær" pa={lag.skog === 'traer'} trykk={() => skog('traer')} />
            <Bryter ikon="skogbunn" navn="Skogbunn" pa={lag.skog === 'gronn'} trykk={() => skog('gronn')} />
            <Bryter ikon="hus" navn="Hus" pa={lag.hus} trykk={() => endre({ ...lag, hus: !lag.hus })} />
          </>
        )}
        {tegnet && i3D && (
          <>
            <Bryter ikon="natur" navn="Trær" pa={lag.skog === 'traer'} trykk={() => skog('traer')} />
            <Bryter ikon="hus" navn="Hus" pa={lag.hus} trykk={() => endre({ ...lag, hus: !lag.hus })} />
          </>
        )}
        {kanViseNavn(lag) && (
          <Bryter ikon="navn" navn="Stedsnavn" pa={lag.navn} trykk={() => endre({ ...lag, navn: !lag.navn })} />
        )}
        {!i3D && <Bryter ikon="garder" navn="Gårder" pa={lag.garder} trykk={() => endre({ ...lag, garder: !lag.garder })} />}
      </div>
      {i3D && <p className="blad-merknad">Åsene vises halvannen gang så høye som de er</p>}
      {visBareOmriss(lag) && <p className="blad-merknad">{skjult} vises ikke mens sol eller vind er på.</p>}
      {!visBareOmriss(lag) && !i3D && lag.garder && (
        <p className="blad-merknad">
          Etter kart i boken{' '}
          <a href="http://urn.nb.no/URN:NBN:no-nb_digibok_2013091008016" target="_blank" rel="noreferrer">
            Veierlandsminner
          </a>{' '}
          (Veierland vel, 1998). Viser ikke dagens eiendomsgrenser.
        </p>
      )}
      {!visBareOmriss(lag) && lag.grunn === 'historisk' && (
        <p className="blad-merknad">Gammelt oversiktskart, best når du ser hele øya</p>
      )}
    </div>
  );
}
