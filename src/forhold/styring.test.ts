import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { lagForhold, type Forholdsinfo, type Tegner } from './forhold';
import { TERRENG_RAMME } from './terreng';

const tid = new Date('2026-06-20T17:30:00Z');
const varsel = { properties: { timeseries: [{ time: tid.toISOString(), data: { instant: { details: { wind_from_direction: 225, wind_speed: 7, air_temperature: 19 } } } }] } };
let harVaer = true;
const ferdig = () => new Promise((ok) => setTimeout(ok, 20));

function rigg() {
  const tegnet: string[] = [];
  const info: Forholdsinfo[] = [];
  const tegner: Tegner = {
    sol: (vis) => void tegnet.push(vis ? `sol ${vis.tid.toISOString().slice(11, 16)}` : 'uten sol'),
    vind: (vis) => void tegnet.push(vis ? `vind ${vis.fra} ${vis.ms}` : 'uten vind'),
  };
  return { tegnet, info, forhold: lagForhold(tegner, (i) => void info.push(i)) };
}

describe('styringen av sol og vind, felles for flatt kart og 3D', () => {
  beforeEach(() => {
    harVaer = true;
    vi.stubGlobal('fetch', async (adresse: string) =>
      adresse.includes('api.met.no')
        ? { ok: harVaer, json: async () => varsel }
        : { ok: true, arrayBuffer: async () => new ArrayBuffer(TERRENG_RAMME.kol * TERRENG_RAMME.rader * 4) },
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  it('tegner for tidspunktet som er valgt, og sier når sola går ned', async () => {
    const { tegnet, info, forhold } = rigg();
    forhold.settTid(tid);
    forhold.settSol(true);
    forhold.settVind(true);
    await ferdig();
    expect(tegnet).toContain('sol 17:30');
    expect(tegnet).toContain('vind 225 7');
    expect(info[info.length - 1].linjer[0]).toMatch(/^Sola går ned/);
  });

  it('tegner ikke det som er slått av mens det ble hentet', async () => {
    const { tegnet, forhold } = rigg();
    forhold.settSol(true);
    forhold.settVind(true);
    forhold.settSol(false);
    forhold.settVind(false);
    await ferdig();
    expect(tegnet.filter((t) => !t.startsWith('uten'))).toEqual([]);
  });

  it('er stille når visningen er lukket', async () => {
    const { tegnet, info, forhold } = rigg();
    forhold.settSol(true);
    forhold.settVind(true);
    const for_ = info.length;
    forhold.fjern();
    await ferdig();
    expect(tegnet).toEqual([]);
    expect(info.length).toBe(for_);
  });

  it('sier fra når været mangler', async () => {
    harVaer = false;
    const { tegnet, info, forhold } = rigg();
    forhold.settTid(tid);
    forhold.settVind(true);
    await ferdig();
    expect(tegnet.some((t) => t.startsWith('vind'))).toBe(false);
    expect(info[info.length - 1].feil).toMatch(/Uten været/);
  });
});
