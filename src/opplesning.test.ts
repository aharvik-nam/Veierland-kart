import { afterEach, describe, expect, it, vi } from 'vitest';
import { lesOpp, norskStemme, opplesningstekst } from './opplesning';

const stemme = (lang: string, name = lang) => ({ lang, name }) as SpeechSynthesisVoice;

describe('opplesning', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('velger bokmål foran annen norsk og nynorsk', () => {
    expect(norskStemme([stemme('en-US'), stemme('nn-NO'), stemme('nb-NO')])?.lang).toBe('nb-NO');
    expect(norskStemme([stemme('nn-NO'), stemme('no_NO')])?.lang).toBe('no_NO');
    expect(norskStemme([stemme('nn-NO')])?.lang).toBe('nn-NO');
    expect(norskStemme([stemme('en-GB'), stemme('sv-SE')])).toBeNull();
  });

  it('leser navnet og så teksten, uten linjeskift', () => {
    expect(opplesningstekst({ navn: 'Krika', tekst: 'Vrå, vinkel.\n\nNevnt på 1500-tallet.', lat: 0, lng: 0 })).toBe(
      'Krika. Vrå, vinkel. Nevnt på 1500-tallet.',
    );
  });

  it('avbryter det som leses, og leser på norsk', () => {
    const lest: { text: string; lang: string; voice: SpeechSynthesisVoice | null }[] = [];
    const cancel = vi.fn();
    vi.stubGlobal('SpeechSynthesisUtterance', class {
      lang = '';
      rate = 1;
      voice: SpeechSynthesisVoice | null = null;
      constructor(public text: string) {}
    });
    vi.stubGlobal('speechSynthesis', { cancel, speak: (u: (typeof lest)[0]) => lest.push(u), getVoices: () => [stemme('nb-NO', 'Nora')] });
    lesOpp('Hei');
    expect(cancel).toHaveBeenCalled();
    expect(lest).toHaveLength(1);
    expect(lest[0]).toMatchObject({ text: 'Hei', lang: 'nb-NO' });
    expect(lest[0].voice?.name).toBe('Nora');
  });

  it('gjør ingenting der nettleseren ikke kan lese opp', () => {
    expect(() => lesOpp('Hei')).not.toThrow();
  });
});
