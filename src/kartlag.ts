// Lagene på eventyrkartet som kan slås av og på: trærne og husene er egne gjennomsiktige
// kartbiter oppå grunnkartet (verktoy/eventyrkart med LAG=1), stedsnavnene et eget lag.
// Valget huskes i nettleseren.

export type KartlagId = 'traer' | 'hus' | 'navn';
export type Kartlagvalg = Record<KartlagId, boolean>;

export const KARTLAG: { id: KartlagId; navn: string }[] = [
  { id: 'traer', navn: 'Trær' },
  { id: 'hus', navn: 'Hus og brygger' },
  { id: 'navn', navn: 'Stedsnavn' },
];

const NOKKEL = 'veierland.kartlag';
const ALLE_PA: Kartlagvalg = { traer: true, hus: true, navn: true };

/** Valget fra lagringen; alt er på hvis ingenting er lagret eller lagringen er ødelagt */
export function tolkKartlag(lagret: string | null): Kartlagvalg {
  if (!lagret) return { ...ALLE_PA };
  try {
    const v = JSON.parse(lagret) as Partial<Record<KartlagId, unknown>>;
    return {
      traer: v.traer !== false,
      hus: v.hus !== false,
      navn: v.navn !== false,
    };
  } catch {
    return { ...ALLE_PA };
  }
}

export function lesKartlag(): Kartlagvalg {
  try {
    return tolkKartlag(localStorage.getItem(NOKKEL));
  } catch {
    return { ...ALLE_PA };
  }
}

export function lagreKartlag(valg: Kartlagvalg): void {
  try {
    localStorage.setItem(NOKKEL, JSON.stringify(valg));
  } catch {
    // Privat nettleservindu e.l.: valget gjelder bare denne gangen
  }
}
