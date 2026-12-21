import { describe, expect, it } from 'vitest';
import { statusPaTur } from './paTur';
import type { PlanlagtTur } from './planlegg';
import type { Sted } from './steder';

// Ca. 1000 m østover til et badested, og samme vei tilbake
const ost = 10.0175;
const sted: Sted = { id: 'sted', navn: 'Badestedet', interesse: 'bading', beskrivelse: '', lat: 59, lng: ost };
const tur: PlanlagtTur = {
  stopp: [{ sted, ankomst: 15, meter: 1000, opphold: 30 }],
  linje: [[59, 10], [59, ost], [59, 10]],
  meter: 2000,
  minutter: 60,
  mangler: [],
};
const fortelling = { navn: 'Hverven', tekst: 'Her ble det bygget skuter.', lat: 59.0003, lng: 10.00875 };
const underveis = [{ fortelling, meter: 500 }];

describe('statusPaTur', () => {
  it('vet hvor langt man har kommet og hva som er neste stopp', () => {
    const s = statusPaTur(tur, underveis, [59, 10.0035]);
    expect(s.meter).toBeCloseTo(200, -1);
    expect(s.nesteStopp).toBe(0);
    expect(s.igjen).toBeCloseTo(800, -1);
    expect(s.minutterIgjen).toBe(12);
    expect(s.vedStopp).toBeNull();
    expect(s.naer).toEqual([]);
  });

  it('viser fortellingen når man er nær den', () => {
    expect(statusPaTur(tur, underveis, [59, 10.0085]).naer).toEqual([0]);
  });

  it('viser også fortellinger litt unna ruten når man passerer dem', () => {
    const unna = [{ fortelling: { ...fortelling, lat: 59.001 }, meter: 500 }]; // ca. 110 m nord for ruten
    expect(statusPaTur(tur, unna, [59, 10.0083]).naer).toEqual([]); // før stedet
    expect(statusPaTur(tur, unna, [59, 10.0095]).naer).toEqual([0]); // like etter
  });

  it('kjenner igjen at man står ved et stopp', () => {
    const s = statusPaTur(tur, underveis, [59, ost]);
    expect(s.vedStopp).toBe(0);
    expect(s.nesteStopp).toBeNull();
  });

  it('regner med at man er på vei tilbake når man har vært ved stoppet', () => {
    // Samme sted som i første test, men man har allerede gått til badestedet
    const s = statusPaTur(tur, underveis, [59, 10.0035], 1100);
    expect(s.meter).toBeCloseTo(1800, -1);
    expect(s.nesteStopp).toBeNull();
    expect(s.igjen).toBeCloseTo(200, -1);
  });

  it('sier fra når man er langt fra ruten', () => {
    expect(statusPaTur(tur, underveis, [59.01, 10.01]).avvik).toBeGreaterThan(1000);
  });
});
