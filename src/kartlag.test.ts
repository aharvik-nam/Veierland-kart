import { describe, expect, it } from 'vitest';
import { tolkKartlag, visBareOmriss } from './kartlag';

describe('tolkKartlag', () => {
  it('viser tegnede trær, hus og navn når ingenting er lagret', () => {
    expect(tolkKartlag(null)).toEqual({ kurver: false, skog: 'traer', hus: true, navn: true, garder: false, sol: false, vind: false });
  });
  it('husker grønn skogbunn og lag som er slått av', () => {
    expect(tolkKartlag('{"skog":"gronn","navn":false}')).toEqual({ kurver: false, skog: 'gronn', hus: true, navn: false, garder: false, sol: false, vind: false });
  });
  it('forstår den gamle av/på-lagringen for trær', () => {
    expect(tolkKartlag('{"traer":false,"hus":true,"navn":true}')).toEqual({ kurver: false, skog: 'av', hus: true, navn: true, garder: false, sol: false, vind: false });
  });
  it('husker sol og vind', () => {
    expect(tolkKartlag('{"skog":"traer","sol":true,"vind":true}')).toMatchObject({ sol: true, vind: true });
  });
  it('husker høydekurver og gårdsgrenser', () => {
    expect(tolkKartlag('{"kurver":true,"garder":true}')).toMatchObject({ kurver: true, garder: true });
  });
  it('tåler ødelagt lagring', () => {
    expect(tolkKartlag('{ikke json')).toEqual({ kurver: false, skog: 'traer', hus: true, navn: true, garder: false, sol: false, vind: false });
  });
});

describe('visBareOmriss', () => {
  it('viser bare omrisset når sol eller vind er på', () => {
    const vanlig = tolkKartlag(null);
    expect(visBareOmriss(vanlig)).toBe(false);
    expect(visBareOmriss({ ...vanlig, sol: true })).toBe(true);
    expect(visBareOmriss({ ...vanlig, vind: true })).toBe(true);
  });
});
