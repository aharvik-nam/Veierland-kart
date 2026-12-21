// Arket på mobil: panelet ligger over kartet og har tre høyder. Man drar i håndtaket,
// eller trykker på det for å bytte høyde. På stor skjerm står panelet ved siden av kartet.
import { useEffect, useRef, useState, type PointerEvent } from 'react';

export type ArkHoyde = 'lav' | 'halv' | 'hoy';

const MOBIL = '(max-width: 799px)';
/** Lavt ark: håndtaket og linja med turen */
const LAV = 100;

export function brukArk() {
  const [hoyde, setHoyde] = useState<ArkHoyde>('halv');
  const [drar, setDrar] = useState<number | null>(null);
  const [mobil, setMobil] = useState(() => matchMedia(MOBIL).matches);
  const [vindu, setVindu] = useState(() => innerHeight);
  const start = useRef<{ y: number; px: number; flyttet: boolean } | null>(null);

  useEffect(() => {
    const mq = matchMedia(MOBIL);
    const oppdater = () => {
      setMobil(mq.matches);
      setVindu(innerHeight);
    };
    mq.addEventListener('change', oppdater);
    addEventListener('resize', oppdater);
    return () => {
      mq.removeEventListener('change', oppdater);
      removeEventListener('resize', oppdater);
    };
  }, []);

  const hoyder: Record<ArkHoyde, number> = { lav: LAV, halv: Math.round(vindu * 0.5), hoy: vindu - 72 };
  const px = drar ?? hoyder[hoyde];

  const handtak = {
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      start.current = { y: e.clientY, px, flyttet: false };
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      const s = start.current;
      if (!s) return;
      const dy = s.y - e.clientY;
      if (Math.abs(dy) > 5) s.flyttet = true;
      if (s.flyttet) setDrar(Math.min(hoyder.hoy, Math.max(hoyder.lav, s.px + dy)));
    },
    onPointerUp: () => {
      const s = start.current;
      start.current = null;
      if (!s) return;
      if (!s.flyttet) {
        // Et trykk går ett hakk opp, og fra toppen tilbake til midten
        setHoyde(hoyde === 'lav' ? 'halv' : hoyde === 'halv' ? 'hoy' : 'halv');
      } else if (drar !== null) {
        const naermest = (Object.keys(hoyder) as ArkHoyde[]).reduce((a, b) =>
          Math.abs(hoyder[a] - drar) < Math.abs(hoyder[b] - drar) ? a : b,
        );
        setHoyde(naermest);
      }
      setDrar(null);
    },
  };

  return {
    mobil,
    hoyde,
    /** Høyden i piksler akkurat nå, også mens man drar */
    px: mobil ? px : 0,
    drar: drar !== null,
    settHoyde: (h: ArkHoyde) => mobil && setHoyde(h),
    handtak,
  };
}
