import { describe, expect, it } from 'vitest';
import { fortellinger, fortellingerLangs, type Fortelling } from './fortellinger';
import { kanNas, ruteTil, type Rute } from './rute';
import { apneKaier } from './ferge/ferge';
import { steder } from './steder';

// Rett linje østover, 2000 m (ca. 0,035 grader ved 59° N)
const tur: Rute = { stopp: [], linje: [[59, 10], [59, 10.035]], meter: 2000, minutter: 30 };
const f = (navn: string, lat: number, lng: number): Fortelling => ({ navn, tekst: '', lat, lng });

describe('fortellingerLangs', () => {
  it('finner fortellinger nær ruten, i rekkefølge', () => {
    const svar = fortellingerLangs(tur, [f('Bak', 59.0005, 10.03), f('Foran', 59, 10.0035), f('Langt unna', 59.01, 10.01)]);
    expect(svar.map((u) => u.fortelling.navn)).toEqual(['Foran', 'Bak']);
    expect(svar[0].meter).toBeCloseTo(200, -1);
  });

  it('finner fortellinger langs en ekte rute', () => {
    const rute = ruteTil(apneKaier(new Date('2027-07-03'))[0], steder.find((s) => s.navn === 'Vervodden')!);
    const svar = fortellingerLangs(rute);
    expect(svar.length).toBeGreaterThan(0);
    expect(svar.every((u, i) => i === 0 || u.meter >= svar[i - 1].meter)).toBe(true);
    expect(svar.every((u) => u.meter >= 0 && u.meter <= rute.meter)).toBe(true);
  });

  it('forteller om skutene når man går til Oslebakke, Tangen og Alby', () => {
    const [kai] = apneKaier(new Date('2027-07-03'));
    for (const navn of ['Skipsverftet på Oslebakke', 'Skuta som ble kapret', 'Briggen «Atalie Marie»']) {
      const sted = steder.find((s) => s.navn === navn)!;
      expect(kanNas(sted)).toBe(true);
      expect(fortellingerLangs(ruteTil(kai, sted)).map((u) => u.fortelling.navn)).toContain(navn);
    }
    expect(new Set(fortellinger.map((x) => x.navn)).size).toBe(fortellinger.length);
  });

  it('forteller om telefonkiosken og Lokalet ved Vellet, og gjestgiveriet på Oslebakke', () => {
    const [kai] = apneKaier(new Date('2027-07-03'));
    const navnTil = (navn: string) => fortellingerLangs(ruteTil(kai, steder.find((s) => s.navn === navn)!)).map((u) => u.fortelling.navn);
    expect(navnTil('Veierland vel (grendehus)')).toEqual(expect.arrayContaining(['Telefonkiosken ved Vellet', 'Lokalet på Skolebakken']));
    expect(navnTil('Skipsverftet på Oslebakke')).toContain('Gjestgiveriet på Oslebakke');
  });

  it('forteller om Bjørneboes hus på vei til kirken, men sender ingen til huset', () => {
    const vestgarden = apneKaier(new Date('2027-07-03')).find((k) => k.navn.startsWith('Vestgården'))!;
    const tilKirken = ruteTil(vestgarden, steder.find((s) => s.navn === 'Veierland kirke')!);
    expect(fortellingerLangs(tilKirken).map((u) => u.fortelling.navn)).toContain('Bjørneboes hus');
    expect(kanNas(steder.find((s) => s.navn === 'Bjørneboes hus')!)).toBe(false);
  });
});
