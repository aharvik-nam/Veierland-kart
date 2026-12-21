import { describe, expect, it } from 'vitest';
import { tilLenke, fraLenke } from './lenke';
import { fergekaier } from './steder';
import type { Valg } from './planlegg';

const valg = (v: Partial<Valg>): Valg => ({ start: fergekaier[0], interesser: ['historie'], minutter: 120, variant: 0, ...v });

describe('delelenke', () => {
  it('gir tilbake samme valg', () => {
    const v = valg({ interesser: ['bading', 'mat'], minutter: 180, variant: 2 });
    expect(tilLenke(v)).toBe('?start=vestgarden&i=bading,mat&t=180&v=2');
    expect(fraLenke(tilLenke(v))).toEqual(v);
  });

  it('husker «min posisjon» som koordinater', () => {
    const v = valg({ start: { id: 'posisjon', navn: 'Startpunkt', lat: 59.155, lng: 10.345 } });
    expect(fraLenke(tilLenke(v))).toEqual(v);
  });

  it('husker egne steder, også uten interesser', () => {
    const v = valg({ interesser: [], egne: ['hvervodden', 'jutodden'] });
    expect(tilLenke(v)).toBe('?start=vestgarden&i=&t=120&v=0&e=hvervodden,jutodden');
    expect(fraLenke(tilLenke(v))).toEqual(v);
  });

  it('hopper over ukjente steder i lenken', () => {
    expect(fraLenke('?start=vestgarden&i=bading&t=120&e=finnes-ikke,hvervodden')?.egne).toEqual(['hvervodden']);
  });

  it('avviser ugyldige lenker', () => {
    expect(fraLenke('')).toBeNull();
    expect(fraLenke('?start=vestgarden&i=ski&t=120')).toBeNull();
    expect(fraLenke('?start=vestgarden&i=bading&t=999')).toBeNull();
  });
});
