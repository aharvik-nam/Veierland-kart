import { describe, expect, it } from 'vitest';
import { planleggTur, erPaVeierland, kanNas, type Valg } from './planlegg';
import { fergekaier, medId, steder, type Sted } from './steder';
import { lagGraf } from './veinett';

const vestgarden = fergekaier[0];
const valg = (v: Partial<Valg>): Valg => ({ start: vestgarden, interesser: ['historie'], minutter: 120, variant: 0, ...v });

describe('planleggTur med ekte data', () => {
  it('holder seg innenfor tiden og tar med hver valgt interesse', () => {
    const tur = planleggTur(valg({ interesser: ['historie', 'bading', 'mat'], minutter: 180 }));
    expect(tur.minutter).toBeLessThanOrEqual(180);
    expect(tur.mangler).toEqual([]);
    const fikk = new Set(tur.stopp.map((s) => s.sted.interesse));
    expect(fikk).toEqual(new Set(['historie', 'bading', 'mat']));
  });

  it('tar bare med steder fra valgte interesser', () => {
    const tur = planleggTur(valg({ interesser: ['bading'], minutter: 240 }));
    expect(tur.stopp.length).toBeGreaterThan(0);
    expect(tur.stopp.every((s) => s.sted.interesse === 'bading')).toBe(true);
  });

  it('er en rundtur: linjen starter og slutter ved startpunktet', () => {
    const tur = planleggTur(valg({}));
    expect(tur.linje[0]).toEqual([vestgarden.lat, vestgarden.lng]);
    const [lat, lng] = tur.linje.at(-1)!;
    expect(Math.abs(lat - vestgarden.lat)).toBeLessThan(0.002);
    expect(Math.abs(lng - vestgarden.lng)).toBeLessThan(0.002);
  });

  it('sier fra om interesser det ikke ble tid til', () => {
    const tur = planleggTur(valg({ interesser: ['mat', 'bading', 'historie', 'havn'], minutter: 60 }));
    expect(tur.minutter).toBeLessThanOrEqual(60);
    expect(tur.mangler.length).toBeGreaterThan(0);
  });

  it('gir samme tur for samme valg', () => {
    const a = planleggTur(valg({ interesser: ['historie', 'havn'] }));
    const b = planleggTur(valg({ interesser: ['historie', 'havn'] }));
    expect(a).toEqual(b);
  });

  it('gir et annet forslag for en annen variant', () => {
    const navn = (v: number) => planleggTur(valg({ minutter: 90, variant: v })).stopp.map((s) => s.sted.navn).join();
    const forslag = new Set([0, 1, 2, 3, 4, 5].map(navn));
    expect(forslag.size).toBeGreaterThan(1);
  });

  it('kjenner igjen posisjoner på og utenfor øya', () => {
    expect(erPaVeierland(vestgarden.lat, vestgarden.lng)).toBe(true);
    expect(erPaVeierland(59.91, 10.75)).toBe(false); // Oslo
  });
});

describe('planleggTur med lite veinett', () => {
  // Rett vei østover: 0 —1000 m— 1 —1000 m— 2
  const graf = lagGraf({
    nodes: [[59, 10], [59, 10.0175], [59, 10.035]],
    edges: [[0, 1, 1000], [1, 2, 1000]],
  });
  const sted = (navn: string, lng: number, interesse: Sted['interesse'] = 'historie'): Sted => ({
    id: navn.toLowerCase(), navn, interesse, beskrivelse: '', lat: 59, lng,
  });
  const start = { id: 's', navn: 'Start', lat: 59, lng: 10 };

  it('regner gangtid og opphold riktig', () => {
    // 1000 m fram og tilbake = 30 min gange + 5 min opphold
    const tur = planleggTur({ start, interesser: ['historie'], minutter: 60, variant: 0 }, [sted('Midt', 10.0175)], graf);
    expect(tur.meter).toBe(2000);
    expect(tur.minutter).toBe(35);
    expect(tur.stopp).toEqual([{ sted: sted('Midt', 10.0175), ankomst: 15, meter: 1000, opphold: 5 }]);
  });

  it('dropper steder langt fra sti', () => {
    const holme = { ...sted('Holme', 10.0175), lat: 59.01 };
    const tur = planleggTur({ start, interesser: ['historie'], minutter: 120, variant: 0 }, [holme], graf);
    expect(tur.stopp).toEqual([]);
    expect(tur.mangler).toEqual(['historie']);
  });

  it('velger det som rekkes når ikke alt får plass', () => {
    const tur = planleggTur(
      { start, interesser: ['historie'], minutter: 40, variant: 0 },
      [sted('Nær', 10.0175), sted('Langt', 10.035)],
      graf,
    );
    expect(tur.stopp.map((s) => s.sted.navn)).toEqual(['Nær']);
  });

  it('velger anbefalte steder foran nærmere når tiden rekker', () => {
    const steder = [sted('Nær', 10.0175, 'bading'), { ...sted('Anbefalt', 10.035, 'bading'), anbefalt: true }];
    // Anbefalt: 4000 m (60 min) + 30 min bading = 90 min, og begge får ikke plass på 100 min
    const lang = planleggTur({ start, interesser: ['bading'], minutter: 100, variant: 0 }, steder, graf);
    expect(lang.stopp.map((s) => s.sted.navn)).toEqual(['Anbefalt']);
    // På 1 t rekkes bare det nære
    const kort = planleggTur({ start, interesser: ['bading'], minutter: 60, variant: 0 }, steder, graf);
    expect(kort.stopp.map((s) => s.sted.navn)).toEqual(['Nær']);
  });
});

describe('egne steder', () => {
  const id = (navn: string) => steder.find((s) => s.navn === navn)!.id;

  it('besøker akkurat de valgte stedene, uansett interesser og tid', () => {
    const egne = [id('Hvervodden'), id('Jutodden'), id('Veierland kirke')];
    const tur = planleggTur(valg({ interesser: [], minutter: 60, egne }));
    expect(new Set(tur.stopp.map((s) => s.sted.id))).toEqual(new Set(egne));
    expect(tur.minutter).toBeGreaterThan(60);
    expect(tur.mangler).toEqual([]);
  });

  it('velger en fornuftig rekkefølge', () => {
    // Fra Vestgården: Jutodden (nord) og kirken før Hvervodden helt i sør, eller omvendt
    const tur = planleggTur(valg({ interesser: [], egne: [id('Hvervodden'), id('Jutodden'), id('Veierland kirke')] }));
    expect(tur.stopp[1].sted.navn).not.toBe('Jutodden');
  });

  it('kjenner igjen steder som ikke kan nås til fots', () => {
    expect(kanNas(steder.find((s) => s.navn === 'Hvervodden')!)).toBe(true);
    expect(steder.filter((s) => !kanNas(s)).length).toBeLessThan(5);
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
