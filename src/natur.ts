// Naturen på Veierland: artene som er funnet på øya (src/data/arter.json, hentet med
// scripts/hent-arter.mjs), et håndplukket utvalg med tekst og tiden de er lettest å se
// (src/data/utvalg.json), og egne tekster om hva artene ble brukt til før i tiden (src/data/bruk.json).
import { useEffect, useState } from 'react';
import type { IkonId } from './ikoner';
import type { LatLng } from './veinett';
import bildeData from './data/artsbilder.json';
import brukData from './data/bruk.json';
import utvalgData from './data/utvalg.json';

export type ArtsgruppeId = 'fugler' | 'planter' | 'sopp' | 'dyr';
export type Artsgruppe = { id: ArtsgruppeId; navn: string; ikon: IkonId; farge: string };

export const artsgrupper: Artsgruppe[] = [
  { id: 'fugler', navn: 'Fugler', ikon: 'fugl', farge: '#6d3b66' },
  { id: 'planter', navn: 'Planter', ikon: 'blomst', farge: '#4d6a23' },
  { id: 'sopp', navn: 'Sopp', ikon: 'sopp', farge: '#9a3b1e' },
  { id: 'dyr', navn: 'Dyr', ikon: 'pote', farge: '#7c5220' },
];
export const artsgruppe = (id: ArtsgruppeId): Artsgruppe => artsgrupper.find((g) => g.id === id)!;

/** En art som er funnet på øya */
export type Art = {
  /** Norsk navn fra Artsdatabanken; noen små arter har ikke noe */
  navn: string | null;
  latin: string;
  gruppe: ArtsgruppeId;
  /** Antall observasjoner meldt inn fra øya (ikke hvor mange som finnes), og året for den siste */
  antall: number;
  siste: number;
  /** Kategori på Norsk rødliste, når arten er nær truet eller truet */
  rodliste?: string;
  /** Fremmed art med risiko for naturen her */
  fremmed?: boolean;
  /** Stedet vises ikke, for å skjerme arten */
  skjermet?: boolean;
  /** Omtrent hvor den er funnet, avrundet til rundt hundre meter */
  steder?: LatLng[];
};

/** Hva arten ble brukt til, eller hva folk trodde om den, med lenker til det teksten bygger på */
export type Bruk = {
  tittel?: string;
  /** Avsnittene er delt med linjeskift */
  tekst: string;
  bruktTil?: string;
  /** Handler om mat eller medisin: da sier kortet at det ikke er råd */
  forbehold?: boolean;
  /** Advarsel om noe som er farlig. Står i stedet for forbeholdet */
  obs?: string;
  kilder: { navn: string; url: string }[];
  /** Bare for arter ingen har registrert på øya */
  navn?: string;
  gruppe?: ArtsgruppeId;
};
/** Kildene etter hvem som gir dem ut */
export const utgivere = (kilder: Bruk['kilder']): [string, Bruk['kilder']][] =>
  [['Nøtterøy Historielag', 'notteroyhistorielag.no'] as const, ['NIBIO', 'nibio.no'] as const, ['Store norske leksikon', 'snl.no'] as const]
    .map(([navn, sted]): [string, Bruk['kilder']] => [navn, kilder.filter((k) => new URL(k.url).hostname.endsWith(sted))])
    .filter(([, k]) => k.length);
export const forITiden = (latin: string): Bruk | undefined => (brukData as Record<string, Bruk>)[latin];

/** Foto av en art, med det lisensen krever at vi oppgir (src/data/artsbilder.json) */
export type Artsbilde = {
  /** Hvem som tok bildet, og tjenesten det er delt i */
  foto: string;
  via: 'Artsobservasjoner' | 'iNaturalist';
  lisens: 'CC BY 4.0' | 'CC0';
  /** Funnet bildet hører til, hos GBIF */
  kilde: string;
};
export const artsbilde = (latin: string): Artsbilde | undefined => (bildeData as Record<string, Artsbilde>)[latin];
/** Filnavnet i public/arter/ (til kortet) og public/arter/smaa/ (til listene) */
export const bildefil = (latin: string) => `${latin.toLowerCase().replace(/[ ×]+/g, '-')}.webp`;
export const lisensUrl: Record<Artsbilde['lisens'], string> = {
  'CC BY 4.0': 'https://creativecommons.org/licenses/by/4.0/deed.no',
  CC0: 'https://creativecommons.org/publicdomain/zero/1.0/deed.no',
};

/** En art i utvalget, med tekst og månedene (1–12) den er lettest å se */
export type UtvalgtArt = {
  latin: string;
  navn: string;
  gruppe: ArtsgruppeId;
  kjennetegn: string;
  tekst: string;
  tid: number[];
};
export const utvalg = utvalgData as UtvalgtArt[];
export const utvalgtArt = (latin: string): UtvalgtArt | undefined => utvalg.find((a) => a.latin === latin);
/** Arter med en historie, men uten funn på øya. De står i lista om før i tiden, uten prikker i kartet */
export const utenFunn: Art[] = Object.entries(brukData as Record<string, Bruk>).flatMap(([latin, { navn, gruppe }]) =>
  navn && gruppe ? [{ navn, latin, gruppe, antall: 0, siste: 0 }] : [],
);
/** Arter vi kan si noe om, har sitt eget kort */
export const harKort = (a: Pick<Art, 'latin'>) => Boolean(utvalgtArt(a.latin) ?? forITiden(a.latin));

