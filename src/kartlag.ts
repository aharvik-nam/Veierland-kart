// Lagene på eventyrkartet som kan endres: skogen kan vises som tegnede trær, som grønn
// skogbunn eller ikke i det hele tatt; husene og stedsnavnene kan slås av og på. Trærne,
// skogbunnen og husene er egne gjennomsiktige kartbiter oppå grunnkartet (verktoy/eventyrkart
// med LAG=1), stedsnavnene et eget lag. Valget huskes i nettleseren.

export type Skogvisning = 'traer' | 'gronn' | 'av';
export type Kartlagvalg = { skog: Skogvisning; hus: boolean; navn: boolean; sol: boolean; vind: boolean };

export const SKOGVALG: { id: Skogvisning; navn: string }[] = [
  { id: 'traer', navn: 'Tegnede trær' },
  { id: 'gronn', navn: 'Grønn skogbunn' },
  { id: 'av', navn: 'Av' },
];

export const AVKRYSNING: { id: 'hus' | 'navn'; navn: string }[] = [
  { id: 'hus', navn: 'Hus og brygger' },
  { id: 'navn', navn: 'Stedsnavn' },
];

/** Sol og vind regnes ut fra terrenget og været (src/forhold) */
export const FORHOLD: { id: 'sol' | 'vind'; navn: string }[] = [
  { id: 'sol', navn: 'Sol og skygge' },
  { id: 'vind', navn: 'Vind og le' },
];

const NOKKEL = 'veierland.kartlag';
const STANDARD: Kartlagvalg = { skog: 'traer', hus: true, navn: true, sol: false, vind: false };

/** Valget fra lagringen; standard hvis ingenting er lagret eller lagringen er ødelagt */
export function tolkKartlag(lagret: string | null): Kartlagvalg {
  if (!lagret) return { ...STANDARD };
  try {
    const v = JSON.parse(lagret) as Record<string, unknown>;
    // Eldre lagring hadde bare av/på for trærne
    const skog: Skogvisning =
      v.skog === 'traer' || v.skog === 'gronn' || v.skog === 'av' ? v.skog : v.traer === false ? 'av' : 'traer';
    return { skog, hus: v.hus !== false, navn: v.navn !== false, sol: v.sol === true, vind: v.vind === true };
  } catch {
    return { ...STANDARD };
  }
}

export function lesKartlag(): Kartlagvalg {
  try {
    return tolkKartlag(localStorage.getItem(NOKKEL));
  } catch {
    return { ...STANDARD };
  }
}

export function lagreKartlag(valg: Kartlagvalg): void {
  try {
    localStorage.setItem(NOKKEL, JSON.stringify(valg));
  } catch {
    // Privat nettleservindu e.l.: valget gjelder bare denne gangen
  }
}

/**
 * Om kartet bare skal vise omrisset (papir, kyst, hav, veier og stier) uten åser, skog og hus.
 * Nå skjer det når sol eller vind er på; senere kan det også bli et eget valg.
 */
export function visBareOmriss(valg: Kartlagvalg): boolean {
  return valg.sol || valg.vind;
}
