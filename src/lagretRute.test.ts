import { describe, expect, it } from 'vitest';
import { lagringAvRute, tolkRute, type LagretRute } from './lagretRute';
import { steder } from './steder';

const na = new Date('2026-07-03T12:00:00');
const rute: LagretRute = {
  mal: steder.find((s) => s.navn === 'Hvervodden')!,
  fra: { id: 'her', navn: 'Der du står', lat: 59.16, lng: 10.35 },
  paTur: true,
};

describe('lagret rute', () => {
  it('er den samme når den leses igjen samme dag', () => {
    expect(tolkRute(lagringAvRute(rute, na), new Date('2026-07-03T18:00:00'))).toEqual(rute);
  });

  it('glemmes neste dag', () => {
    expect(tolkRute(lagringAvRute(rute, na), new Date('2026-07-04T08:00:00'))).toBeNull();
  });

  it('tåler tom og ødelagt lagring, og steder som er borte', () => {
    for (const s of [null, '', '{', '{}', 'null']) expect(tolkRute(s, na)).toBeNull();
    expect(tolkRute(lagringAvRute({ ...rute, mal: { ...rute.mal, id: 'borte' } }, na), na)).toBeNull();
    expect(tolkRute(lagringAvRute(rute, na).replace('59.16', '"x"'), na)).toBeNull();
  });
});
