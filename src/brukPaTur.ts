// På tur-modus: følger posisjonen din mens du går ruten, og viser
// fortellingene av seg selv når du kommer forbi dem.
import { useCallback, useEffect, useRef, useState } from 'react';
import { statusPaTur, type TurStatus } from './paTur';
import type { Rute } from './rute';
import type { Underveis } from './fortellinger';
import { avstand, type LatLng } from './veinett';
import { posisjonsfeil } from './posisjon';

export type PaTur = {
  pos: LatLng | null;
  status: TurStatus | null;
  /** Indeks i fortellingene underveis som vises nå, ellers null */
  fortelling: number | null;
  feil: string;
};

export function brukPaTur(rute: Rute | null, underveis: Underveis[]) {
  const [paTur, setPaTur] = useState<PaTur | null>(null);
  const vaktRef = useRef<number | null>(null);
  const vakenRef = useRef<{ release: () => Promise<void> } | null>(null);
  const meterRef = useRef(0);
  const vistRef = useRef(new Set<number>());

  const avslutt = useCallback(() => {
    if (vaktRef.current !== null) navigator.geolocation.clearWatch(vaktRef.current);
    vaktRef.current = null;
    vakenRef.current?.release().catch(() => {});
    vakenRef.current = null;
    setPaTur(null);
  }, []);

  /** Start turen. `alleredeVist` er fortellinger som ikke skal dukke opp på nytt når turen fortsetter */
  const start = (alleredeVist: number[] = []) => {
    if (!rute) return;
    if (!navigator.geolocation) {
      setPaTur({ pos: null, status: null, fortelling: null, feil: 'Nettleseren din kan ikke vise posisjon.' });
      return;
    }
    avslutt();
    meterRef.current = 0;
    vistRef.current = new Set(alleredeVist);
    setPaTur({ pos: null, status: null, fortelling: null, feil: '' });

    // Hold skjermen våken mens man går, der nettleseren støtter det
    const wakeLock = (navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } }).wakeLock;
    wakeLock?.request('screen').then((l) => (vakenRef.current = l)).catch(() => {});

    vaktRef.current = navigator.geolocation.watchPosition(
      ({ coords }) => {
        const pos: LatLng = [coords.latitude, coords.longitude];
        const status = statusPaTur(rute, underveis, pos, meterRef.current);
        meterRef.current = Math.max(meterRef.current, status.meter);
        // Den nærmeste av fortellingene man ikke har sett ennå
        const ny = status.naer
          .filter((i) => !vistRef.current.has(i))
          .sort((x, y) => avstandTil(underveis[x], pos) - avstandTil(underveis[y], pos))[0];
        if (ny !== undefined) {
          vistRef.current.add(ny);
          navigator.vibrate?.(200);
        }
        setPaTur((forrige) => ({
          pos,
          status,
          fortelling: ny ?? forrige?.fortelling ?? null,
          feil: '',
        }));
      },
      (feil) => setPaTur((forrige) => forrige && { ...forrige, feil: posisjonsfeil(feil) }),
      { enableHighAccuracy: true, maximumAge: 5000 },
    );
  };

  const lukkFortelling = useCallback(() => setPaTur((f) => f && { ...f, fortelling: null }), []);

  // Avslutt når turen endres, og når appen lukkes
  useEffect(() => avslutt, [rute, avslutt]);

  return { paTur, start, avslutt, lukkFortelling };
}

function avstandTil(u: Underveis, pos: LatLng) {
  return avstand(pos, [u.fortelling.lat, u.fortelling.lng]);
}
