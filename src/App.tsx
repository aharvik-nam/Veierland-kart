import { useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState, type CSSProperties } from 'react';
import Kart, { type Folger, type Valgt } from './Kart';
import { FortellingKort, KaiKort, StedKort } from './InfoKort';
import Meny, { Panelforside, type MenyProps, type Skjerm } from './Meny';
import Blader, { type Blad, type BladId } from './Blader';
import Natur, { NaturRad } from './Natur';
import Kartbrytere from './Kartbrytere';
import Tred from './tred/Tred';
import Vaer, { tidFraSteg } from './Vaer';
import Fortellingsliste from './Fortellingsliste';
import { brukBredSkjerm } from './bredSkjerm';
import { brukArter, erNaturskjerm, prikkerTil } from './natur';
import { lagreKartlag, lesKartlag, type Kartlagvalg } from './kartlag';
import type { Forholdsinfo } from './forhold/forhold';
import type { Sted, Startpunkt } from './steder';
import { erPaVeierland, ruteTil, startpunkt, type Rute } from './rute';
import { apneKaier, gaarTilEngo, naa as klokka } from './ferge/ferge';
import { oppdaterRutedata } from './ferge/rutedata';
import { lagreForsidevalg, lesForsidevalg, type Forsidevalg } from './forsidevalg';
import { harPosisjonstillatelse, hentPosisjon } from './posisjon';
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

/** Luft under øya og ruten når kartet har hele høyden for seg selv */
const LUFT_NEDERST = 24;

/** Ruten man går: hvor den starter, og selve ruten til målet */
type Gatur = {
  fra: Startpunkt;
  rute: Rute;
  /** Posisjonen kunne ikke hentes, så ruten starter ved fergekaien */
  utenPosisjon?: boolean;
};

