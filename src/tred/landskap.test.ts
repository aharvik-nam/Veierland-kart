import { describe, expect, it } from 'vitest';
import { TERRENG_RAMME, type Terreng } from '../forhold/terreng';
import { BREDDE, lagHoyde, langsBakken, LENGDE, OVERDREVET, punkterPaOya, RAMME, samleMerker, TIL_TERRENG, tilLatLng, tilMeter } from './landskap';

const terreng = (hoyde: number): Terreng => {
  const n = TERRENG_RAMME.kol * TERRENG_RAMME.rader;
  return { ...TERRENG_RAMME, overflate: new Uint16Array(n), bakke: new Uint16Array(n).fill(hoyde) };
};

describe('landskap', () => {
  it('legger hjørnene av kartet i hjørnene av landskapet', () => {
    const nv = tilMeter([RAMME.nord, RAMME.vest]);
    expect(nv.x).toBeCloseTo(-BREDDE / 2);
    expect(nv.z).toBeCloseTo(-LENGDE / 2);
    // Øya er lengre fra nord til sør enn den er bred
    expect(BREDDE).toBeCloseTo(2814, -1);
    expect(LENGDE).toBeCloseTo(4698, -1);
  });

  it('finner tilbake til samme sted', () => {
    const { x, z } = tilMeter([59.1505, 10.346]);
    const [lat, lng] = tilLatLng(x, z);
    expect(lat).toBeCloseTo(59.1505, 6);
    expect(lng).toBeCloseTo(10.346, 6);
  });

  it('gir overdreven høyde på øya, og flatt i kanten av kartet', () => {
    const hoyde = lagHoyde(terreng(200));
    expect(hoyde(0, 0)).toBeCloseTo(20 * OVERDREVET, 1);
    expect(hoyde(-BREDDE / 2 + 1, 0)).toBe(0);
  });

  it('finner land på øya, og ingenting når alt er sjø', () => {
    expect(punkterPaOya(lagHoyde(terreng(200))).length).toBeGreaterThan(300);
    expect(punkterPaOya(lagHoyde(terreng(0)))).toEqual([]);
  });

  it('setter punkter tett langs ruten, med start og mål', () => {
    const linje = langsBakken([[59.15, 10.35], [59.151, 10.35]], 12);
    expect(linje.length).toBeGreaterThan(8);
    for (let i = 1; i < linje.length; i++) expect(Math.hypot(linje[i].x - linje[i - 1].x, linje[i].z - linje[i - 1].z)).toBeLessThanOrEqual(12.01);
    expect(linje[linje.length - 1]).toEqual(tilMeter([59.151, 10.35]));
  });
});

describe('samleMerker', () => {
  it('slår sammen merker som dekker hverandre, under det første', () => {
    const merker = [{ id: 'kai', x: 100, y: 100, r: 18 }, { id: 'kirke', x: 110, y: 100, r: 16 }, { id: 'strand', x: 300, y: 100, r: 16 }];
    expect([...samleMerker(merker)]).toEqual([['kai', ['kai', 'kirke']], ['strand', ['strand']]]);
  });
});

describe('fargene for sol og vind i 3D', () => {
  it('ligger på samme sted som på det flate kartet, på noen få meter nær', () => {
    const { minLng, maxLng, minLat, maxLat } = TERRENG_RAMME;
    for (const [lat, lng] of [[59.1379, 10.3361], [59.1535, 10.3526], [59.1688, 10.3702]] as const) {
      const { x, z } = tilMeter([lat, lng]);
      const u = (x / BREDDE + 0.5) * TIL_TERRENG[0] + TIL_TERRENG[2];
      const v = (0.5 - z / LENGDE) * TIL_TERRENG[1] + TIL_TERRENG[3];
      expect(Math.abs(u - (lng - minLng) / (maxLng - minLng)) * 5130).toBeLessThan(5);
      expect(Math.abs(v - (lat - minLat) / (maxLat - minLat)) * 10020).toBeLessThan(5);
    }
  });
});
