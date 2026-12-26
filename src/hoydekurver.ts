import type L from 'leaflet';
import { folgLinje, lerretlag, lesLinje, type Lerretbit, type Linje } from './lerretlag';

/**
 * Høydekurver i stedet for de tegnede åsene: en linje for hver 5. meter, kraftigere på de hele
 * tierne, som har tall når man zoomer inn. Dataene lages med verktoy/hoydekurver.
 */
type Kurvedata = {
  /** Hjørnet, i piksler på zoom 16. Resten av tallene er regnet herfra */
  x0: number;
  y0: number;
  /** Høyde først, så x, y for hvert punkt */
  kurver: number[][];
  /** Høyde, x, y, vinkel i grader, og zoomen tallet vises fra */
  tall: [number, number, number, number, number][];
};
type Kurve = Linje & { hoyde: number };

const BRUN = '126, 78, 38';

function tegn(bit: Lerretbit, kurver: Kurve[], tall: Kurvedata['tall']) {
  const { ctx, venstre, topp, side, m, zoom } = bit;
  const punkt = m / 2 ** (zoom - 16); // ett skjermpunkt
  ctx.lineJoin = 'round';
  for (const kurve of kurver) {
    const tier = kurve.hoyde % 10 === 0;
    if (!tier && zoom < 14) continue; // langt ute er annenhver kurve nok
    ctx.strokeStyle = `rgba(${BRUN}, ${tier ? 0.85 : 0.55})`;
    ctx.lineWidth = (tier ? 1.5 : 0.9) * punkt * (zoom >= 17 ? 1.4 : zoom < 14 ? 0.7 : 1);
    if (folgLinje(bit, kurve)) ctx.stroke();
  }
  ctx.font = `600 ${12 * punkt}px 'EB Garamond', serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const [hoyde, x, y, vinkel, fraZoom] of tall) {
    if (zoom < fraZoom) continue;
    const luft = 20 / 2 ** (zoom - 16);
    if (x < venstre - luft || x > venstre + side + luft || y < topp - luft || y > topp + side + luft) continue;
    ctx.save();
    ctx.translate((x - venstre) * m, (y - topp) * m);
    ctx.rotate((vinkel * Math.PI) / 180);
    // Kurven åpner seg for tallet, som på et trykt kart
    ctx.lineWidth = 5 * punkt;
    ctx.strokeStyle = 'rgba(243, 233, 206, 0.95)';
    ctx.strokeText(String(hoyde), 0, 0);
    ctx.fillStyle = `rgb(${BRUN})`;
    ctx.fillText(String(hoyde), 0, 0);
    ctx.restore();
  }
}

/** Laget med høydekurvene. Dataene hentes første gang det vises */
export function lagHoydekurver(zIndex: number): L.GridLayer {
  let kurver: Kurve[] = [];
  let tall: Kurvedata['tall'] = [];
  let hjorne = { x0: 0, y0: 0 };
  let hentet = false;
  const lag = lerretlag((bit) => tegn({ ...bit, venstre: bit.venstre - hjorne.x0, topp: bit.topp - hjorne.y0 }, kurver, tall), { zIndex });
  lag.on('add', () => {
    if (hentet) return;
    hentet = true;
    // Skriften må være klar før tallene tegnes på lerretet
    Promise.all([fetch('/hoydekurver.json').then((svar) => svar.json() as Promise<Kurvedata>), document.fonts?.load("600 12px 'EB Garamond'")])
      .then(([data]) => {
        hjorne = data;
        kurver = data.kurver.map(([hoyde, ...punkter]) => ({ hoyde, ...lesLinje(punkter) }));
        tall = data.tall;
        lag.redraw();
      })
      .catch(() => (hentet = false)); // prøv igjen neste gang laget slås på
  });
  return lag;
}
