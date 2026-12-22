import { useMemo, useState } from 'react';
import { interesse, interesser, type InteresseId } from './interesser';
import { fergekaier } from './steder';
import { erPaVeierland, type PlanlagtTur, type Valg } from './planlegg';
import { TIDER, tilLenke } from './lenke';
import type { Underveis } from './fortellinger';
import { Ikon } from './ikoner';
import LesOppKnapp from './LesOppKnapp';
import BildeMedKreditt from './BildeMedKreditt';
import { bildeUrl } from './bilder';
import { km, varighet } from './format';

type Props = {
  valg: Valg;
  settValg: (v: Valg) => void;
  planlagt: PlanlagtTur | null;
  underveis: Underveis[];
  fjernSted: (id: string) => void;
  /** Avhuking av stopp, på tur eller når noe er huket av i dag; ellers null */
  avhuking: { besokt: Set<string>; veksle: (id: string) => void; nullstill: () => void; antall: number } | null;
  /** Gjør plass til kartet for å velge steder der */
  velgIKart: () => void;
  /** Fortellingene som er funnet på tur i dag, etter navn */
  funn: Set<string>;
};

export default function PlanleggTur({ valg, settValg, planlagt, underveis, fjernSted, velgIKart, avhuking, funn }: Props) {
  const [henterPosisjon, setHenterPosisjon] = useState(false);
  const [melding, setMelding] = useState('');

  // Et nytt valg gir standardforslaget igjen
  const endre = (endring: Partial<Valg>) => {
    setMelding('');
    settValg({ ...valg, variant: 0, egne: undefined, ...endring });
  };

  const veksleInteresse = (id: InteresseId) =>
    endre({
      interesser: valg.interesser.includes(id)
        ? valg.interesser.filter((i) => i !== id)
        : interesser.map((i) => i.id).filter((i) => i === id || valg.interesser.includes(i)),
    });

  const brukMinPosisjon = () => {
    if (!navigator.geolocation) return setMelding('Nettleseren din kan ikke vise posisjon.');
    setHenterPosisjon(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setHenterPosisjon(false);
        if (!erPaVeierland(coords.latitude, coords.longitude)) {
          setMelding('Du ser ikke ut til å være på Veierland. Velg en fergekai i stedet.');
          return;
        }
        endre({ start: { id: 'posisjon', navn: 'Min posisjon', lat: coords.latitude, lng: coords.longitude } });
      },
      () => {
        setHenterPosisjon(false);
        setMelding('Fikk ikke tilgang til posisjonen din.');
      },
      { enableHighAccuracy: true },
    );
  };

  const nesteTid = TIDER.find((t) => t > valg.minutter);
  const merTid = nesteTid ? () => endre({ minutter: nesteTid }) : null;

  const delTur = async () => {
    const url = location.origin + location.pathname + tilLenke(valg);
    try {
      if (navigator.share) await navigator.share({ title: 'Tur på Veierland', url });
      else {
        await navigator.clipboard.writeText(url);
        setMelding('Lenken er kopiert.');
      }
    } catch {
      // Brukeren avbrøt delingen
    }
  };

  return (
    <div>
      <h2>Hvor starter dere?</h2>
      <div className="valg">
        {fergekaier.map((f) => (
          <button key={f.id} aria-pressed={valg.start.id === f.id} onClick={() => endre({ start: f })}>
            {f.navn.replace(/ (fergeleie|fergekai)$/, '')}
          </button>
        ))}
        <button aria-pressed={valg.start.id === 'posisjon'} onClick={brukMinPosisjon} disabled={henterPosisjon}>
          {henterPosisjon ? (
            'Henter …'
          ) : (
            <>
              <Ikon id="sikte" storrelse={18} />&nbsp;Min posisjon
            </>
          )}
        </button>
      </div>

      <h2>Hva er dere interessert i?</h2>
      <div className="valg">
        {interesser.map((i) => (
          <button key={i.id} aria-pressed={valg.interesser.includes(i.id)} onClick={() => veksleInteresse(i.id)}>
            <span className="chip-ikon" style={{ background: i.farge }}>
              <Ikon id={i.id} storrelse={14} />
            </span>
            {i.navn}
          </button>
        ))}
      </div>

      <h2>Hvor mye tid har dere?</h2>
      <div className="valg">
        {TIDER.map((t) => (
          <button key={t} aria-pressed={valg.minutter === t} onClick={() => endre({ minutter: t })}>
            {t / 60} t
          </button>
        ))}
      </div>

      {melding && <p className="melding">{melding}</p>}

      {valg.egne && (
        <p className="egen-melding">
          Dere har satt sammen turen selv.
          {valg.interesser.length > 0 && (
            <button className="lenkeknapp" onClick={() => endre({})}>
              <Ikon id="angre" storrelse={16} />
              Tilbake til forslaget
            </button>
          )}
        </p>
      )}

      {!planlagt ? (
        <p className="hint">
          {valg.egne ? 'Turen er tom. ' : 'Velg minst én interesse – eller '}
          <button className="lenkeknapp" onClick={velgIKart}>
            {valg.egne ? 'Trykk på steder i kartet' : 'velg steder selv i kartet'}
          </button>
          {valg.egne ? ' for å legge dem til.' : '.'}
        </p>
      ) : !planlagt.stopp.length ? (
        <p className="melding">
          Ingen steder rekkes på denne tiden herfra.{' '}
          {merTid ? <button className="lenkeknapp" onClick={merTid}>Prøv {nesteTid! / 60} t</button> : 'Velg andre interesser.'}
        </p>
      ) : (
        <Resultat
          planlagt={planlagt}
          underveis={underveis}
          valg={valg}
          annetForslag={() => settValg({ ...valg, variant: valg.variant + 1 })}
          delTur={delTur}
          merTid={merTid}
          nesteTid={nesteTid}
          fjernSted={fjernSted}
          avhuking={avhuking}
          funn={funn}
        />
      )}
    </div>
  );
}

