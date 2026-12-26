import { describe, expect, it } from 'vitest';
import { erPaVeierland } from '../rute';
import { apneKaier, gaarTilEngo, hjem, naa, omTekst, sisteHjem, tilOya } from './ferge';
import { tolkRutedata } from './rutedata';

const kl = (s: string) => naa(new Date(s));
const sommer = kl('2027-07-03T10:40:00+02:00'); // lørdag
const romjul = kl('2026-12-26T11:20:00+01:00'); // lørdag, bare Albykilen

describe('naa', () => {
  it('er norsk tid, sommer og vinter', () => {
    expect(kl('2026-12-31T23:30:00Z')).toEqual({ dato: '2027-01-01', min: 30 });
    expect(kl('2027-07-03T08:40:00Z')).toEqual({ dato: '2027-07-03', min: 640 });
  });
});

describe('apneKaier', () => {
  const kaier = (dag: string) => apneKaier(new Date(dag)).map((k) => k.id);

  it('er Vestgården og Tangen til vanlig, og bare Albykilen mens M/F Humla går dit', () => {
    expect(kaier('2027-07-03T12:00:00+02:00')).toEqual(['vestgarden', 'tangen']);
    expect(kaier('2026-12-26T12:00:00+01:00')).toEqual(['albykilen']);
    expect(kaier('2027-04-15T23:30:00+02:00')).toEqual(['albykilen']);
    expect(kaier('2027-04-16T00:30:00+02:00')).toEqual(['vestgarden', 'tangen']);
  });

  it('gir samme liste hele dagen, og kaiene ligger ved veinettet', () => {
    const a = apneKaier(new Date('2026-12-26T08:00:00+01:00'));
    expect(apneKaier(new Date('2026-12-26T20:00:00+01:00'))).toBe(a);
    for (const k of [...a, ...apneKaier(new Date('2027-07-03'))]) expect(erPaVeierland(k.lat, k.lng)).toBe(true);
  });
});

describe('avganger', () => {
  it('til øya: én avgang med alle kaiene den går til', () => {
    const [forst] = tilOya('tenvik', sommer, 3);
    expect(forst).toMatchObject({ tid: '11:00', om: 20, dag: '', bestilles: false });
    expect(forst.til).toEqual([{ kai: 'vestgarden', tid: '11:10' }, { kai: 'tangen', tid: '11:30' }]);
    expect(gaarTilEngo(sommer)).toBe(true);
  });

  it('i vinter: Tenvik–Albykilen, uten Engø', () => {
    expect(tilOya('tenvik', romjul, 3).map((a) => a.tid)).toEqual(['12:00', '13:00', '15:00']);
    expect(tilOya('tenvik', romjul, 1)[0].til).toEqual([{ kai: 'albykilen', tid: '12:10' }]);
    expect(gaarTilEngo(romjul)).toBe(false);
    expect(tilOya('engo', romjul, 3)).toEqual([]);
  });

  it('hjem: bare fra den kaien man spør om', () => {
    expect(hjem('tenvik', romjul, 2)[0]).toMatchObject({ fra: 'albykilen', tid: '12:10', til: [{ kai: 'tenvik', tid: '12:20' }] });
    expect(new Set(hjem('tenvik', sommer, 4, 'tangen').map((a) => a.fra))).toEqual(new Set(['tangen']));
  });

  it('går over til neste dag når dagens ferger er gått', () => {
    const [a] = tilOya('tenvik', kl('2026-12-25T21:00:00+01:00'), 1); // 1. juledag: siste 18:00
    expect(a).toMatchObject({ tid: '08:30', dag: 'i morgen' });
  });

  it('tar bort bestillingsturer når fristen er ute', () => {
    const tider = (n: string) => hjem('tenvik', kl(n), 1).map((a) => [a.tid, a.dag, a.bestilles]);
    expect(tider('2026-12-28T17:30:00+01:00')).toEqual([['19:10', '', false]]);
    expect(hjem('tenvik', kl('2026-12-28T17:30:00+01:00'), 2)[1]).toMatchObject({ tid: '20:10', bestilles: true });
    expect(tider('2026-12-28T19:30:00+01:00')).toEqual([['06:10', 'i morgen', false]]);
  });
});

describe('sisteHjem', () => {
  it('er siste ferge uten bestilling, til den har gått', () => {
    expect(sisteHjem('tenvik', romjul)).toEqual({ tid: '18:25', fra: 'albykilen' });
    expect(sisteHjem('tenvik', kl('2026-12-26T18:30:00+01:00'))).toBeNull();
    expect(sisteHjem('tenvik', romjul, '2027-01-01')).toEqual({ tid: '17:10', fra: 'albykilen' });
  });
});

describe('tekst og format', () => {
  it('sier når den går', () => {
    expect([0, 20, 60, 65].map((om) => omTekst({ om, dag: '' }))).toEqual(['går nå', 'om 20 min', 'om 1 t', 'om 1 t 5 min']);
    expect(omTekst({ om: 900, dag: 'i morgen' })).toBe('i morgen');
  });

  it('godtar ikke ukjent format', () => {
    for (const s of [null, '', '{}', 'null', '{"version":2}', '{"version":1,"generated":"x","periods":[]}']) expect(tolkRutedata(s)).toBeNull();
  });
});
