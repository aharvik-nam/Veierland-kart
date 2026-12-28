import L from 'leaflet';
import data from './data/gardsgrenser.json';
import { folgLinje, lerretlag, lesLinje, type Lerretbit } from './lerretlag';

/**
 * De fem gamle gårdene: grensene mellom dem, tegnet som på gamle kart med strek og prikk over et
 * bredt fargestrøk, og navnet midt på hver gård. Dataene lages med verktoy/gardsgrenser.
 */
const linjer = data.linjer.map(lesLinje);

/** Gårdene har sitt eget navn i dette laget, så grendenavnet på kartet kan vike */
export const gardsnavn = new Set(data.garder.map((g) => g.navn));

function tegn(bit: Lerretbit) {
  const { ctx, m, zoom } = bit;
  const punkt = (m / 2 ** (zoom - 16)) * (zoom >= 16 ? 1.25 : 1); // ett skjermpunkt, litt grovere helt inne
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const strek = (farge: string, bredde: number, monster: number[] = []) => {
    ctx.strokeStyle = farge;
    ctx.lineWidth = bredde * punkt;
    ctx.setLineDash(monster.map((l) => l * punkt));
    for (const linje of linjer) if (folgLinje(bit, linje)) ctx.stroke();
  };
  strek('rgba(168, 50, 28, 0.3)', 10);
  strek('rgba(243, 233, 206, 0.9)', 4.5);
  strek('rgb(42, 31, 22)', 2.1, [9, 5, 0.1, 5]);
}

/** Laget med grensene og gårdsnavnene. Navnene ligger i en egen rute, så de vises også når stedsnavnene er slått av */
export function lagGardsgrenser(zIndex: number, rute: string): L.LayerGroup {
  const { x0, y0 } = data;
  const grenser = lerretlag((bit) => tegn({ ...bit, venstre: bit.venstre - x0, topp: bit.topp - y0 }), { zIndex });
  const navn = data.garder.map((g) => {
    const html = document.createElement('div');
    html.className = 'kartnavn kartnavn-gard';
    html.textContent = g.navn;
    return L.marker([g.lat, g.lng], { icon: L.divIcon({ html, className: 'kartnavn-anker', iconSize: [0, 0] }), pane: rute, interactive: false, keyboard: false });
  });
  return L.layerGroup([grenser, ...navn]);
}
