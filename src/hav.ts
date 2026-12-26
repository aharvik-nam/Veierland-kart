import L from 'leaflet';
import { folgLinje, lerretlag, lesLinje, type Lerretbit, type Linje } from './lerretlag';

/**
 * Havet utenfor eventyrkartet. Kartbitene er bare så vidt bredere enn øya, så her fortsetter
 * bølgestrekene og nabokystene utover og blekner ut i papiret. Dataene lages med
 * verktoy/hav/lag_hav.py.
 */
type Havdata = {
  /** Øvre venstre hjørne og størrelse, i piksler på zoom 16. Resten av tallene er regnet herfra */
  x0: number;
  y0: number;
  b: number;
  h: number;
  /** x, y, lengde, styrke (0–99) for hver strek, sortert etter y. Grove er for de utzoomede nivåene */
  fine: number[];
  grove: number[];
  /** Styrke først, så x, y for hvert punkt */
  kyst: number[][];
};
type Kyst = Linje & { styrke: number };

const SEPIA = '102, 73, 44';
const BLEKK = '42, 31, 22';

/** Første strek med y minst lik grensen */
function forsteFra(streker: number[], y: number): number {
  let lav = 0;
  let hoy = streker.length / 4;
  while (lav < hoy) {
    const midt = (lav + hoy) >> 1;
    if (streker[midt * 4 + 1] < y) lav = midt + 1;
    else hoy = midt;
  }
  return lav * 4;
}

function tegn(bit: Lerretbit, data: Havdata, kyst: Kyst[]) {
  const { ctx, venstre, topp, side, m } = bit;
  const grov = bit.zoom <= 14;
  const streker = grov ? data.grove : data.fine;
  const bredde = grov ? 4.5 : 1.8;
  for (let i = forsteFra(streker, topp - 8); i < streker.length && streker[i + 1] < topp + side + 8; i += 4) {
    const [x, y, lengde, styrke] = [streker[i] - venstre, streker[i + 1] - topp, streker[i + 2], streker[i + 3]];
    if (x > side || x + lengde < 0) continue;
    // Spiss i endene og litt bøyd, som et pennestrøk. Bøyen er fast for hver strek
    const boy = ((((streker[i] * 7 + streker[i + 1] * 13) % 25) - 12) / 10) * bredde;
    ctx.fillStyle = `rgba(${SEPIA}, ${styrke / 100})`;
    ctx.beginPath();
    ctx.moveTo(x * m, y * m);
    ctx.quadraticCurveTo((x + lengde / 2) * m, (y + boy - bredde) * m, (x + lengde) * m, y * m);
    ctx.quadraticCurveTo((x + lengde / 2) * m, (y + boy + bredde) * m, x * m, y * m);
    ctx.fill();
  }
  ctx.lineJoin = 'round';
  ctx.lineWidth = 3.6 * m;
  for (const linje of kyst) {
    ctx.strokeStyle = `rgba(${BLEKK}, ${linje.styrke / 100})`;
    if (folgLinje(bit, linje)) ctx.stroke();
  }
}

export function leggTilHav(kart: L.Map): void {
  fetch('/hav/streker.json')
    .then((svar) => svar.json() as Promise<Havdata>)
    .then((data) => {
      if (!kart.getPane('tilePane')) return; // kartet er fjernet mens vi ventet
      const kyst = data.kyst.map(([styrke, ...punkter]) => ({ styrke, ...lesLinje(punkter) }));
      const hjorne = (x: number, y: number) => kart.unproject([data.x0 + x, data.y0 + y], 16);
      const bounds = L.latLngBounds(hjorne(0, data.h), hjorne(data.b, 0));
      // Sjøens tone er en myk flate uten detaljer, så ett lite bilde holder
      L.imageOverlay('/hav/tone.webp', bounds, { pane: 'tilePane', zIndex: 0 }).addTo(kart);
      lerretlag((bit) => tegn({ ...bit, venstre: bit.venstre - data.x0, topp: bit.topp - data.y0 }, data, kyst), { bounds, zIndex: 0 }).addTo(kart);
    })
    .catch(() => {
      // Uten havet er kartet som før, bare med smalere kant
    });
}
