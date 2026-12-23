import { describe, expect, it } from 'vitest';
import { tolkKartlag } from './kartlag';

describe('tolkKartlag', () => {
  it('har alle lag på når ingenting er lagret', () => {
    expect(tolkKartlag(null)).toEqual({ traer: true, hus: true, navn: true });
  });
  it('husker lag som er slått av', () => {
    expect(tolkKartlag('{"traer":false,"navn":false}')).toEqual({ traer: false, hus: true, navn: false });
  });
  it('tåler ødelagt lagring', () => {
    expect(tolkKartlag('{ikke json')).toEqual({ traer: true, hus: true, navn: true });
  });
});
