/** Hva vi sier når posisjonen ikke kan hentes */
export function posisjonsfeil(feil: { code: number }): string {
  const AVSLATT = 1; // GeolocationPositionError.PERMISSION_DENIED
  return feil.code === AVSLATT
    ? 'Appen får ikke se posisjonen din. Skru den på i innstillingene.'
    : 'Finner ikke posisjonen din akkurat nå.';
}
