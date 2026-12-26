// Posisjonen din, hentet én gang. Turmodus følger den selv (se brukPaTur.ts).
import type { LatLng } from './veinett';

/** Hva vi sier når posisjonen ikke kan hentes */
export function posisjonsfeil(feil: { code: number }): string {
  const AVSLATT = 1; // GeolocationPositionError.PERMISSION_DENIED
  return feil.code === AVSLATT
    ? 'Appen får ikke se posisjonen din. Skru den på i innstillingene.'
    : 'Finner ikke posisjonen din akkurat nå.';
}

/** Der du er, eller en feil med en tekst som kan vises */
export function hentPosisjon(): Promise<LatLng> {
  return new Promise((ok, feil) => {
    if (!navigator.geolocation) return feil(new Error('Nettleseren din kan ikke vise posisjon.'));
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => ok([coords.latitude, coords.longitude]),
      (f) => feil(new Error(posisjonsfeil(f))),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 },
    );
  });
}

/** Om man alt har sagt ja til å vise posisjonen, så den kan hentes uten at telefonen spør */
export async function harPosisjonstillatelse(): Promise<boolean> {
  try {
    return (await navigator.permissions.query({ name: 'geolocation' })).state === 'granted';
  } catch {
    return false;
  }
}