/** Skjermene om natur i stripa: en gruppe, én art, eller en liste: alle funnene på øya, de i én prikk, eller de med tekst om før i tiden */
export type Naturskjerm =
  | { vis: 'gruppe'; gruppe: ArtsgruppeId }
  | { vis: 'art'; latin: string }
  | { vis: 'alle'; gruppe: ArtsgruppeId; her?: LatLng; bareFor?: true };

export const erNaturskjerm = (s: { vis: string }): s is Naturskjerm => s.vis === 'gruppe' || s.vis === 'art' || s.vis === 'alle';

export type Artsdata = { hentet: string; funn: number; kilder: { tittel: string; doi: string; funn: number }[]; arter: Art[] };

let hentet: Artsdata | null = null;
/** Alle artene, hentet første gang man ser på naturen */
export function brukArter(trengs: boolean): Artsdata | null {
  const [data, setData] = useState(hentet);
  useEffect(() => {
    if (!trengs || data) return;
    let borte = false;
    import('./data/arter.json').then(
      (arter) => {
        hentet = arter.default as unknown as Artsdata;
        if (!borte) setData(hentet);
      },
      () => {}, // uten nett: utvalget virker likevel
    );
    return () => {
      borte = true;
    };
  }, [trengs, data]);
  return data;
}

export const MANEDER = ['januar', 'februar', 'mars', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'desember'];

/** «mars–april», «oktober–april», «februar–mars og september» eller «hele året»; kort er «feb–mar og sep» */
export function tidTekst(tid: number[], kort = false): string {
  const navn = (m: number) => (kort ? MANEDER[m - 1].slice(0, 3) : MANEDER[m - 1]);
  if (tid.length >= 12) return 'hele året';
  const har = new Set(tid);
  const forrige = (m: number) => ((m + 10) % 12) + 1;
  const neste = (m: number) => (m % 12) + 1;
  return tid
    .filter((m) => !har.has(forrige(m)))
    .map((fra) => {
      let til = fra;
      while (har.has(neste(til))) til = neste(til);
      return fra === til ? navn(fra) : `${navn(fra)}–${navn(til)}`;
    })
    .join(' og ');
}

/** Antall måneder til arten er å se igjen; 0 er nå */
export function ventetid(tid: number[], mnd: number): number {
  for (let i = 0; i < 12; i++) if (tid.includes(((mnd - 1 + i) % 12) + 1)) return i;
  return 12;
}

/** Utvalget i en gruppe: de man kan se nå, med de som bare er her en kort tid først, og de som kommer, etter når */
export function naaOgSenere(gruppe: ArtsgruppeId, mnd: number, arter = utvalg): { naa: UtvalgtArt[]; senere: UtvalgtArt[] } {
  const i = arter.filter((a) => a.gruppe === gruppe);
  return {
    naa: i.filter((a) => a.tid.includes(mnd)).sort((a, b) => a.tid.length - b.tid.length),
    senere: i.filter((a) => !a.tid.includes(mnd)).sort((a, b) => ventetid(a.tid, mnd) - ventetid(b.tid, mnd)),
  };
}

const RODLISTE: Record<string, string> = { CR: 'kritisk truet', EN: 'sterkt truet', VU: 'sårbar', NT: 'nær truet' };
/** «Sårbar i Norge», «Fremmed art» eller ingenting */
export function statusTekst(a: Art): string | null {
  if (a.fremmed) return 'Fremmed art';
  const t = a.rodliste && RODLISTE[a.rodliste];
  return t ? `${t[0].toUpperCase()}${t.slice(1)} i Norge` : null;
}

/** «2 observasjoner er meldt inn fra øya, den siste i 2018.» Tallet er meldinger, ikke hvor mange som finnes */
export function observasjonsTekst({ antall, siste }: Pick<Art, 'antall' | 'siste'>): string {
  if (antall === 1) return `Én observasjon er meldt inn fra øya${siste ? `, i ${siste}` : ''}.`;
  return `${antall} observasjoner er meldt inn fra øya${siste ? `, den siste i ${siste}` : ''}.`;
}

export const sammeSted = (a: LatLng, b: LatLng) => a[0] === b[0] && a[1] === b[1];

export type Naturprikker = { farge: string; prikker: { pos: LatLng; antall: number }[]; valgt: boolean };
/** Prikkene i kartet til en naturskjerm: der artene er funnet, med antall arter i hver */
export function prikkerTil(s: Naturskjerm, arter: Art[]): Naturprikker {
  const gruppe = s.vis === 'art' ? ((utvalgtArt(s.latin) ?? arter.find((a) => a.latin === s.latin))?.gruppe ?? 'fugler') : s.gruppe;
  const her = s.vis === 'alle' ? s.her : undefined;
  const antall = new Map<string, { pos: LatLng; antall: number }>();
  for (const a of arter) {
    if (s.vis === 'art' ? a.latin !== s.latin : a.gruppe !== gruppe) continue;
    if (s.vis === 'alle' && s.bareFor && !forITiden(a.latin)) continue;
    for (const pos of a.steder ?? []) {
      if (her && !sammeSted(her, pos)) continue;
      const p = antall.get(pos.join());
      if (p) p.antall++;
      else antall.set(pos.join(), { pos, antall: 1 });
    }
  }
  return { farge: artsgruppe(gruppe).farge, prikker: [...antall.values()], valgt: s.vis === 'art' || !!her };
}
