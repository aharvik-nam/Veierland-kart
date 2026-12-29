// Lagene på eventyrkartet som kan endres: åsene kan byttes ut med høydekurver; de gamle gårdsgrensene kan tegnes oppå; skogen kan vises som tegnede trær, som grønn
// skogbunn eller ikke i det hele tatt; husene og stedsnavnene kan slås av og på. Trærne,
// skogbunnen og husene er egne gjennomsiktige kartbiter oppå grunnkartet (verktoy/eventyrkart
// med LAG=1), stedsnavnene et eget lag. Valget huskes i nettleseren.

export type Skogvisning = 'traer' | 'gronn' | 'av';
/** Kartet i bunnen: eventyrkartet, eller et av kartene som hentes fra andre (se grunnkart.ts) */
export const GRUNNKART = ['tegnet', 'friluft', 'flyfoto', 'historisk'] as const;
export type Grunnkart = (typeof GRUNNKART)[number];
/** kurver: høydekurver i stedet for de tegnede åsene */
export type Kartlagvalg = { grunn: Grunnkart; kurver: boolean; skog: Skogvisning; hus: boolean; navn: boolean; garder: boolean; sol: boolean; vind: boolean };

const NOKKEL = 'veierland.kartlag';
const STANDARD: Kartlagvalg = { grunn: 'tegnet', kurver: false, skog: 'traer', hus: true, navn: true, garder: false, sol: false, vind: false };

/** Valget fra lagringen; standard hvis ingenting er lagret eller lagringen er ødelagt */
export function tolkKartlag(lagret: string | null): Kartlagvalg {
  if (!lagret) return { ...STANDARD };
  try {
    const v = JSON.parse(lagret) as Record<string, unknown>;
    // Eldre lagring hadde bare av/på for trærne
    const skog: Skogvisning =
      v.skog === 'traer' || v.skog === 'gronn' || v.skog === 'av' ? v.skog : v.traer === false ? 'av' : 'traer';
    const grunn = GRUNNKART.find((g) => g === v.grunn) ?? 'tegnet';
    return { grunn, kurver: v.kurver === true, skog, hus: v.hus !== false, navn: v.navn !== false, garder: v.garder === true, sol: v.sol === true, vind: v.vind === true };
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

/** Stedsnavnene våre hører til eventyrkartet og flyfotoet; de andre kartene har egne navn */
export function kanViseNavn(valg: Kartlagvalg): boolean {
  return visBareOmriss(valg) || valg.grunn === 'tegnet' || valg.grunn === 'flyfoto';
}
