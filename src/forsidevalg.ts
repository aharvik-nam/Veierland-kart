// Det man har valgt på forsiden, husket i nettleseren: velkomsten vises bare første gang.
import type { Fastland } from './ferge/ferge';

export type Forsidevalg = {
  /** Om man sa at man var på øya sist. Posisjonen går foran når den er kjent */
  paOya: boolean;
  /** Kaien på fastlandet man reiser fra og til */
  fastland: Fastland;
};

const NOKKEL = 'veierland-forside';

export function tolkForsidevalg(lagret: string | null): Forsidevalg | null {
  try {
    const v = JSON.parse(lagret ?? '') as { paOya?: unknown; fastland?: unknown } | null;
    if (typeof v?.paOya !== 'boolean') return null;
    return { paOya: v.paOya, fastland: v.fastland === 'engo' ? 'engo' : 'tenvik' };
  } catch {
    return null;
  }
}

export function lesForsidevalg(): Forsidevalg | null {
  try {
    return tolkForsidevalg(localStorage.getItem(NOKKEL));
  } catch {
    return null;
  }
}

export function lagreForsidevalg(valg: Forsidevalg): void {
  try {
    localStorage.setItem(NOKKEL, JSON.stringify(valg));
  } catch {
    // Privat nettleservindu e.l.: velkomsten vises igjen neste gang
  }
}
