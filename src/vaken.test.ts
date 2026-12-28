import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { holdVaken } from './vaken';

type Las = { released: boolean; release: () => Promise<void> };
let laser: Las[];
let side: EventTarget & { visibilityState: string };
const vakne = () => laser.filter((l) => !l.released).length;
const ventPaLas = () => new Promise((r) => setTimeout(r));

/** Som i nettleseren: låsen slippes når siden skjules, og kan ikke hentes før den vises igjen */
const vis = (synlig: boolean) => {
  side.visibilityState = synlig ? 'visible' : 'hidden';
  if (!synlig) laser.forEach((l) => (l.released = true));
  side.dispatchEvent(new Event('visibilitychange'));
};

beforeEach(() => {
  laser = [];
  side = Object.assign(new EventTarget(), { visibilityState: 'visible' });
  vi.stubGlobal('document', side);
  vi.stubGlobal('navigator', {
    wakeLock: {
      request: async () => {
        if (side.visibilityState !== 'visible') throw new Error('NotAllowedError');
        const las: Las = { released: false, release: async () => void (las.released = true) };
        laser.push(las);
        return las;
      },
    },
  });
});
afterEach(() => vi.unstubAllGlobals());

test('holder skjermen våken til turen er slutt', async () => {
  const slipp = holdVaken();
  await ventPaLas();
  expect(vakne()).toBe(1);
  slipp();
  expect(vakne()).toBe(0);
});

test('holder skjermen våken igjen etter at man har vært i en annen app', async () => {
  const slipp = holdVaken();
  await ventPaLas();
  for (let i = 0; i < 2; i++) {
    vis(false);
    await ventPaLas();
    expect(vakne()).toBe(0);
    vis(true);
    await ventPaLas();
    expect(vakne()).toBe(1);
  }
  slipp();
  expect(vakne()).toBe(0);
});

test('lar skjermen sovne når turen er slutt, også om låsen kommer for sent', async () => {
  holdVaken()();
  await ventPaLas();
  vis(false);
  vis(true);
  await ventPaLas();
  expect(vakne()).toBe(0);
});

test('holder bare én lås om gangen', async () => {
  const slipp = holdVaken();
  vis(true);
  await ventPaLas();
  expect(vakne()).toBe(1);
  slipp();
  expect(vakne()).toBe(0);
});

test('gjør ingenting der nettleseren ikke støtter det', () => {
  vi.stubGlobal('navigator', {});
  expect(() => holdVaken()()).not.toThrow();
});
