import { turer, vanskelighetFarge, type Tur } from './ferdigeTurer';

type Props = {
  valgtTur: Tur | null;
  velgTur: (id: string | null) => void;
};

export default function FerdigeTurer({ valgtTur, velgTur }: Props) {
  if (valgtTur) return <TurDetaljer tur={valgtTur} tilbake={() => velgTur(null)} />;

  return (
    <>
      <h1>Ferdige turer</h1>
      <ul className="tur-liste">
        {turer.map((tur) => (
          <li key={tur.id}>
            <button onClick={() => velgTur(tur.id)}>
              <strong>{tur.navn}</strong>
              <span className="fakta">
                {tur.km} · {tur.tid} · <Vanskelighet tur={tur} />
              </span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

function Vanskelighet({ tur }: { tur: Tur }) {
  return (
    <span className="vanskelighet" style={{ color: vanskelighetFarge[tur.vanskelighet] }}>
      {tur.vanskelighet}
    </span>
  );
}

function TurDetaljer({ tur, tilbake }: { tur: Tur; tilbake: () => void }) {
  return (
    <div>
      <button className="tilbake" onClick={tilbake}>
        ← Alle turer
      </button>
      <h1>{tur.navn}</h1>
      <dl className="fakta-rad">
        <div><dt>Lengde</dt><dd>{tur.km}</dd></div>
        <div><dt>Tid</dt><dd>{tur.tid}</dd></div>
        <div><dt>Stigning</dt><dd>{tur.stigning}</dd></div>
        <div><dt>Nivå</dt><dd><Vanskelighet tur={tur} /></dd></div>
      </dl>
      {tur.beskrivelse && <p>{tur.beskrivelse}</p>}
      {tur.hoydeprofil.length > 1 && <Hoydeprofil tur={tur} />}
    </div>
  );
}

function Hoydeprofil({ tur }: { tur: Tur }) {
  const B = 300;
  const H = 80;
  const maxX = tur.hoydeprofil[tur.hoydeprofil.length - 1][0];
  const maxY = Math.max(tur.maxHoyde, 10);
  const punkter = tur.hoydeprofil.map(([x, y]) => `${(x / maxX) * B},${H - (y / maxY) * H}`);

  return (
    <figure className="hoydeprofil">
      <figcaption>Høydeprofil ({tur.minHoyde}–{tur.maxHoyde} moh.)</figcaption>
      <svg viewBox={`0 0 ${B} ${H}`} preserveAspectRatio="none">
        <polygon points={`0,${H} ${punkter.join(' ')} ${B},${H}`} />
      </svg>
    </figure>
  );
}
