import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import Kart, { type Folger, type Valgt } from './Kart';
import { ForholdKort, FortellingKort, StedKort, tidFraSteg } from './InfoKort';
import { lagreKartlag, lesKartlag, type Kartlagvalg } from './kartlag';
import type { Forholdsinfo } from './forhold/forhold';
import type { Sted, Startpunkt } from './steder';
import { ruteTil, startpunkt, type Rute } from './rute';
import { fortellingerLangs } from './fortellinger';
import { brukPaTur } from './brukPaTur';
import { lagreRute, lesRute } from './lagretRute';
import { UTENFOR_RUTEN } from './paTur';
import { avstandTekst, km, varighet } from './format';
import { brukBesokt, brukFunn } from './besokt';
import { Ikon } from './ikoner';
import type { LatLng } from './veinett';
import {
  kanLeseOpp,
  lagreOpplesning,
  lagretOpplesning,
  lesOpp,
  opplesningstekst,
  stoppOpplesning,
  vekkTalen,
} from './opplesning';

/** Ruten man går: hvor den starter, og selve ruten til målet */
type Gatur = {
  fra: Startpunkt;
  rute: Rute;
  /** Posisjonen kunne ikke hentes, så ruten starter ved fergekaien */
  utenPosisjon?: boolean;
};

