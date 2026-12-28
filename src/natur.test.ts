import { describe, expect, it } from 'vitest';
import data from './data/arter.json';
import snl from './data/snl.json';
import { forfattere, harKort, naaOgSenere, prikkerTil, statusTekst, tidTekst, utvalg, ventetid, type Art, type Artsdata } from './natur';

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

describe('sitatene fra Store norske leksikon', () => {
  it('er korte, og om arter som er funnet på øya', () => {
    const funnet = new Set(arter.map((a) => a.latin));
    for (const [latin, { sitat, url }] of Object.entries(snl.arter)) {
      expect(funnet, latin).toContain(latin);
      // Leksikonet lar oss sitere utdrag, ikke gjengi artikler
      expect(sitat.length, latin).toBeLessThanOrEqual(260);
      expect(sitat, latin).toMatch(/^(\[…\] )?[A-ZÆØÅ]/);
      expect(url).toMatch(/^https:\/\/snl\.no\//);
    }
  });
  it('sier ikke at en sopp kan spises, for forbeholdene får ikke plass', () => {
    for (const { latin } of arter.filter((a) => a.gruppe === 'sopp')) {
      expect((snl.arter as Record<string, { sitat: string }>)[latin]?.sitat ?? '', latin).not.toMatch(/matsopp|spiselig|ikke giftig/i);
    }
  });
  it('gir en plante eget kort, i plantenes farge på kartet', () => {
    const a: Art = { navn: 'alm', latin: 'Ulmus glabra', gruppe: 'planter', antall: 1, siste: 2020, steder: [[59.15, 10.35]] };
    expect(harKort(a)).toBe(false);
    expect(harKort({ ...a, snl: { sitat: 'Alm er eit tre.', url: 'https://snl.no/alm' } })).toBe(true);
    expect(prikkerTil({ vis: 'art', latin: a.latin }, [a]).farge).toBe(prikkerTil({ vis: 'gruppe', gruppe: 'planter' }, [a]).farge);
  });
  it('navngir forfatterne', () => {
    expect(forfattere(['A'])).toBe('A');
    expect(forfattere(['A', 'B', 'C'])).toBe('A, B og C');
    expect(forfattere(['A', 'B', 'C', 'D'])).toBe('A m.fl.');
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
  it('har bildefilen til alle arter som viser til et bilde', () => {
    const filer = Object.keys(import.meta.glob('../public/arter/*.webp')).map((f) => f.split('/').pop());
    const iBruk = utvalg.flatMap((a) => (a.bilde ? [a.bilde.fil] : []));
    expect([...iBruk].sort()).toEqual([...filer].sort());
    expect(iBruk.length).toBeGreaterThan(0);
  });
});
