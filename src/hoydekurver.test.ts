import { expect, it } from 'vitest';
import data from '../public/hoydekurver.json';

it('har kurver for hver 5. meter, og tall bare på de hele tierne', () => {
  const nivaer = [...new Set(data.kurver.map((k) => k[0]))].sort((a, b) => a - b);
  expect(nivaer).toEqual([5, 10, 15, 20, 25, 30, 35, 40, 45, 50]);
  expect(data.kurver.every((k) => k.length >= 5 && k.length % 2 === 1)).toBe(true);
  expect(data.tall.every(([hoyde]) => hoyde % 10 === 0)).toBe(true);
});
