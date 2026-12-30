// Bladet «Fortellinger» i panelet på iPad og PC: fortellingene langs ruten, i den rekkefølgen man
// kommer til dem. På telefonen er de bare bøker i kartet.
import { Ikon } from './ikoner';
import { avstandTekst } from './format';
import type { Fortelling, Underveis } from './fortellinger';

type Props = {
  underveis: Underveis[];
  /** Navnene på fortellingene man har funnet på tur */
  funn: ReadonlySet<string>;
  velg: (f: Fortelling) => void;
};

export default function Fortellingsliste({ underveis, funn, velg }: Props) {
  const funnet = underveis.filter((u) => funn.has(u.fortelling.navn)).length;
  return (
    <div className="meny">
      <p className="arter-merknad">
        {underveis.length === 0 ? 'Ingen fortellinger langs denne veien.' : `${underveis.length} langs veien`}
        {funnet > 0 && `, ${funnet} funnet`}
      </p>
      <ul className="stedsliste">
        {underveis.map(({ fortelling, meter }) => (
          <li key={fortelling.navn}>
            <button className="rad-med-ikon" onClick={() => velg(fortelling)}>
              <span className={funn.has(fortelling.navn) ? 'fortelling-ikon funnet' : 'fortelling-ikon'}>
                <span>
                  <Ikon id="fortelling" storrelse={15} />
                </span>
              </span>
              <strong>{fortelling.navn}</strong>
              <small>{meter < 20 ? 'ved start' : avstandTekst(meter)}</small>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
