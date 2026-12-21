import { describe, expect, it } from 'vitest';
import { lagringAvBesokt, tolkBesokt } from './besokt';

describe('avhuking', () => {
  const idag = new Date(2026, 6, 14, 12);

  it('husker stedene samme dag', () => {
    const lagret = lagringAvBesokt(new Set(['krika', 'hvervodden']), idag);
    expect([...tolkBesokt(lagret, new Date(2026, 6, 14, 18))]).toEqual(['krika', 'hvervodden']);
  });

  it('glemmer dem neste dag', () => {
    const lagret = lagringAvBesokt(new Set(['krika']), idag);
    expect(tolkBesokt(lagret, new Date(2026, 6, 15, 9)).size).toBe(0);
  });

  it('tåler tom og ødelagt lagring', () => {
    expect(tolkBesokt(null, idag).size).toBe(0);
    expect(tolkBesokt('{ikke json', idag).size).toBe(0);
    expect(tolkBesokt(JSON.stringify({ dag: '2026-07-14', steder: 'krika' }), idag).size).toBe(0);
    expect([...tolkBesokt(JSON.stringify({ dag: '2026-07-14', steder: ['krika', 3] }), idag)]).toEqual(['krika']);
  });
});
