// Friluftskartet, flyfotoet, det historiske kartet og omrisset til 3D-visningen: kartbitene over øya hentes fra
// de samme stedene som på det flate kartet, og settes sammen til ett bilde i samme utsnitt som det tegnede.
import { flisadresse, KARTKILDER, type AnnetKart } from '../kartkilder';
import { RAMME } from './landskap';

/** Skarpt nok til å gå nær, uten å hente mer enn det tegnede kartet veier (rundt 5 MB) */
const ZOOM = 16;
const BIT = 256;
/** Mangler flere biter enn dette, er det nettet det er noe galt med */
const FLEST_HULL = 0.1;

const xVed = (lng: number, z: number) => ((lng + 180) / 360) * 2 ** z * BIT;
const yVed = (lat: number, z: number) => ((1 - Math.asinh(Math.tan((lat * Math.PI) / 180)) / Math.PI) / 2) * 2 ** z * BIT;

/** Bitene som dekker utsnittet, og hvor på bildet hver av dem skal ligge */
export function biterOver(z: number) {
  const [vest, nord] = [xVed(RAMME.vest, z), yVed(RAMME.nord, z)];
  const [ost, sor] = [xVed(RAMME.ost, z), yVed(RAMME.sor, z)];
  const biter: { x: number; y: number; venstre: number; topp: number }[] = [];
  for (let x = Math.floor(vest / BIT); x * BIT < ost; x++)
    for (let y = Math.floor(nord / BIT); y * BIT < sor; y++) biter.push({ x, y, venstre: x * BIT - vest, topp: y * BIT - nord });
  return { bredde: Math.round(ost - vest), hoyde: Math.round(sor - nord), biter };
}

function hentBit(adresse: string): Promise<HTMLImageElement> {
  return new Promise((ferdig, feilet) => {
    const bilde = new Image();
    // Bildet skal brukes i WebGL, så det må hentes med tillatelse fra den andre siden
    bilde.crossOrigin = 'anonymous';
    bilde.onload = () => ferdig(bilde);
    bilde.onerror = () => feilet(new Error('Fikk ikke hentet kartet'));
    bilde.src = adresse;
  });
}

export async function hentKartbilde(kart: AnnetKart | 'omriss'): Promise<HTMLCanvasElement> {
  const z = Math.min(ZOOM, KARTKILDER[kart].skarpestZoom);
  const { bredde, hoyde, biter } = biterOver(z);
  const lerret = document.createElement('canvas');
  lerret.width = bredde;
  lerret.height = hoyde;
  const penn = lerret.getContext('2d')!;
  penn.fillStyle = '#f2e6c9';
  penn.fillRect(0, 0, bredde, hoyde);
  let hull = 0;
  await Promise.all(
    biter.map(async ({ x, y, venstre, topp }) => {
      try {
        penn.drawImage(await hentBit(flisadresse(kart, z, x, y)), Math.round(venstre), Math.round(topp), BIT, BIT);
      } catch {
        hull++;
      }
    }),
  );
  if (hull > biter.length * FLEST_HULL) throw new Error('Fikk ikke hentet kartet');
  return lerret;
}
