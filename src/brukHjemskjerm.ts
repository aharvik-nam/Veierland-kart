// Tips om å legge appen på hjemskjermen, så den åpnes i fullskjerm som en vanlig app.
// Android (Chrome) har en egen dialog vi kan åpne; på iPhone må man bruke Del-menyen i Safari.
import { useEffect, useState } from 'react';

type Installering = Event & { prompt: () => Promise<void> };

const NOKKEL = 'veierland-hjemskjerm-skjult';

export function brukHjemskjerm() {
  const [installering, setInstallering] = useState<Installering | null>(null);
  const [skjult, setSkjult] = useState(() => {
    try {
      return localStorage.getItem(NOKKEL) === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const fang = (e: Event) => {
      e.preventDefault();
      setInstallering(e as Installering);
    };
    addEventListener('beforeinstallprompt', fang);
    return () => removeEventListener('beforeinstallprompt', fang);
  }, []);

  const frittstaende =
    matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
  const iphone = /iphone|ipad|ipod/i.test(navigator.userAgent);

  const skjul = () => {
    setSkjult(true);
    try {
      localStorage.setItem(NOKKEL, '1');
    } catch {
      // Uten lagring dukker tipset opp igjen neste gang, og det er greit
    }
  };

  return {
    /** Vis tipset: ikke allerede på hjemskjermen, ikke avvist, og telefonen kan det */
    vis: !frittstaende && !skjult && (installering !== null || iphone),
    /** Android: åpne telefonens egen dialog. Null på iPhone. */
    installer: installering
      ? async () => {
          await installering.prompt();
          setInstallering(null);
        }
      : null,
    skjul,
  };
}
