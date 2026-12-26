import { expect, it } from 'vitest';
import data from '../public/hav/streker.json';

it('har strekene sortert etter y, for appen leter seg fram til dem i den rekkefølgen', () => {
  for (const streker of [data.fine, data.grove]) {
    const y = streker.filter((_, i) => i % 4 === 1);
    expect(y.length * 4).toBe(streker.length);
    expect(y).toEqual([...y].sort((a, b) => a - b));
  }
});