export default function App() {
  /** iPad og PC: menyen og kortene står i et fast panel til venstre, ikke i stripa nederst */
  const iPanel = brukBredSkjerm();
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
    // Sol og vind tegnes på det flate kartet
    if (ny.sol || ny.vind) setITred(false);
  };
  /** Øya i 3D i stedet for det flate kartet */
  const [iTred, setITred] = useState(false);
  const visTred = (pa: boolean) => {
    if (pa) endreLag({ ...lag, sol: false, vind: false });
    setITred(pa);
  };
  const [tidSteg, setTidSteg] = useState(0);
  const tid = useMemo(() => tidFraSteg(tidSteg), [tidSteg]);
  const [forholdsinfo, setForholdsinfo] = useState<Forholdsinfo | null>(null);
  // Forsiden: velkomsten vises bare første gang. Skjermene ligger i en bunke, så tilbake går dit man kom fra
  const [valg, setValg] = useState(lesForsidevalg);
  const [skjermer, setSkjermer] = useState<Skjerm[]>([{ vis: valg || lagret ? 'rad' : 'velkommen' }]);
  const skjerm = skjermer[skjermer.length - 1];
  const apneSkjerm = (s: Skjerm) => {
    // I panelet står både valgene og fergetidene på bladet «Turer»
    if (iPanel && (s.vis === 'hva' || s.vis === 'ferge' || s.vis === 'hjem')) {
      setBladvalg('turer');
      return setSkjermer([{ vis: 'rad' }]);
    }
    if (s.vis === 'rad') {
      if (s.blad) setBladvalg(s.blad);
      // «Bare vis kartet» er også et svar
      if (!valg) endreValg({});
      return setSkjermer([s]);
    }
    // Hjem og til øya bytter plass, så tilbake ikke går fram og tilbake mellom dem
    const bytter = (x: Skjerm) => x.vis === 'ferge' || x.vis === 'hjem';
    setSkjermer((f) => [...(bytter(s) && bytter(f[f.length - 1]) ? f.slice(0, -1) : f), s]);
  };
  const tilbake = () => setSkjermer((f) => (f.length > 1 ? f.slice(0, -1) : [{ vis: 'rad' }]));
  const endreValg = (nytt: Partial<Forsidevalg>) => {
    const v = { paOya: false, fastland: 'tenvik' as const, ...valg, ...nytt };
    setValg(v);
    lagreForsidevalg(v);
  };

  // Posisjonen din, når den er hentet. Har man sagt ja før, hentes den med en gang
  const [pos, setPos] = useState<LatLng | null>(null);
  const finnPos = async () => {
    const p = await hentPosisjon();
    setPos(p);
    return p;
  };
  useEffect(() => {
    harPosisjonstillatelse().then((ja) => {
      if (ja) finnPos().catch(() => {});
    });
    // Bare når appen åpnes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const paOya = pos ? erPaVeierland(pos[0], pos[1]) : valg?.paOya ?? false;

  // Fergetidene regnes ut på nytt hvert halve minutt, når man kommer tilbake til appen, og når nye tider er hentet
  const [, tegnPaNytt] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    const oppdater = () => {
      if (document.hidden) return;
      tegnPaNytt();
      oppdaterRutedata().then((ny) => ny && tegnPaNytt());
    };
    oppdater();
    const t = setInterval(oppdater, 30_000);
    document.addEventListener('visibilitychange', oppdater);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', oppdater);
    };
  }, []);
  const naa = klokka();

  // Bladene i stripa: på øya åpner appen på naturen, ellers på turene, der ferga er. Etterpå gjelder det man har valgt
  const [bladvalg, setBladvalg] = useState<BladId | null>(null);
  // I panelet blir «Turer» til «Fortellinger» når man har en rute, og de vises først
  const blad = bladvalg ?? (paOya && !(iPanel && gatur) ? 'natur' : 'turer');
  /** Med en rute ligger bladene sammenlagt til man åpner ett */
  const [bladApent, setBladApent] = useState(false);
  const natur = erNaturskjerm(skjerm) ? skjerm : null;
  const artsdata = brukArter(natur !== null || (skjerm.vis === 'rad' && blad === 'natur'));
  const naturprikker = useMemo(() => natur && prikkerTil(natur, artsdata?.arter ?? []), [natur, artsdata]);
  const fastland = gaarTilEngo(naa) ? valg?.fastland ?? 'tenvik' : 'tenvik';

  const rute = gatur?.rute ?? null;
  const mal = rute?.stopp[0]?.sted ?? null;
  const underveis = useMemo(() => (rute ? fortellingerLangs(rute) : []), [rute]);

  // Stripa nederst: høyden dens holder kartets knapper og ruten fri
  const stripeRef = useRef<HTMLElement>(null);
  const [stripe, setStripe] = useState(72);
  // Målt med en gang innholdet er byttet, så kartet passes inn etter den nye høyden også på trege telefoner
  useLayoutEffect(() => {
    if (stripeRef.current) setStripe(stripeRef.current.offsetHeight);
  });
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
    setSkjermer([{ vis: 'rad' }]);
    setBladApent(false);
    if (iPanel) setBladvalg('turer');
    if (!valg) endreValg({});
    avsluttPaTur();
    setFinner(sted.navn);
    const lag = (pos: LatLng | null) => {
      const fra = startpunkt(pos, sted);
      setFinner(null);
      // Til ferga går man bare når man er på øya; ellers viser kortet hvor kaien er
      if (sted.interesse === 'ferge' && fra.id !== 'her')
        return setValgt({
          sted,
          merknad: pos ? 'Du er ikke på øya nå. Når du er der, viser appen veien til ferga.' : 'Fant ikke posisjonen din, men kaien er merket i kartet.',
        });
      // Turmodus starter av seg selv når man er på øya; ellers når man trykker Start
      setSkalStarte(fra.id === 'her');
      setGatur({ fra, rute: ruteTil(fra, sted), utenPosisjon: pos === null });
    };
    finnPos().then(lag, () => lag(null));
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
    // På tur følger det flate kartet deg
    if (erPaTur) setITred(false);
  }, [erPaTur]);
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

  const menyvalg: MenyProps = {
    skjerm,
    apne: apneSkjerm,
    tilbake,
    naa,
    fastland,
    settFastland: (f) => endreValg({ fastland: f }),
    pos,
    paOya,
    velgPlass: (her) => {
      endreValg({ paOya: her });
      if (her) finnPos().catch(() => {});
    },
    velg: (sted) => setValgt({ sted }),
    gaaHit,
  };

  const velgIKartet = (v: Valgt | null) => {
    setValgt(v);
    // Et trykk på kartet legger bort spørsmålene, men ikke lista man velger fra
    if (!v && !valgt && skjerm.vis !== 'liste' && !natur) apneSkjerm({ vis: 'rad' });
  };
  /** Det både det flate kartet og 3D-visningen viser */
  const iKartet = {
    rute,
    underveis,
    start: gatur?.fra ?? null,
    bunn: iPanel ? LUFT_NEDERST : stripe,
    velg: velgIKartet,
    kaier: apneKaier(),
    bareInteresse: skjerm.vis === 'liste' && !gatur ? skjerm.interesse : null,
    naturprikker,
    velgPrikk: (her: LatLng) => {
      if (natur && natur.vis !== 'art') apneSkjerm({ ...natur, vis: 'alle', her });
    },
    pos,
    fokus,
    fokusId: valgt && 'sted' in valgt ? valgt.sted.id : null,
    besokt,
    funn,
    lag,
  };

  return (
    <div
      className={['app', iPanel && 'i-panel', skjerm.vis !== 'rad' && skjerm.vis !== 'velkommen' && 'uten-tittel'].filter(Boolean).join(' ')}
      style={{ '--ark': `${iPanel ? 0 : stripe}px` } as CSSProperties}
    >
      <Kart
        {...iKartet}
        folger={folger}
        iPanel={iPanel}
        dekket={iTred && !paTur}
        oversikt={paTur || finner || skjerm.vis === 'liste' || (gatur && !natur) ? null : skjerm.vis}
        finnPos={finnPos}
        tid={tid}
        forholdsinfo={setForholdsinfo}
      />
      {iTred && !paTur && <Tred {...iKartet} lukk={() => setITred(false)} />}
      <aside className="stripe" ref={stripeRef}>
        {iPanel ? panelet() : kortet() ?? stripeInnhold()}
      </aside>
    </div>
  );

  /** Kortet eller naturskjermen som er åpen, ellers null */
  function kortet() {
    if (valgt && 'fortelling' in valgt) return <FortellingKort fortelling={valgt.fortelling} lukk={() => setValgt(null)} />;
    if (valgt) {
      const { sted, merknad } = valgt;
      const kort = { gaaHit: () => gaaHit(sted), lukk: () => setValgt(null) };
      return sted.interesse === 'ferge' ? <KaiKort kai={sted} merknad={merknad} naa={naa} fastland={fastland} {...kort} /> : <StedKort sted={sted} {...kort} />;
    }
    if (turFortelling)
      return (
        <FortellingKort
          fortelling={turFortelling}
          lukk={lukkFortelling}
          funn={underveis.length ? `Funn ${antallFunn} av ${underveis.length}` : undefined}
          leserOpp={leserOpp}
        />
      );
    if (natur) return <Natur skjerm={natur} apne={apneSkjerm} tilbake={tilbake} mnd={Number(naa.dato.slice(5, 7))} data={artsdata} />;
    return null;
  }

  /** Panelet på iPad og PC: øyas navn, målet når man har en rute, og bladene, som alltid står der */
  function panelet() {
    const over = kortet() ?? (!gatur && skjerm.vis !== 'rad' && skjerm.vis !== 'velkommen' ? forside() : null);
    /** Bladet det åpne kortet eller lista hører til */
    const erNatur = natur || (skjerm.vis === 'liste' && skjerm.interesse === 'natur');
    const apnet = turFortelling || (valgt && 'fortelling' in valgt) ? 'turer' : erNatur ? 'natur' : skjerm.vis === 'liste' ? 'turer' : blad;
    return (
      <>
        <header className="panel-tittel">
          <strong>Veierland</strong>
          <span>Turer på øya</span>
        </header>
        {skjerm.vis === 'velkommen' && !over && !gatur && !finner ? (
          forside()
        ) : (
          <>
            {finner ? finnerVeien() : maalet()}
            <Blader
              valgt={apnet}
              velg={(id) => {
                // Et trykk på et blad legger bort kortet som er åpent
                setValgt(null);
                if (turFortelling) lukkFortelling();
                apneSkjerm({ vis: 'rad', blad: id });
              }}
              fast={{ over }}
              blader={[
                gatur
                  ? { id: 'turer', navn: 'Fortellinger', innhold: <Fortellingsliste underveis={underveis} funn={funn} velg={(fortelling) => setValgt({ fortelling })} /> }
                  : { id: 'turer', navn: 'Turer', innhold: <Panelforside {...menyvalg} /> },
                ...fellesBlader(!gatur),
              ]}
            />
          </>
        )}
      </>
    );
  }

  /** Bladene. Med en rute er de lagt sammen under målet, og turene er borte */
  function bladene(medRute: boolean) {
    return (
      <Blader
        key={medRute ? 'rute' : 'forside'}
        sammen={medRute ? { apen: bladApent, settApen: setBladApent } : undefined}
        valgt={medRute && blad === 'turer' ? 'natur' : blad}
        velg={setBladvalg}
        blader={[
          ...(medRute ? [] : [{ id: 'turer' as const, navn: 'Turer', innhold: forside() }]),
          ...fellesBlader(!medRute),
        ]}
      />
    );
  }

  function fellesBlader(medSteder: boolean): Blad[] {
    return [
      { id: 'natur', navn: 'Natur', innhold: <NaturRad apne={apneSkjerm} medSteder={medSteder} /> },
      { id: 'kart', navn: 'Kart', innhold: <Kartbrytere lag={lag} endre={endreLag} tred={paTur ? undefined : { pa: iTred, vis: visTred }} /> },
      {
        id: 'vaer',
        navn: 'Vær',
        innhold: <Vaer aktiv={blad === 'vaer'} lag={lag} endre={endreLag} info={forholdsinfo} steg={tidSteg} settSteg={setTidSteg} />,
      },
    ];
  }

  function forside() {
    return <Meny {...menyvalg} />;
  }

  function finnerVeien() {
    return (
      <p className="stripe-tips" role="status">
        Finner veien til {finner} …
      </p>
    );
  }

  /** Målet med lengde og tid, og knappen som starter turen */
  function maalet() {
    if (!gatur || !mal) return null;
    return (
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
        {gatur.utenPosisjon && !paTur && <p className="turlinje-merknad">Fant ikke posisjonen din, så ruten starter ved fergekaien.</p>}
      </div>
    );
  }

  // Stripa uten kort: forsiden, eller målet med bladene under
  function stripeInnhold() {
    if (finner) return finnerVeien();
    if (gatur && mal)
      return (
        <>
          {maalet()}
          {bladene(true)}
        </>
      );
    return skjerm.vis === 'rad' ? bladene(false) : forside();
  }
}
