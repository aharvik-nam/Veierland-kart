import { describe, expect, it } from 'vitest';
import { flisadresse } from '../kartkilder';
import { biterOver } from './kartbilde';

describe('kartbildet til 3D', () => {
  it('dekker hele utsnittet med biter, i samme form som det tegnede kartet', () => {
    const { bredde, hoyde, biter } = biterOver(16);
    // grunn.webp er 4595 × 7671 piksler på zoom 17
    expect(Math.abs(bredde * 2 - 4595)).toBeLessThan(3);
    expect(Math.abs(hoyde * 2 - 7671)).toBeLessThan(3);
    expect(biter.length).toBe(135);
    expect(Math.min(...biter.map((b) => b.venstre))).toBeLessThanOrEqual(0);
    expect(Math.max(...biter.map((b) => b.topp + 256))).toBeGreaterThanOrEqual(hoyde);
  });

  it('spør etter samme sted i alle kartene', () => {
    expect(flisadresse('friluft', 16, 34648, 19098)).toMatch(/\/16\/19098\/34648\.png$/);
    expect(flisadresse('flyfoto', 16, 34648, 19098)).toMatch(/\/16\/19098\/34648$/);
    // WMS spør med hjørnene i meter i stedet for nummeret på biten
    const boks = new URL(flisadresse('historisk', 1, 1, 0)).searchParams.get('bbox')!.split(',').map(Number);
    expect(boks[0]).toBeCloseTo(0);
    expect(boks[1]).toBeCloseTo(0);
    expect(boks[2]).toBeCloseTo(20037508.34, 1);
    expect(boks[3]).toBeCloseTo(20037508.34, 1);
  });
});
