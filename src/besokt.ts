// Avhuking: stedene man har vært innom i dag, og fortellingene man har funnet. De hukes av av seg selv på tur, eller for hånd
// i listen, og huskes resten av dagen – også om appen lukkes eller turen endres.
import { useCallback, useState } from 'react';


const dag = (na: Date) => na.toLocaleDateString('sv-SE'); // ÅÅÅÅ-MM-DD

/** Stedene som er huket av i dag, ut fra det som er lagret. Gamle dager glemmes. */
export function tolkBesokt(lagret: string | null, na = new Date()): Set<string> {
  try {
    const data = JSON.parse(lagret ?? '') as { dag?: unknown; steder?: unknown };
    if (data.dag !== dag(na) || !Array.isArray(data.steder)) return new Set();
    return new Set(data.steder.filter((s): s is string => typeof s === 'string'));
  } catch {
    return new Set();
  }
}

export const lagringAvBesokt = (steder: Set<string>, na = new Date()) =>
  JSON.stringify({ dag: dag(na), steder: [...steder] });

function les(nokkel: string) {
  try {
    return tolkBesokt(localStorage.getItem(nokkel));
  } catch {
    return new Set<string>();
  }
}

/** Stedene som er huket av i dag */
export const brukBesokt = () => brukDagensListe('veierland-besokt');

/** Fortellingene man har funnet på tur i dag, etter navn */
export const brukFunn = () => brukDagensListe('veierland-funn');

function brukDagensListe(nokkel: string) {
  const [besokt, setBesokt] = useState(() => les(nokkel));

  const endre = useCallback((lag: (forrige: Set<string>) => Set<string>) => {
    setBesokt((forrige) => {
      const ny = lag(forrige);
      if (ny === forrige) return forrige;
      try {
        localStorage.setItem(nokkel, lagringAvBesokt(ny));
      } catch {
        // Uten lagring huskes avhukingen bare til appen lukkes
      }
      return ny;
    });
  }, [nokkel]);

  /** Huk av et sted (gjør ingenting om det alt er huket av) */
  const merk = useCallback(
    (id: string) => endre((f) => (f.has(id) ? f : new Set(f).add(id))),
    [endre],
  );
  const veksle = useCallback(
    (id: string) =>
      endre((f) => {
        const ny = new Set(f);
        if (!ny.delete(id)) ny.add(id);
        return ny;
      }),
    [endre],
  );
  const nullstill = useCallback(() => endre((f) => (f.size ? new Set() : f)), [endre]);

  return { besokt, merk, veksle, nullstill };
}
