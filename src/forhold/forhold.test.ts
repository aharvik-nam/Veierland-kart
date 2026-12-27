import { describe, expect, it } from 'vitest';
import { solposisjon, solnedgang } from './sol';
import { horisont, lagTerreng, lefelt, solfelt } from './terreng';
import { naermeste, retningsnavn, tolkVarsel, vindord } from './vaer';

describe('solposisjon', () => {
  it('står i sør og høyt midt på dagen ved sankthans', () => {
    // Soltid er rundt 41 minutter foran UTC på 10,35° øst
    const s = solposisjon(new Date('2026-06-21T11:19:00Z'), 59.155, 10.351);
    expect(s.asimut).toBeGreaterThan(175);
    expect(s.asimut).toBeLessThan(185);
    expect(s.hoyde).toBeCloseTo(54.3, 0);
  });
  it('er under horisonten midt på natta i desember', () => {
    expect(solposisjon(new Date('2026-12-21T00:00:00Z'), 59.155, 10.351).hoyde).toBeLessThan(-40);
  });
  it('går ned rundt halv fire ved vintersolverv', () => {
    const ned = solnedgang(new Date('2026-12-21T09:00:00Z'), 59.155, 10.351)!;
    expect(ned.getUTCHours() * 60 + ned.getUTCMinutes()).toBeGreaterThan(14 * 60 + 15);
    expect(ned.getUTCHours() * 60 + ned.getUTCMinutes()).toBeLessThan(14 * 60 + 40);
  });
});

/** Liten modell: flat bakke på 5 m (eller sjø) med en 40 m høy vegg av skog (eller fjell) i kolonne 10 */
function vegg({ fjell = false, sjo = false } = {}) {
  const ramme = { minLng: 0, minLat: 0, maxLng: 1, maxLat: 1, kol: 20, rader: 5, ruteM: 15 };
  const buf = new ArrayBuffer(ramme.kol * ramme.rader * 4);
  const o = new Uint16Array(buf, 0, 100);
  const b = new Uint16Array(buf, 200, 100);
  for (let i = 0; i < 100; i++) {
    const mur = i % 20 === 10;
    b[i] = mur ? (fjell ? 400 : 50) : sjo ? 0 : 50;
    o[i] = mur ? 400 : b[i];
  }
  return lagTerreng(buf, ramme);
}

describe('terreng', () => {
  it('ser veggen mot øst fra vestsiden', () => {
    expect(horisont(vegg(), 2, 8, 90, 300)).toBeGreaterThan(40);
    expect(horisont(vegg(), 2, 8, 270, 300)).toBeLessThan(0);
  });
  it('gir skygge bak veggen når sola står lavt i øst', () => {
    const felt = solfelt(vegg(), 90, 10);
    expect(felt[2 * 20 + 8]).toBe(0);
    expect(felt[2 * 20 + 14]).toBe(1);
  });
  it('skiller skogen fra skygge på åpen mark', () => {
    // Veggen selv er 35 m over bakken, som tett skog
    expect(solfelt(vegg(), 90, 10)[2 * 20 + 10]).toBe(2);
  });
  it('gir le bak veggen for vind fra øst, men ikke på den andre siden', () => {
    const le = lefelt(vegg({ fjell: true }), 90);
    expect(le[2 * 20 + 8]).toBe(1);
    expect(le[2 * 20 + 14]).toBe(0);
  });
  it('gir ikke le av skog på land, men på vannet utenfor', () => {
    expect(lefelt(vegg(), 90)[2 * 20 + 8]).toBe(0);
    const le = lefelt(vegg({ sjo: true }), 90);
    expect(le[2 * 20 + 8]).toBe(1);
    expect(le[2 * 20 + 14]).toBe(0);
  });
});

describe('været', () => {
  const svar = {
    properties: {
      timeseries: [
        { time: '2026-07-01T10:00:00Z', data: { instant: { details: { wind_speed: 6.2, wind_from_direction: 225, air_temperature: 18.4 } } } },
        { time: '2026-07-01T11:00:00Z', data: { instant: { details: { wind_speed: 7, wind_from_direction: 230, air_temperature: 19 } } } },
      ],
    },
  };
  it('leser vind og temperatur fra varselet', () => {
    expect(tolkVarsel(svar)[0]).toEqual({ tid: '2026-07-01T10:00:00Z', vindFra: 225, vind: 6.2, luft: 18.4 });
    expect(tolkVarsel({})).toEqual([]);
  });
  it('finner timen nærmest', () => {
    expect(naermeste(tolkVarsel(svar), new Date('2026-07-01T10:40:00Z'))?.vind).toBe(7);
  });
  it('setter ord på retning og styrke', () => {
    expect(retningsnavn(225)).toBe('sørvest');
    expect(retningsnavn(355)).toBe('nord');
    expect(vindord(6.2)).toBe('laber bris');
  });
});
