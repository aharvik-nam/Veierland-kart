import { useMemo, useState } from 'react';
import { interesse, interesser, type InteresseId } from './interesser';
import { fergekaier } from './steder';
import { erPaVeierland, type PlanlagtTur, type Valg } from './planlegg';
import { TIDER, tilLenke } from './lenke';
import type { Underveis } from './fortellinger';

type Props = {
  valg: Valg;
  settValg: (v: Valg) => void;
  planlagt: PlanlagtTur | null;
  underveis: Underveis[];
  spillAv: () => void;
  startTuren: () => void;
  paTur: boolean;
};

export default function PlanleggTur({ valg, settValg, planlagt, underveis, spillAv, startTuren, paTur }: Props) {
  const [henterPosisjon, setHenterPosisjon] = useState(false);
  const [melding, setMelding] = useState('');

  // Et nytt valg gir standardforslaget igjen
  const endre = (endring: Partial<Valg>) => {
    setMelding('');
    settValg({ ...valg, variant: 0, ...endring });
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
          {henterPosisjon ? 'Henter …' : '◎ Min posisjon'}
        </button>
      </div>

      <h2>Hva er dere interessert i?</h2>
      <div className="valg">
        {interesser.map((i) => (
          <button key={i.id} aria-pressed={valg.interesser.includes(i.id)} onClick={() => veksleInteresse(i.id)}>
            {i.ikon} {i.navn}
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

      {!valg.interesser.length ? (
        <p className="hint">Velg minst én interesse, så lager vi en tur.</p>
      ) : planlagt && !planlagt.stopp.length ? (
        <p className="melding">
          Ingen steder rekkes på denne tiden herfra.{' '}
          {merTid ? <button className="lenkeknapp" onClick={merTid}>Prøv {nesteTid! / 60} t</button> : 'Velg andre interesser.'}
        </p>
      ) : (
        planlagt && (
          <Resultat
            planlagt={planlagt}
            underveis={underveis}
            startNavn={valg.start.navn}
            annetForslag={() => settValg({ ...valg, variant: valg.variant + 1 })}
            delTur={delTur}
            merTid={merTid}
            nesteTid={nesteTid}
          />
        )
      )}

      {planlagt && planlagt.stopp.length > 0 && (
        // Fast nederst i panelet, så turen og startknappen alltid er innen rekkevidde
        <div className="turlinje">
          <div className="turlinje-tekst">
            <strong>{varighet(planlagt.minutter)}</strong>
            <span>
              {km(planlagt.meter)} · {planlagt.stopp.length} stopp
            </span>
          </div>
          <button className="spill" onClick={spillAv} title="Spill av turen" aria-label="Spill av turen">
            ▶
          </button>
          <button className="start" onClick={startTuren} disabled={paTur}>
            {paTur ? 'På tur …' : '🚶 Start turen'}
          </button>
        </div>
      )}
    </div>
  );
}

function Resultat({
  planlagt,
  underveis,
  startNavn,
  annetForslag,
  delTur,
  merTid,
  nesteTid,
}: {
  planlagt: PlanlagtTur;
  underveis: Underveis[];
  startNavn: string;
  annetForslag: () => void;
  delTur: () => void;
  merTid: (() => void) | null;
  nesteTid?: number;
}) {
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

  return (
    <section className="resultat">
      <dl className="fakta-rad">
        <div><dt>Lengde</dt><dd>{km(planlagt.meter)}</dd></div>
        <div><dt>Tid</dt><dd>{varighet(planlagt.minutter)}</dd></div>
        <div><dt>Stopp</dt><dd>{planlagt.stopp.length}</dd></div>
        <div><dt>Tilbake ca.</dt><dd>{klokka(planlagt.minutter)}</dd></div>
      </dl>

      {planlagt.mangler.length > 0 && (
        <p className="melding">
          {planlagt.mangler.map((id) => interesse(id).navn).join(' og ')} rakk vi ikke.{' '}
          {merTid && <button className="lenkeknapp" onClick={merTid}>Prøv {nesteTid! / 60} t</button>}
        </p>
      )}

      <ol className="stopp-liste">
        <li className="start"><span className="tid">{klokka(0)}</span> Start: {startNavn}</li>
        {rader.map((rad) => {
          if (!('stopp' in rad)) {
            return (
              <li key={'f' + rad.fortelling.navn} className="fortelling">
                <span className="tid" />
                <details>
                  <summary>📜 {rad.fortelling.navn}</summary>
                  <p>{rad.fortelling.tekst}</p>
                </details>
              </li>
            );
          }
          const { stopp: s, n } = rad;
          const i = interesse(s.sted.interesse);
          return (
            <li key={s.sted.navn + n}>
              <span className="tid">{klokka(s.ankomst)}</span>
              <span className="nr" style={{ background: i.farge }}>{n + 1}</span>
              <span>
                <strong>{s.sted.navn}</strong>
                <small>{i.ikon} {s.opphold} min{s.sted.anbefalt && ' · ★ Anbefalt'}</small>
              </span>
            </li>
          );
        })}
        <li className="start"><span className="tid">{klokka(planlagt.minutter)}</span> Tilbake: {startNavn}</li>
      </ol>

      <div className="handlinger">
        <button onClick={annetForslag}>↻ Vis et annet forslag</button>
        <button onClick={delTur}>Del tur</button>
      </div>
    </section>
  );
}

function km(meter: number) {
  return (meter / 1000).toFixed(1).replace('.', ',') + ' km';
}

function varighet(min: number) {
  const t = Math.floor(min / 60);
  const m = min % 60;
  return t ? `${t} t ${m} min` : `${m} min`;
}
