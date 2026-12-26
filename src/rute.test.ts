import { describe, expect, it } from 'vitest';
import { erPaVeierland, kanNas, naermesteKai, ruteTil, startpunkt } from './rute';
import { apneKaier } from './ferge/ferge';
import { medId, steder, type Sted } from './steder';
import { lagGraf } from './veinett';

const kaier = apneKaier(new Date('2027-07-03'));
const [vestgarden, tangen] = kaier;

describe('ruteTil med lite veinett', () => {
  // Rett vei østover: 0 —1000 m— 1 —1000 m— 2
  const graf = lagGraf({
    nodes: [[59, 10], [59, 10.0175], [59, 10.035]],
    edges: [[0, 1, 1000], [1, 2, 1000]],
  });
  const sted: Sted = { id: 'sted', navn: 'Stedet', interesse: 'bading', beskrivelse: '', lat: 59, lng: 10.035 };

  it('går langs veien fra start til stedet, med gangtid', () => {
    const rute = ruteTil({ id: 'a', navn: 'A', lat: 59, lng: 10 }, sted, graf);
    expect(rute.meter).toBe(2000);
    expect(rute.minutter).toBe(30);
    expect(rute.linje[0]).toEqual([59, 10]);
    expect(rute.linje.at(-1)).toEqual([59, 10.035]);
    expect(rute.stopp).toEqual([{ sted, ankomst: 30, meter: 2000 }]);
  });

  it('tar med stykket fra veien til stedet', () => {
    const utenfor = { ...sted, lat: 59.0009 }; // ca. 100 m nord for veien
    expect(ruteTil({ id: 'a', navn: 'A', lat: 59, lng: 10 }, utenfor, graf).meter).toBeCloseTo(2100, -1);
  });
});

describe('ruteTil med ekte data', () => {
  it('finner veien fra fergekaien til Hvervodden', () => {
    const hvervodden = steder.find((s) => s.navn === 'Hvervodden')!;
    const rute = ruteTil(vestgarden, hvervodden);
    expect(rute.meter).toBeGreaterThan(500);
    expect(rute.meter).toBeLessThan(6000);
    expect(rute.linje.length).toBeGreaterThan(2);
  });

  it('kjenner igjen steder som ikke kan nås til fots', () => {
    expect(kanNas(steder.find((s) => s.navn === 'Hvervodden')!)).toBe(true);
    expect(steder.filter((s) => !kanNas(s)).length).toBeLessThan(5);
  });

  it('sender ingen til steder uten sti, selv om det går en sti i nærheten', () => {
    const roysa = steder.find((s) => s.navn === 'Sjøholmåsen, Gravrøys')!;
    expect(kanNas(roysa)).toBe(false);
    expect(kanNas({ ...roysa, utenSti: false })).toBe(true);
  });
});

describe('startpunkt', () => {
  const sted = steder[0];

  it('starter der man står når man er på øya', () => {
    const her = startpunkt([vestgarden.lat, vestgarden.lng + 0.001], sted);
    expect(her.id).toBe('her');
    expect(her.lng).toBeCloseTo(vestgarden.lng + 0.001);
  });

  it('starter ved nærmeste fergekai når man ikke er på øya', () => {
    expect(erPaVeierland(59.91, 10.75)).toBe(false); // Oslo
    expect(startpunkt([59.91, 10.75], sted, kaier).id).toBe('vestgarden');
    expect(startpunkt([59.13, 10.30], sted, apneKaier(new Date('2026-12-26'))).id).toBe('albykilen');
    expect(startpunkt([59.13, 10.30], sted, kaier).id).toBe('tangen'); // sørvest for øya
  });

  it('starter ved fergekaien nærmest stedet når posisjonen ikke er kjent', () => {
    expect(startpunkt(null, { ...sted, lat: tangen.lat, lng: tangen.lng }, kaier)).toEqual(tangen);
    expect(naermesteKai([vestgarden.lat, vestgarden.lng], kaier)).toEqual(vestgarden);
  });
});

describe('sted-id', () => {
  it('lages av navnet, og like navn får løpenummer', () => {
    const liste = medId([{ navn: 'Alby, Gravhaug' }, { navn: 'Åsen ved sjøen' }, { navn: 'Alby, Gravhaug' }]);
    expect(liste.map((s) => s.id)).toEqual(['alby-gravhaug', 'asen-ved-sjoen', 'alby-gravhaug-2']);
  });

  it('er unike for alle steder', () => {
    expect(new Set(steder.map((s) => s.id)).size).toBe(steder.length);
  });
});
