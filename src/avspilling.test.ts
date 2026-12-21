import { describe, expect, it } from 'vitest';
import { GANG_SEKUNDER, PAUSE_SEKUNDER, posisjonEtter, punktLangs, varighet } from './avspilling';
import type { PlanlagtTur } from './planlegg';
import type { Sted } from './steder';

const sted: Sted = { navn: 'Midt', interesse: 'bading', beskrivelse: '', lat: 59, lng: 10.0175 };
// 1000 m ut til et badested og 1000 m tilbake: 15 min, 30 min bading, 15 min
const tur: PlanlagtTur = {
  stopp: [{ sted, ankomst: 15, meter: 1000, opphold: 30 }],
  linje: [[59, 10], [59, 10.0175], [59, 10]],
  meter: 2000,
  minutter: 60,
  mangler: [],
};

describe('posisjonEtter', () => {
  it('starter ved start', () => {
    expect(posisjonEtter(tur, 0)).toMatchObject({ pos: [59, 10], minutt: 0, meter: 0, stopp: null, ferdig: false });
  });

  it('går halvveis til stoppet', () => {
    const p = posisjonEtter(tur, GANG_SEKUNDER / 4);
    expect(p).toMatchObject({ meter: 500, stopp: null });
    expect([7, 8]).toContain(p.minutt); // 7,5 min
    expect(p.pos[1]).toBeCloseTo(10.00875, 4);
  });

  it('står ved stoppet under pausen, og klokka går med oppholdet', () => {
    const p = posisjonEtter(tur, GANG_SEKUNDER / 2 + PAUSE_SEKUNDER / 2);
    expect(p).toMatchObject({ minutt: 30, meter: 1000, stopp: 0 });
  });

  it('går videre etter pausen', () => {
    const p = posisjonEtter(tur, GANG_SEKUNDER / 2 + PAUSE_SEKUNDER + GANG_SEKUNDER / 4);
    expect(p).toMatchObject({ minutt: 53, meter: 1500, stopp: null });
  });

  it('er ferdig ved start igjen', () => {
    const p = posisjonEtter(tur, varighet(tur) + 5);
    expect(p).toMatchObject({ pos: [59, 10], minutt: 60, meter: 2000, ferdig: true });
  });
});

describe('punktLangs', () => {
  it('finner punktet en andel ut langs linjen', () => {
    expect(punktLangs([[59, 10], [59, 10.02]], 0.5)[1]).toBeCloseTo(10.01, 6);
    expect(punktLangs([[59, 10], [59, 10.02]], 2)).toEqual([59, 10.02]);
  });
});
