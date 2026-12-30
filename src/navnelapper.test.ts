import { expect, it } from 'vitest';
import { plasserLapper, type Punkt } from './navnelapper';

const ramme = { x1: 0, y1: 0, x2: 400, y2: 400 };
const punkt = (x: number, y: number): Punkt => ({ x, y, r: 16, b: 80, h: 20 });

it('setter lappen under når det er plass', () => {
  expect(plasserLapper([punkt(200, 200)], [], ramme)).toEqual(['under']);
});

it('velger en annen side ved en markør, et hinder eller kanten', () => {
  expect(plasserLapper([punkt(200, 200), punkt(200, 240)], [], ramme)).toEqual(['over', 'under']);
  expect(plasserLapper([punkt(200, 390)], [], ramme)).toEqual(['over']);
  const rundt = [{ x1: 150, x2: 250, y1: 218, y2: 240 }, { x1: 150, x2: 250, y1: 160, y2: 183 }];
  expect(plasserLapper([punkt(200, 200)], rundt, ramme)).toEqual(['hoyre']);
});

it('beholder siden den hadde når det fortsatt er plass der', () => {
  expect(plasserLapper([{ ...punkt(200, 200), helst: 'over' }], [], ramme)).toEqual(['over']);
  expect(plasserLapper([{ ...punkt(200, 20), helst: 'over' }], [], ramme)).toEqual(['under']);
});

it('viser ikke lappen når ingen side har plass', () => {
  expect(plasserLapper([punkt(20, 200)], [{ x1: 40, x2: 400, y1: 0, y2: 400 }], ramme)).toEqual([null]);
});
