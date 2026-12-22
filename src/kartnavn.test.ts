import { describe, expect, it } from 'vitest';
import { kartnavn, synligeNavn } from './kartnavn';

describe('stedsnavn på kartet', () => {
  it('viser bare fjordene og de største grendene når hele øya er i bildet', () => {
    const navn = synligeNavn(13.5).map((n) => n.navn);
    expect(navn).toEqual(['Tønsbergfjorden', 'Tjømekjæla', 'Vestgården', 'Tangen', 'Oslebakke']);
  });

  it('viser alle navnene når man har zoomet helt inn', () => {
    expect(synligeNavn(17)).toHaveLength(kartnavn.length);
  });

  it('ingen navn under zoom 13', () => {
    expect(synligeNavn(12.5)).toEqual([]);
  });
});
