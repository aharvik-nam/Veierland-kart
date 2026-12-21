import { describe, expect, it } from 'vitest';
import { fortellingerLangs, type Fortelling } from './fortellinger';
import { planleggTur } from './planlegg';
import { fergekaier } from './steder';
import type { PlanlagtTur } from './planlegg';

// Rett linje østover, 2000 m (ca. 0,035 grader ved 59° N)
const tur: PlanlagtTur = { stopp: [], linje: [[59, 10], [59, 10.035]], meter: 2000, minutter: 30, mangler: [] };
const f = (navn: string, lat: number, lng: number): Fortelling => ({ navn, tekst: '', lat, lng });

describe('fortellingerLangs', () => {
  it('finner fortellinger nær ruten, i rekkefølge', () => {
    const svar = fortellingerLangs(tur, [f('Bak', 59.0005, 10.03), f('Foran', 59, 10.0035), f('Langt unna', 59.01, 10.01)]);
    expect(svar.map((u) => u.fortelling.navn)).toEqual(['Foran', 'Bak']);
    expect(svar[0].meter).toBeCloseTo(200, -1);
  });

  it('finner fortellinger langs en ekte planlagt tur', () => {
    const planlagt = planleggTur({ start: fergekaier[0], interesser: ['historie', 'bading'], minutter: 120, variant: 0 });
    const svar = fortellingerLangs(planlagt);
    expect(svar.length).toBeGreaterThan(0);
    expect(svar.every((u, i) => i === 0 || u.meter >= svar[i - 1].meter)).toBe(true);
    expect(svar.every((u) => u.meter >= 0 && u.meter <= planlagt.meter)).toBe(true);
  });
});
