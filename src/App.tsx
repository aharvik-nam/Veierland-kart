import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import Kart, { type Fane, type Folger } from './Kart';
import PlanleggTur from './PlanleggTur';
import FerdigeTurer from './FerdigeTurer';
import { turer } from './ferdigeTurer';
import { fergekaier } from './steder';
import { planleggTur, type Valg } from './planlegg';
import { fraLenke, tilLenke } from './lenke';
import { posisjonEtter, type Posisjon } from './avspilling';
import { fortellingerLangs } from './fortellinger';
import { brukPaTur } from './brukPaTur';
import { UTENFOR_RUTEN } from './paTur';
import { brukArk } from './brukArk';
import TurLinje from './TurLinje';
import { avstandTekst, km } from './format';
import { brukBesokt } from './besokt';
import { brukHjemskjerm } from './brukHjemskjerm';
import { Ikon } from './ikoner';
import {
  kanLeseOpp,
  lagreOpplesning,
  lagretOpplesning,
  lesOpp,
  opplesningstekst,
  stoppOpplesning,
  vekkTalen,
} from './opplesning';

const standardValg: Valg = { start: fergekaier[0], interesser: [], minutter: 120, variant: 0 };

export default function App() {
  const [fane, setFane] = useState<Fane>('planlegg');
  const [valg, setValg] = useState<Valg>(() => fraLenke(location.search) ?? standardValg);
  const [valgtId, setValgtId] = useState<string | null>(null);

  const valgtTur = turer.find((t) => t.id === valgtId) ?? null;
  const velgTur = useCallback((id: string | null) => setValgtId(id), []);
  const planlagt = useMemo(
    () => ((valg.egne ? valg.egne.length : valg.interesser.length) ? planleggTur(valg) : null),
    [valg],
  );
  const ark = brukArk();
  const hjemskjerm = brukHjemskjerm();

  // Endringer fra panelet gir et nytt forslag og viser hele turen i kartet.
  // Endringer fra kartet (legg til eller fjern et sted) lar kartet ligge der det er.
  const [fraKart, setFraKart] = useState(false);
  const settValg = (v: Valg) => {
    setFraKart(false);
    setValg(v);
  };
  const endreSted = (id: string, leggTil: boolean) => {
    const na = valg.egne ?? planlagt?.stopp.map((s) => s.sted.id) ?? [];
    setFraKart(true);
    setValg({ ...valg, variant: 0, egne: leggTil ? [...na, id] : na.filter((x) => x !== id) });
  };
  const underveis = useMemo(() => (planlagt ? fortellingerLangs(planlagt) : []), [planlagt]);

  // Avspilling av den planlagte turen i kartet
  const [avspilling, setAvspilling] = useState<Posisjon | null>(null);
  const rammeRef = useRef(0);
  const stoppAvspilling = useCallback(() => {
    cancelAnimationFrame(rammeRef.current);
    setAvspilling(null);
  }, []);
  const spillAv = () => {
    if (!planlagt) return;
    ark.settHoyde('lav');
    avsluttPaTur();
    cancelAnimationFrame(rammeRef.current);
    const startet = performance.now();
    const steg = (na: number) => {
      const p = posisjonEtter(planlagt, (na - startet) / 1000, underveis);
      setAvspilling(p);
      if (p.ferdig) rammeRef.current = requestAnimationFrame(() => setAvspilling(null));
      else rammeRef.current = requestAnimationFrame(steg);
    };
    rammeRef.current = requestAnimationFrame(steg);
  };
  useEffect(() => stoppAvspilling, [planlagt, fane, stoppAvspilling]);

  // På tur: følg posisjonen og vis fortellingene underveis
  const { paTur, start: startPaTur, avslutt: avsluttPaTur, lukkFortelling } = brukPaTur(planlagt, underveis);
  useEffect(() => avsluttPaTur, [fane, avsluttPaTur]);
  const startTuren = () => {
    ark.settHoyde('lav');
    stoppAvspilling();
    if (lydPa) vekkTalen(); // iPhone leser bare opp etter et trykk
    startPaTur();
  };

  // Avhuking: stopp man kommer til på tur, hukes av av seg selv
  const { besokt, merk: merkBesokt, veksle: veksleBesokt, nullstill: nullstillBesokt } = brukBesokt();
  const vedStopp = paTur?.status?.vedStopp ?? null;
  const vedSted = vedStopp !== null ? planlagt?.stopp[vedStopp]?.sted.id ?? null : null;
  useEffect(() => {
    if (vedSted && !besokt.has(vedSted)) {
      merkBesokt(vedSted);
      navigator.vibrate?.([80, 60, 80]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [vedSted]);
  const antallBesokt = planlagt?.stopp.filter((s) => besokt.has(s.sted.id)).length ?? 0;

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
  // Stilne når fortellingen lukkes, turen avsluttes eller avspillingen stopper
  const visesFortelling = !!(paTurFortelling !== null || avspilling?.fortelling != null);
  useEffect(() => {
    if (!visesFortelling) {
      stoppOpplesning();
      setLeserOpp(false);
    }
  }, [visesFortelling]);
  const veksleLyd = () => {
    const pa = !lydPa;
    setLydPa(pa);
    lagreOpplesning(pa);
    if (!pa) {
      stoppOpplesning();
      setLeserOpp(false);
    }
  };

  // Det kartet følger: figuren i avspillingen, eller deg på tur
  let folger: Folger | null = null;
  if (avspilling && planlagt) {
    const ved = avspilling.stopp;
    folger = {
      pos: avspilling.pos,
      ikon: 'gaende',
      stopp: ved,
      fortelling: avspilling.fortelling !== null ? underveis[avspilling.fortelling]?.fortelling ?? null : null,
      status:
        `${avspilling.minutt} min · ${km(avspilling.meter)}` +
        (ved !== null ? ` · ${ved + 1}. ${planlagt.stopp[ved].sted.navn}` : ''),
      avslutt: stoppAvspilling,
      avsluttTittel: 'Stopp avspillingen',
    };
  } else if (paTur && planlagt) {
    const s = paTur.status;
    let status = 'Finner posisjonen din …';
    let varsel = false;
    if (paTur.feil) [status, varsel] = [paTur.feil, true];
    else if (s && s.avvik > UTENFOR_RUTEN) [status, varsel] = [`Du er ${avstandTekst(s.avvik)} fra ruten`, true];
    else if (s && s.vedStopp !== null)
      status = `✓ ${s.vedStopp + 1}. ${planlagt.stopp[s.vedStopp].sted.navn} · ${antallBesokt} av ${planlagt.stopp.length}`;
    else if (s && s.nesteStopp !== null)
      status = `Neste: ${s.nesteStopp + 1}. ${planlagt.stopp[s.nesteStopp].sted.navn} · ${avstandTekst(s.igjen)} · ca. ${s.minutterIgjen} min`;
    else if (s && s.igjen < 50) status = 'Fremme! Turen er ferdig.';
    else if (s) status = `Tilbake til start: ${avstandTekst(s.igjen)} · ca. ${s.minutterIgjen} min`;
    folger = {
      pos: paTur.pos ?? [valg.start.lat, valg.start.lng],
      ikon: 'meg',
      stopp: s?.vedStopp ?? s?.nesteStopp ?? null,
      fortelling: paTur.fortelling !== null ? underveis[paTur.fortelling]?.fortelling ?? null : null,
      lukkFortelling,
      leserOpp,
      lyd: kanLeseOpp() ? { pa: lydPa, veksle: veksleLyd } : undefined,
      status,
      varsel,
      avslutt: avsluttPaTur,
      avsluttTittel: 'Avslutt turen',
    };
  }

  // Adressen speiler valgene, så turen kan deles eller lagres som bokmerke
  useEffect(() => {
    history.replaceState(null, '', valg.interesser.length || valg.egne?.length ? tilLenke(valg) : location.pathname);
  }, [valg]);

  return (
    <div className="app" style={{ '--ark': `${ark.px}px` } as CSSProperties}>
      <Kart
        fane={fane}
        valgtTur={valgtTur}
        velgTur={velgTur}
        planlagt={planlagt}
        underveis={underveis}
        start={valg.start}
        folger={folger}
        bunn={ark.px}
        tilpass={!fraKart}
        endreSted={endreSted}
        stedTrykket={() => ark.settHoyde('lav')}
        besokt={besokt}
      />
      <aside
        className={`panel ark-${ark.hoyde}${ark.drar ? ' drar' : ''}`}
        style={ark.mobil ? { height: `calc(${ark.px}px + env(safe-area-inset-bottom, 0px))` } : undefined}
      >
        <div
          className="handtak"
          role="button"
          tabIndex={0}
          aria-label="Gjør panelet større eller mindre"
          {...ark.handtak}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') ark.settHoyde(ark.hoyde === 'lav' ? 'halv' : ark.hoyde === 'halv' ? 'hoy' : 'lav');
          }}
        />
        <div className="innhold">
          <header className={planlagt && fane === 'planlegg' ? 'topp kort' : 'topp'}>
            <h1>Veierland</h1>
            <p>Lag en rundtur på øya – til badeplasser, kafeer og kulturminner.</p>
            <svg viewBox="0 0 400 26" preserveAspectRatio="none" aria-hidden="true">
              <path d="M0 12 Q 25 2 50 12 T 100 12 T 150 12 T 200 12 T 250 12 T 300 12 T 350 12 T 400 12" />
              <path d="M0 21 Q 25 11 50 21 T 100 21 T 150 21 T 200 21 T 250 21 T 300 21 T 350 21 T 400 21" />
            </svg>
          </header>
          <nav className="faner">
            <button aria-pressed={fane === 'planlegg'} onClick={() => setFane('planlegg')}>
              Planlegg tur
            </button>
            <button aria-pressed={fane === 'ferdige'} onClick={() => setFane('ferdige')}>
              Ferdige turer
            </button>
          </nav>
          {fane === 'planlegg' ? (
            <PlanleggTur
              valg={valg}
              settValg={settValg}
              planlagt={planlagt}
              underveis={underveis}
              fjernSted={(id) => endreSted(id, false)}
              velgIKart={() => ark.settHoyde('lav')}
              avhuking={
                paTur || antallBesokt
                  ? { besokt, veksle: veksleBesokt, nullstill: nullstillBesokt, antall: antallBesokt }
                  : null
              }
            />
          ) : (
            <FerdigeTurer valgtTur={valgtTur} velgTur={velgTur} />
          )}
          {hjemskjerm.vis && (
            <aside className="hjemskjerm-tips">
              <button className="lukk" onClick={hjemskjerm.skjul} aria-label="Ikke vis igjen" title="Ikke vis igjen">
                ✕
              </button>
              <strong>Legg Veierland på hjemskjermen</strong>
              {hjemskjerm.installer ? (
                <>
                  <p>Da åpnes den som en vanlig app, i fullskjerm.</p>
                  <button className="legg-til" onClick={hjemskjerm.installer}>
                    Legg til
                  </button>
                </>
              ) : (
                <p>
                  Trykk på Del-knappen <Ikon id="del" storrelse={16} /> i Safari og velg «Legg til på
                  Hjem-skjerm». Da åpnes den som en vanlig app, i fullskjerm.
                </p>
              )}
            </aside>
          )}
        </div>
        {fane === 'planlegg' && planlagt ? (
          <TurLinje planlagt={planlagt} spillAv={spillAv} startTuren={startTuren} paTur={!!paTur} />
        ) : (
          <p className="lav-tips">
            {fane === 'planlegg'
              ? 'Trykk på et sted i kartet, eller dra opp for å planlegge.'
              : 'Dra opp for å se turene.'}
          </p>
        )}
      </aside>
    </div>
  );
}