export default function App() {
  // Ruten fra tidligere i dag, om siden ble lukket underveis
  const [lagret] = useState(lesRute);
  const [gatur, setGatur] = useState<Gatur | null>(() => lagret && { fra: lagret.fra, rute: ruteTil(lagret.fra, lagret.mal) });
  /** Navnet på stedet man vil gå til, mens posisjonen hentes */
  const [finner, setFinner] = useState<string | null>(null);
  const [skalStarte, setSkalStarte] = useState(lagret?.paTur ?? false);
  /** Stedet eller fortellingen man har trykket på, vist i kortet nederst */
  const [valgt, setValgt] = useState<Valgt | null>(null);
  /** Lagene i kartet, og sol og vind med klokkeslettet (i halvtimer fra nå) og det de sier */
  const [lag, setLag] = useState<Kartlagvalg>(lesKartlag);
  const endreLag = (ny: Kartlagvalg) => {
    setLag(ny);
    lagreKartlag(ny);
  };
  const [tidSteg, setTidSteg] = useState(0);
  const tid = useMemo(() => tidFraSteg(tidSteg), [tidSteg]);
  const [forholdsinfo, setForholdsinfo] = useState<Forholdsinfo | null>(null);
  const rute = gatur?.rute ?? null;
  const mal = rute?.stopp[0]?.sted ?? null;
  const underveis = useMemo(() => (rute ? fortellingerLangs(rute) : []), [rute]);

  // Stripa nederst: høyden dens holder kartets knapper og ruten fri
  const stripeRef = useRef<HTMLElement>(null);
  const [stripe, setStripe] = useState(72);
  useLayoutEffect(() => {
    const el = stripeRef.current;
    if (!el) return;
    const obs = new ResizeObserver(() => setStripe(el.offsetHeight));
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  // På tur: følg posisjonen og vis fortellingene underveis
  const { paTur, start: startPaTur, avslutt: avsluttPaTur, lukkFortelling } = brukPaTur(rute, underveis);
  useEffect(() => {
    if (rute && skalStarte) {
      setSkalStarte(false);
      // Fortsetter man en tur, dukker ikke fortellingene man har funnet opp en gang til
      const fortsetter = lagret !== null && gatur?.fra === lagret.fra;
      startPaTur(fortsetter ? underveis.flatMap((u, i) => (funn.has(u.fortelling.navn) ? [i] : [])) : []);
    }
    // Bare når en ny rute er laget
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rute]);

  // Gå hit: ruten starter der du står på øya, ellers ved fergekaien nærmest deg
  const gaaHit = (sted: Sted) => {
    if (lydPa) vekkTalen(); // iPhone leser bare opp etter et trykk
    setValgt(null);
    avsluttPaTur();
    setFinner(sted.navn);
    const lag = (pos: LatLng | null, utenPosisjon = pos === null) => {
      const fra = startpunkt(pos, sted);
      setFinner(null);
      // Turmodus starter av seg selv når man er på øya; ellers når man trykker Start
      setSkalStarte(fra.id === 'her');
      setGatur({ fra, rute: ruteTil(fra, sted), utenPosisjon });
    };
    if (!navigator.geolocation) return lag(null);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => lag([coords.latitude, coords.longitude]),
      () => lag(null),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 },
    );
  };
  const startTuren = () => {
    if (lydPa) vekkTalen();
    startPaTur();
  };
  const fjernRuten = () => {
    avsluttPaTur();
    setGatur(null);
  };

  // Fremme: målet hukes av
  const { besokt, merk: merkBesokt } = brukBesokt();
  const fremme = paTur?.status?.vedStopp != null;
  // Husk ruten til man er fremme, så den er der om telefonen lukker siden
  const erPaTur = paTur !== null;
  useEffect(() => {
    lagreRute(gatur && mal && !fremme ? { mal, fra: gatur.fra, paTur: erPaTur } : null);
  }, [gatur, mal, erPaTur, fremme]);
  useEffect(() => {
    if (fremme && mal && !besokt.has(mal.id)) {
      merkBesokt(mal.id);
      navigator.vibrate?.([80, 60, 80]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fremme]);

  // Funn: fortellinger man kommer forbi på tur, telles som funn
  const { besokt: funn, merk: merkFunn } = brukFunn();
  const antallFunn = underveis.filter((u) => funn.has(u.fortelling.navn)).length;
  const funnetNa = paTur?.fortelling != null ? underveis[paTur.fortelling]?.fortelling.navn ?? null : null;
  useEffect(() => {
    if (funnetNa && !funn.has(funnetNa)) merkFunn(funnetNa);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [funnetNa]);

  // Opplesning: fortellinger som dukker opp på tur, leses høyt av seg selv
  const [lydPa, setLydPa] = useState(lagretOpplesning);
  const [leserOpp, setLeserOpp] = useState(false);
  const paTurFortelling = paTur?.fortelling ?? null;
  useEffect(() => {
    if (paTurFortelling === null || !lydPa) return;
    const f = underveis[paTurFortelling]?.fortelling;
    if (!f) return;
    setLeserOpp(true);
    lesOpp(opplesningstekst(f), () => setLeserOpp(false));
    // Bare når en ny fortelling dukker opp, ikke når lyden slås av og på
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paTurFortelling]);
  // En ny fortelling på tur tar plassen til kortet man hadde åpent
  useEffect(() => {
    if (paTurFortelling !== null) setValgt(null);
  }, [paTurFortelling]);
  // Stilne når fortellingen lukkes eller turen avsluttes
  useEffect(() => {
    if (paTurFortelling === null) {
      stoppOpplesning();
      setLeserOpp(false);
    }
  }, [paTurFortelling]);
  const veksleLyd = () => {
    const pa = !lydPa;
    setLydPa(pa);
    lagreOpplesning(pa);
    if (!pa) {
      stoppOpplesning();
      setLeserOpp(false);
    }
  };

  // Det valgte punktet holdes synlig over kortet
  const punkt = valgt && ('sted' in valgt ? valgt.sted : valgt.fortelling);
  const fokus: LatLng | null = punkt ? [punkt.lat, punkt.lng] : null;
  const turFortelling = paTur?.fortelling != null ? underveis[paTur.fortelling]?.fortelling ?? null : null;

  // På tur følger kartet deg
  let folger: Folger | null = null;
  if (paTur && gatur && mal) {
    const s = paTur.status;
    let status = 'Finner posisjonen din …';
    let varsel = false;
    if (paTur.feil) [status, varsel] = [paTur.feil, true];
    else if (s && s.avvik > UTENFOR_RUTEN) [status, varsel] = [`Du er ${avstandTekst(s.avvik)} fra ruten`, true];
    else if (s && (s.vedStopp !== null || s.igjen < 50)) status = `Fremme ved ${mal.navn}!`;
    else if (s) status = `${avstandTekst(s.igjen)} igjen · ca. ${varighet(Math.max(1, s.minutterIgjen))}`;
    folger = {
      pos: paTur.pos,
      fremme,
      lyd: kanLeseOpp() ? { pa: lydPa, veksle: veksleLyd } : undefined,
      status,
      varsel,
      avslutt: avsluttPaTur,
      avsluttTittel: 'Avslutt turen',
    };
  }

  return (
    <div className="app" style={{ '--ark': `${stripe}px` } as CSSProperties}>
      <Kart
        rute={rute}
        underveis={underveis}
        start={gatur?.fra ?? null}
        folger={folger}
        bunn={stripe}
        velg={setValgt}
        fokus={fokus}
        besokt={besokt}
        funn={funn}
        lag={lag}
        endreLag={endreLag}
        tid={tid}
        forholdsinfo={setForholdsinfo}
      />
      <aside className="stripe" ref={stripeRef}>
        {valgt && 'sted' in valgt ? (
          <StedKort sted={valgt.sted} gaaHit={() => gaaHit(valgt.sted)} lukk={() => setValgt(null)} />
        ) : valgt ? (
          <FortellingKort fortelling={valgt.fortelling} lukk={() => setValgt(null)} />
        ) : turFortelling ? (
          <FortellingKort
            fortelling={turFortelling}
            lukk={lukkFortelling}
            funn={underveis.length ? `Funn ${antallFunn} av ${underveis.length}` : undefined}
            leserOpp={leserOpp}
          />
        ) : lag.sol || lag.vind ? (
          <>
            <ForholdKort
              sol={lag.sol}
              vind={lag.vind}
              info={forholdsinfo}
              steg={tidSteg}
              settSteg={setTidSteg}
              lukk={() => endreLag({ ...lag, sol: false, vind: false })}
            />
            {(gatur || finner) && stripeInnhold()}
          </>
        ) : (
          stripeInnhold()
        )}
      </aside>
    </div>
  );

  // Stripa uten kort: tipset, eller målet med lengde og tid
  function stripeInnhold() {
    return (
      <>
        {finner ? (
          <p className="stripe-tips" role="status">
            Finner veien til {finner} …
          </p>
        ) : gatur && mal ? (
          <div className="turlinje">
            <div className="turlinje-tekst">
              <strong>{mal.navn}</strong>
              <span>
                {km(gatur.rute.meter)} · ca. {varighet(gatur.rute.minutter)}
                {gatur.fra.id !== 'her' && ` fra ${gatur.fra.navn}`}
              </span>
            </div>
            {!paTur && (
              <button className="start" onClick={startTuren}>
                <Ikon id="gaende" storrelse={20} />
                Start
              </button>
            )}
            <button className="fjern-rute" onClick={fjernRuten} title="Fjern ruten" aria-label="Fjern ruten">
              <Ikon id="lukk" storrelse={20} />
            </button>
            {gatur.utenPosisjon && !paTur && (
              <p className="turlinje-merknad">Fant ikke posisjonen din, så ruten starter ved fergekaien.</p>
            )}
          </div>
        ) : (
          <p className="stripe-tips">Trykk på et sted i kartet for å gå dit.</p>
        )}
      </>
    );
  }
}
