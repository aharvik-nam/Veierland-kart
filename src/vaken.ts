// Holder skjermen våken i nettleseren. Nettleseren slipper låsen hver gang siden blir
// skjult, for eksempel når man tar et bilde underveis, så den må hentes på nytt etterpå.

/** Holder skjermen våken til funksjonen den svarer med, kalles. Gjør ingenting der nettleseren ikke støtter det */
export function holdVaken(): () => void {
  let las: WakeLockSentinel | null = null;
  let ferdig = false;

  const hent = () => {
    if (document.visibilityState !== 'visible') return;
    navigator.wakeLock
      ?.request('screen')
      .then((ny) => {
        // Turen kan være avsluttet, eller en annen lås ha kommet først, mens vi ventet
        if (ferdig || (las && !las.released)) return ny.release();
        las = ny;
      })
      .catch(() => {});
  };

  hent();
  document.addEventListener('visibilitychange', hent);
  return () => {
    ferdig = true;
    document.removeEventListener('visibilitychange', hent);
    las?.release().catch(() => {});
  };
}
