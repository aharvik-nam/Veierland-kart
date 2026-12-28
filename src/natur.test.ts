import { describe, expect, it } from 'vitest';
import data from './data/arter.json';
import bruk from './data/bruk.json';
import bilder from './data/artsbilder.json';
import { forITiden, harKort, bildefil, lisensUrl, naaOgSenere, observasjonsTekst, prikkerTil, statusTekst, tidTekst, utgivere, utvalg, utvalgtArt, ventetid, type Art, type Artsdata, type Bruk } from './natur';

const { arter } = data as unknown as Artsdata;

describe('tidTekst', () => {
  it('skriver sammenhengende måneder, også over nyttår', () => {
    expect(tidTekst([3, 4])).toBe('mars–april');
    expect(tidTekst([1, 2, 3, 4, 10, 11, 12])).toBe('oktober–april');
    expect(tidTekst([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])).toBe('hele året');
  });
  it('skriver flere perioder, og kort', () => {
    expect(tidTekst([2, 3, 9])).toBe('februar–mars og september');
    expect(tidTekst([2, 3, 9], true)).toBe('feb–mar og sep');
  });
});

describe('observasjonsTekst', () => {
  it('sier at tallet er observasjoner folk har meldt inn, ikke hvor mange som finnes', () => {
    expect(observasjonsTekst({ antall: 2, siste: 2018 })).toBe('2 observasjoner er meldt inn fra øya, den siste i 2018.');
    expect(observasjonsTekst({ antall: 1, siste: 2023 })).toBe('Én observasjon er meldt inn fra øya, i 2023.');
    expect(observasjonsTekst({ antall: 1, siste: 0 })).toBe('Én observasjon er meldt inn fra øya.');
  });
});

describe('naaOgSenere', () => {
  it('viser det som er kort tid framme først, og resten etter når det kommer', () => {
    const { naa, senere } = naaOgSenere('planter', 12);
    expect(naa.every((a) => a.tid.includes(12))).toBe(true);
    expect(senere[0].navn).toBe('hassel');
    const ventetider = senere.map((a) => ventetid(a.tid, 12));
    expect(ventetider).toEqual([...ventetider].sort((a, b) => a - b));
  });
  it('har noe å vise i hver gruppe hver måned', () => {
    for (const g of ['fugler', 'planter', 'sopp', 'dyr'] as const)
      for (let m = 1; m <= 12; m++) expect(naaOgSenere(g, m).naa.length, `${g} ${m}`).toBeGreaterThan(0);
  });
});

describe('utvalget', () => {
  it('er arter som er funnet på øya, med navnet fra Artsdatabanken', () => {
    for (const u of utvalg) expect(arter.find((a) => a.latin === u.latin), u.latin).toMatchObject({ navn: u.navn, gruppe: u.gruppe });
  });
});

describe('stedene', () => {
  it('vises aldri for truede eller skjermede arter', () => {
    const skjermet = arter.filter((a) => a.rodliste || a.skjermet);
    expect(skjermet.length).toBeGreaterThan(50);
    for (const a of skjermet) expect(a.steder, a.latin).toBeUndefined();
    for (const latin of ['Vipera berus', 'Natrix natrix', 'Coronella austriaca', 'Strix aluco', 'Buteo buteo'])
      expect(arter.find((a) => a.latin === latin)?.skjermet, latin).toBe(true);
  });
  it('er avrundet til omtrent hundre meter', () => {
    for (const [lat, lng] of arter.flatMap((a) => a.steder ?? [])) {
      expect(lat * 1000).toBeCloseTo(Math.round(lat * 1000), 6);
      expect(lng * 500).toBeCloseTo(Math.round(lng * 500), 6);
    }
  });
});

describe('prikkerTil', () => {
  const art = (latin: string, gruppe: Art['gruppe'], steder: Art['steder']): Art => ({ navn: latin, latin, gruppe, antall: 1, siste: 2020, steder });
  const liste = [art('A', 'planter', [[59.15, 10.35]]), art('B', 'planter', [[59.15, 10.35], [59.16, 10.35]]), art('C', 'sopp', [[59.17, 10.35]])];
  it('slår sammen arter på samme sted i gruppen', () => {
    expect(prikkerTil({ vis: 'gruppe', gruppe: 'planter' }, liste).prikker).toEqual([
      { pos: [59.15, 10.35], antall: 2 },
      { pos: [59.16, 10.35], antall: 1 },
    ]);
  });
  it('viser bare den ene prikken man har trykket på', () => {
    expect(prikkerTil({ vis: 'alle', gruppe: 'planter', her: [59.16, 10.35] }, liste)).toMatchObject({ valgt: true, prikker: [{ antall: 1 }] });
  });
});

