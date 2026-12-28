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

  it('har alle navnene fra det kontrollerte navnekartet, med samme skrivemåte', () => {
    const alle = new Set(kartnavn.map((n) => n.navn));
    const kart =
      'Jutodden,Sperrabakken,Albykilen,Kjølholmen,Vestgården,Alby,Veierland kirke,Sjøholmåsen,Løkka,Guttormhuset,Rustan,Skolen,Dynås,Brentås,Praten,Vellet,Båsløkka,Krika,Rønningen,Nordre Tangen,Tangen,Brekke,Kongshavn,Søndre Tangen,Vervodden,Krikakilen,Tangenkilen,Vervekilen,Oslebakke,Oslebakkholmene,Taraldkilen,Verven,Breibukt,Brydeholmen,Djupkil,Pikeskjær,Leirekil,Korsholmen';
    expect(kart.split(',').filter((n) => !alle.has(n))).toEqual([]);
    expect(alle.size).toBe(kartnavn.length);
  });

  it('ingen navn under zoom 13', () => {
    expect(synligeNavn(12.5)).toEqual([]);
  });
});
