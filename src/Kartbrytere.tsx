// Bladet «Kart»: hva som tegnes på kartet. Åsene kan byttes ut med høydekurver. Skogen vises som tegnede trær eller som grønn
// skogbunn, eller ikke i det hele tatt; husene, stedsnavnene og de gamle gårdsgrensene slås av og på.
import { Ikon, type IkonId } from './ikoner';
import { visBareOmriss, type Kartlagvalg } from './kartlag';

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

export default function Kartbrytere({ lag, endre }: { lag: Kartlagvalg; endre: (v: Kartlagvalg) => void }) {
  const skog = (visning: 'traer' | 'gronn') => endre({ ...lag, skog: lag.skog === visning ? 'av' : visning });
  return (
    <div className="blad-kart">
      <div className="meny-rad">
        <Bryter ikon="hoyder" navn="Høyder" pa={lag.kurver} trykk={() => endre({ ...lag, kurver: !lag.kurver })} />
        <Bryter ikon="natur" navn="Trær" pa={lag.skog === 'traer'} trykk={() => skog('traer')} />
        <Bryter ikon="skogbunn" navn="Skogbunn" pa={lag.skog === 'gronn'} trykk={() => skog('gronn')} />
        <Bryter ikon="hus" navn="Hus" pa={lag.hus} trykk={() => endre({ ...lag, hus: !lag.hus })} />
        <Bryter ikon="navn" navn="Stedsnavn" pa={lag.navn} trykk={() => endre({ ...lag, navn: !lag.navn })} />
        <Bryter ikon="garder" navn="Gårder" pa={lag.garder} trykk={() => endre({ ...lag, garder: !lag.garder })} />
      </div>
      {visBareOmriss(lag) ? (
        <p className="blad-merknad">Høyder, skog, hus og gårder vises ikke mens sol eller vind er på.</p>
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
    </div>
  );
}