function Resultat({
  planlagt,
  underveis,
  valg,
  annetForslag,
  delTur,
  merTid,
  nesteTid,
  fjernSted,
  avhuking,
  funn,
}: {
  planlagt: PlanlagtTur;
  underveis: Underveis[];
  valg: Valg;
  annetForslag: () => void;
  delTur: () => void;
  merTid: (() => void) | null;
  nesteTid?: number;
  fjernSted: (id: string) => void;
  avhuking: Props['avhuking'];
  funn: Set<string>;
}) {
  const startNavn = valg.start.navn;
  const startTid = useMemo(() => {
    const d = new Date();
    d.setMinutes(Math.ceil(d.getMinutes() / 5) * 5, 0, 0);
    return d;
  }, [planlagt]);
  const klokka = (min: number) =>
    new Date(startTid.getTime() + min * 60000).toLocaleTimeString('nb-NO', { hour: '2-digit', minute: '2-digit' });

  // Stopp og fortellinger i den rekkefølgen man kommer til dem
  const rader = [
    ...planlagt.stopp.map((stopp, n) => ({ meter: stopp.meter, stopp, n })),
    ...underveis.map((u) => ({ meter: u.meter, fortelling: u.fortelling })),
  ].sort((a, b) => a.meter - b.meter);
  const antallFunn = underveis.filter((u) => funn.has(u.fortelling.navn)).length;

  return (
    <section className="resultat">
      <dl className="fakta-rad">
        <div><dt>Lengde</dt><dd>{km(planlagt.meter)}</dd></div>
        <div><dt>Tid</dt><dd>{varighet(planlagt.minutter)}</dd></div>
        <div><dt>Stopp</dt><dd>{planlagt.stopp.length}</dd></div>
        <div><dt>Tilbake ca.</dt><dd>{klokka(planlagt.minutter)}</dd></div>
      </dl>

      {underveis.length > 0 && (
        <p className="funn-tekst">
          {antallFunn ? (
            <>
              <strong>{antallFunn} av {underveis.length}</strong> fortellinger funnet i dag.
            </>
          ) : (
            <>Langs ruten ligger {underveis.length} fortellinger og venter. De dukker opp når dere går forbi.</>
          )}
        </p>
      )}

      {valg.egne && planlagt.minutter > valg.minutter && (
        <p className="melding">Turen tar lenger enn de {valg.minutter / 60} t dere valgte.</p>
      )}

      {planlagt.mangler.length > 0 && (
        <p className="melding">
          {planlagt.mangler.map((id) => interesse(id).navn).join(' og ')} rakk vi ikke.{' '}
          {merTid && <button className="lenkeknapp" onClick={merTid}>Prøv {nesteTid! / 60} t</button>}
        </p>
      )}

      <ol className="stopp-liste">
        <li className="start"><span className="tid">{klokka(0)}</span><span><Ikon id="flagg" storrelse={16} />Start: {startNavn}</span></li>
        {rader.map((rad) => {
          if (!('stopp' in rad)) {
            return (
              <li key={'f' + rad.fortelling.navn} className={funn.has(rad.fortelling.navn) ? 'fortelling funnet' : 'fortelling'}>
                <span className="tid" />
                <details>
                  <summary>
                    <Ikon id="fortelling" storrelse={15} /> {rad.fortelling.navn}
                  </summary>
                  {rad.fortelling.bilde && <BildeMedKreditt bilde={rad.fortelling.bilde} alt={rad.fortelling.navn} />}
                  <p>{rad.fortelling.tekst}</p>
                  <LesOppKnapp fortelling={rad.fortelling} />
                </details>
              </li>
            );
          }
          const { stopp: s, n } = rad;
          const i = interesse(s.sted.interesse);
          return (
            <li key={s.sted.navn + n} className={avhuking?.besokt.has(s.sted.id) ? 'besokt' : undefined}>
              <span className="tid">{klokka(s.ankomst)}</span>
              {avhuking ? (
                <button
                  className="nr huk"
                  style={{ background: i.farge }}
                  aria-pressed={avhuking.besokt.has(s.sted.id)}
                  aria-label={`${s.sted.navn}: ${avhuking.besokt.has(s.sted.id) ? 'besøkt' : 'ikke besøkt ennå'}`}
                  title={avhuking.besokt.has(s.sted.id) ? 'Fjern haken' : 'Huk av som besøkt'}
                  onClick={() => avhuking.veksle(s.sted.id)}
                >
                  {avhuking.besokt.has(s.sted.id) ? <Ikon id="hake" storrelse={16} /> : n + 1}
                </button>
              ) : (
                <span className="nr" style={{ background: i.farge }}>{n + 1}</span>
              )}
              <span>
                {s.sted.bilde && <img className="miniatyr" src={bildeUrl(s.sted.bilde)} alt="" loading="lazy" />}
                <strong>{s.sted.navn}</strong>
                <small>
                  {i.navn} · {s.opphold} min
                  {s.sted.anbefalt && (
                    <>
                      {' · '}
                      <Ikon id="stjerne" storrelse={13} /> Anbefalt
                    </>
                  )}
                </small>
              </span>
              <button className="fjern-stopp" onClick={() => fjernSted(s.sted.id)} aria-label={`Fjern ${s.sted.navn} fra turen`} title="Fjern fra turen">
                <Ikon id="lukk" storrelse={18} />
              </button>
            </li>
          );
        })}
        <li className="start"><span className="tid">{klokka(planlagt.minutter)}</span><span><Ikon id="flagg" storrelse={16} />Tilbake: {startNavn}</span></li>
      </ol>
      {avhuking && (
        <p className="avhuking">
          {avhuking.antall
            ? `${avhuking.antall} av ${planlagt.stopp.length} stopp besøkt i dag.`
            : 'Stoppene hukes av når dere kommer fram – eller trykk på nummeret.'}
          {avhuking.antall > 0 && (
            <button className="lenkeknapp" onClick={avhuking.nullstill}>
              Fjern hakene
            </button>
          )}
        </p>
      )}

      <div className="handlinger">
        {!valg.egne && (
          <button onClick={annetForslag}>
            <Ikon id="ny" storrelse={18} />
            Vis en annen rute
          </button>
        )}
        <button onClick={delTur}>
          <Ikon id="del" storrelse={18} />
          Del turen
        </button>
      </div>
    </section>
  );
}
