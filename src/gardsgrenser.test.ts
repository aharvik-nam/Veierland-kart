import { describe, expect, it } from 'vitest';
import data from './data/gardsgrenser.json';
import fortellinger from './data/fortellinger.json';
import kartnavn from './data/kartnavn.json';

describe('gårdsgrensene', () => {
  it('skiller de fem gårdene, og hver av dem finnes som stedsnavn', () => {
    expect(data.garder.map((g) => g.navn).sort()).toEqual(['Alby', 'Krika', 'Oslebakke', 'Tangen', 'Vestgården']);
    for (const { navn } of data.garder) {
      expect(kartnavn.some((n) => n.navn === navn), navn).toBe(true);
      expect(fortellinger.some((f) => f.navn === navn), navn).toBe(true);
    }
  });
  it('møtes i de to punktene der tre gårder grenser til hverandre', () => {
    const ender = data.linjer.flatMap((l) => [l.slice(0, 2).join(), l.slice(-2).join()]);
    const antall = [...new Set(ender)].map((e) => ender.filter((x) => x === e).length);
    expect(data.linjer).toHaveLength(6);
    expect(antall.filter((n) => n === 3)).toHaveLength(2);
  });
});
