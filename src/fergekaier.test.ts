import { describe, expect, it } from 'vitest';
import { apneKaier } from './fergekaier';
import { erPaVeierland } from './rute';

const kaier = (dag: string) => apneKaier(new Date(dag)).map((k) => k.id);

describe('apneKaier', () => {
  it('er Vestgården og Tangen til vanlig', () => {
    expect(kaier('2026-07-03T12:00:00+02:00')).toEqual(['vestgarden', 'tangen']);
    expect(kaier('2027-04-16T12:00:00+02:00')).toEqual(['vestgarden', 'tangen']);
  });

  it('er bare Albykilen mens M/F Humla går dit, til og med siste dag', () => {
    expect(kaier('2026-11-22T23:30:00+01:00')).toEqual(['vestgarden', 'tangen']);
    expect(kaier('2026-11-23T00:30:00+01:00')).toEqual(['albykilen']);
    expect(kaier('2026-12-26T12:00:00+01:00')).toEqual(['albykilen']);
    expect(kaier('2027-04-15T23:30:00+02:00')).toEqual(['albykilen']);
  });

  it('ligger ved veinettet', () => {
    for (const dag of ['2026-07-03', '2026-12-26'])
      for (const k of apneKaier(new Date(dag))) expect(erPaVeierland(k.lat, k.lng)).toBe(true);
  });
});
