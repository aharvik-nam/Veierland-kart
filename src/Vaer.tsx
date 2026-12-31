// Bladet «Vær»: været nå, og bryterne som tegner sol og skygge eller vind og le på kartet.
// Er en av dem på, kan man dra til et senere klokkeslett; da gjelder været den tiden.
import { useEffect, useRef, useState } from 'react';
import { Bryter, Bryter3D, type Tredvalg } from './Kartbrytere';
import type { Forholdsinfo } from './forhold/forhold';
import { hentSjotemperatur, hentVarsel, naermeste, retningsnavn, vindord, type Vaerpunkt } from './forhold/vaer';
import type { Kartlagvalg } from './kartlag';

/** Klokkeslettet for sol og vind: nå, eller i halvtimer fram til 18 timer fram */
const TID_STEG = 36;
export function tidFraSteg(steg: number): Date | null {
  if (steg === 0) return null;
  const t = new Date(Date.now() + steg * 30 * 60000);
  t.setMinutes(t.getMinutes() < 30 ? 0 : 30, 0, 0);
  return t;
}
const tidstekst = (steg: number) => {
  const t = tidFraSteg(steg);
  return t ? `kl. ${t.toLocaleTimeString('nb-NO', { hour: '2-digit', minute: '2-digit' })}` : 'Nå';
};

const stor = (s: string) => s[0].toUpperCase() + s.slice(1);

type Props = {
  /** Om bladet vises; været hentes ikke før */
  aktiv: boolean;
  lag: Kartlagvalg;
  endre: (v: Kartlagvalg) => void;
  /** Det sollaget sier (når sola går ned), eller hva som gikk galt */
  info: Forholdsinfo | null;
  steg: number;
  settSteg: (steg: number) => void;
  tred: Tredvalg;
};

export default function Vaer({ aktiv, lag, endre, info, steg, settSteg, tred }: Props) {
  const [varsel, setVarsel] = useState<Vaerpunkt[] | null | undefined>(undefined);
  const [sjo, setSjo] = useState<number | null>(null);
  useEffect(() => {
    if (!aktiv) return;
    let borte = false;
    hentVarsel().then((v) => borte || setVarsel(v));
    hentSjotemperatur().then((t) => borte || setSjo(t));
    return () => {
      borte = true;
    };
  }, [aktiv]);

  // Glideren viser klokkeslettet mens man drar, men kartet regnes om først når man slipper
  const [vist, setVist] = useState(steg);
  const glider = useRef<HTMLInputElement>(null);
  const viserLag = lag.sol || lag.vind;
  useEffect(() => setVist(steg), [steg]);
  useEffect(() => {
    const el = glider.current;
    if (!el) return;
    const slipp = () => settSteg(Number(el.value));
    el.addEventListener('change', slipp);
    return () => el.removeEventListener('change', slipp);
  }, [settSteg, viserLag]);

  const p = varsel && naermeste(varsel, (viserLag && tidFraSteg(vist)) || new Date());
  return (
    <div className="blad-vaer">
      <div className="meny-rad">
        <p className="vaeret">
          {p ? (
            <>
              <strong>{Math.round(p.luft)}°</strong>
              {sjo !== null && ` og ${Math.round(sjo)}° i sjøen`}
              <br />
              {stor(vindord(p.vind))}
              {p.vind >= 0.3 && `, ${Math.round(p.vind)} m/s fra ${retningsnavn(p.vindFra)}`}
            </>
          ) : varsel === null ? (
            'Fikk ikke hentet været'
          ) : (
            'Henter været …'
          )}
        </p>
        <Bryter ikon="sol" navn="Sol" pa={lag.sol} trykk={() => endre({ ...lag, sol: !lag.sol })} />
        <Bryter ikon="vind" navn="Vind" pa={lag.vind} trykk={() => endre({ ...lag, vind: !lag.vind })} />
      </div>
      {viserLag && (
        <div className="vaer-kart">
          <div className="forhold-rad">
            <label className="forhold-tid">
              <span>{tidstekst(vist)}</span>
              <input
                ref={glider}
                type="range"
                min={0}
                max={TID_STEG}
                step={1}
                value={vist}
                aria-label="Klokkeslett for sol og vind"
                onChange={(e) => setVist(Number(e.target.value))}
              />
            </label>
            <Bryter3D tred={tred} />
          </div>
          {info?.feil && <p role="status">{info.feil}</p>}
          {lag.sol && (
            <p>
              <strong>Skravert</strong> er skygge. {info?.linjer[0] && `${info.linjer[0]}.`}
            </p>
          )}
          {lag.vind && (
            <p>
              <strong>Strekene</strong> viser vinden. Den varme fargen er <strong>le</strong>, der det er lunt.
            </p>
          )}
        </div>
      )}
      <p className="blad-merknad">
        Været kommer fra{' '}
        <a href="https://www.met.no/" target="_blank" rel="noreferrer">
          Meteorologisk institutt
        </a>
      </p>
    </div>
  );
}