describe('hva artene ble brukt til før i tiden', () => {
  const tekster = Object.entries(bruk as Record<string, Bruk>);
  it('er korte tekster om arter med norsk navn, og bare de som ikke er funnet på øya har navnet her', () => {
    const funnet = new Map(arter.map((a) => [a.latin, a.navn]));
    for (const [latin, { navn, tittel, tekst, kilder }] of tekster) {
      expect(Boolean(funnet.get(latin)), latin).toBe(!navn);
      expect(tekst.length, latin).toBeLessThanOrEqual(tittel ? 600 : 260);
      for (const { url } of kilder) expect(url, latin).toMatch(/^https:\/\/(snl\.no|www\.(notteroyhistorielag|nibio)\.no)\//);
    }
  });
  it('sier at det ikke er råd når det handler om mat eller medisin', () => {
    for (const [latin, { tekst, forbehold, obs }] of tekster) {
      if (arter.find((a) => a.latin === latin)?.gruppe !== 'planter') continue;
      if (/medisin|husråd|brukt mot|\bte\b|på sår|krydder|feber|gikt/.test(tekst)) expect(forbehold || obs, latin).toBeTruthy();
    }
  });
  it('advarer mot de giftige', () => {
    for (const latin of ['Taxus baccata', 'Prunus padus', 'Frangula alnus', 'Convallaria majalis', 'Digitalis purpurea', 'Chelidonium majus', 'Tanacetum vulgare', 'Sedum acre', 'Anemone nemorosa', 'Ranunculus sceleratus', 'Ficaria verna', 'Pteridium aquilinum'])
      expect(`${forITiden(latin)?.tekst} ${forITiden(latin)?.obs} ${utvalgtArt(latin)?.tekst}`, latin).toMatch(/giftig/i);
  });
  it('sier ikke at en sopp kan spises', () => {
    for (const { latin } of arter.filter((a) => a.gruppe === 'sopp')) expect(forITiden(latin)?.tekst ?? '', latin).not.toMatch(/mat|spis|giftig/i);
  });
  it('gir arten eget kort, i gruppens farge på kartet', () => {
    const alm: Art = { navn: 'alm', latin: 'Ulmus glabra', gruppe: 'planter', antall: 1, siste: 2020, steder: [[59.15, 10.35]] };
    expect(harKort(alm)).toBe(true);
    expect(harKort({ latin: 'Carex nigra' })).toBe(false);
    expect(prikkerTil({ vis: 'art', latin: alm.latin }, [alm]).farge).toBe(prikkerTil({ vis: 'gruppe', gruppe: 'planter' }, [alm]).farge);
  });
  it('viser bare prikkene til artene i lista om før i tiden', () => {
    const p = (latin: string, sted: [number, number]): Art => ({ navn: latin, latin, gruppe: 'planter', antall: 1, siste: 2020, steder: [sted] });
    const liste = [p('Ulmus glabra', [59.15, 10.35]), p('Carex nigra', [59.16, 10.35])];
    expect(prikkerTil({ vis: 'alle', gruppe: 'planter', bareFor: true }, liste).prikker).toEqual([{ pos: [59.15, 10.35], antall: 1 }]);
  });
  it('samler kildene etter utgiver', () => {
    expect(utgivere(forITiden('Quercus robur')!.kilder).map(([u, k]) => [u, k.map((a) => a.navn)])).toEqual([
      ['Nøtterøy Historielag', ['Skutene fra Veierland']],
      ['NIBIO', ['eik']],
      ['Store norske leksikon', ['eik']],
    ]);
  });
});

describe('statusTekst', () => {
  it('sier om arten er truet eller fremmed', () => {
    const a = { navn: 'a', latin: 'A', gruppe: 'planter', antall: 1, siste: 2020 } as Art;
    expect(statusTekst({ ...a, rodliste: 'VU' })).toBe('Sårbar i Norge');
    expect(statusTekst({ ...a, fremmed: true })).toBe('Fremmed art');
    expect(statusTekst(a)).toBeNull();
  });
});

describe('utvalget', () => {
  it('har bildefilene til alle artsbildene, og ingen til overs', () => {
    const filer = Object.keys(import.meta.glob('../public/arter/*.webp')).map((f) => f.split('/').pop());
    const smaa = Object.keys(import.meta.glob('../public/arter/smaa/*.webp')).map((f) => f.split('/').pop());
    const iBruk = Object.keys(bilder).map(bildefil);
    expect([...iBruk].sort()).toEqual([...filer].sort());
    expect([...smaa].sort()).toEqual([...filer].sort());
    expect(iBruk.length).toBeGreaterThan(0);
  });

  it('har foto til alle arter med eget kort', () => {
    const medKort = [...utvalg.map((a) => a.latin), ...Object.keys(bruk)];
    expect(medKort.filter((latin) => !(latin in bilder))).toEqual([]);
  });

  it('sier hvem som tok hvert bilde, og viser bare bilder med åpen lisens', () => {
    for (const [navn, bilde] of Object.entries(bilder)) {
      expect(bilde.foto, navn).toMatch(/\S/);
      expect(Object.keys(lisensUrl), navn).toContain(bilde.lisens);
      expect(bilde.kilde, navn).toMatch(/^https:\/\/www\.gbif\.org\/occurrence\/\d+$/);
    }
  });
});
