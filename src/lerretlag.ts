import L from 'leaflet';

/** Én kartbit å tegne på: hjørnet og siden i piksler på zoom 16, og m skjermpiksler per slik piksel */
export type Lerretbit = { ctx: CanvasRenderingContext2D; venstre: number; topp: number; side: number; m: number; zoom: number };

/** Et kartlag appen tegner selv, bit for bit, så strekene er skarpe på alle zoomnivåer og skjermer */
export function lerretlag(tegn: (bit: Lerretbit) => void, valg: L.GridLayerOptions): L.GridLayer {
  const Lag = L.GridLayer.extend({
    createTile(this: L.GridLayer, { x, y, z }: L.Coords) {
      const lerret = document.createElement('canvas');
      const tetthet = Math.min(3, window.devicePixelRatio || 1);
      const flis = this.getTileSize().x;
      lerret.width = lerret.height = flis * tetthet;
      const skala = 2 ** (z - 16);
      const ctx = lerret.getContext('2d');
      if (ctx) tegn({ ctx, venstre: (x * flis) / skala, topp: (y * flis) / skala, side: flis / skala, m: skala * tetthet, zoom: z });
      return lerret;
    },
  }) as unknown as new (valg: L.GridLayerOptions) => L.GridLayer;
  return new Lag({ minZoom: 12, maxZoom: 18, ...valg });
}

/** En linje (x, y, x, y …) med ytterkantene sine, så bare det som er i kartbiten tegnes */
export type Linje = { punkter: number[]; fraX: number; tilX: number; fraY: number; tilY: number };

export function lesLinje(punkter: number[]): Linje {
  const x = punkter.filter((_, i) => i % 2 === 0);
  const y = punkter.filter((_, i) => i % 2 === 1);
  return { punkter, fraX: Math.min(...x), tilX: Math.max(...x), fraY: Math.min(...y), tilY: Math.max(...y) };
}

/** Legg linja i lerretets sti som en myk kurve. Usann hvis den ligger utenfor kartbiten */
export function folgLinje({ ctx, venstre, topp, side, m }: Lerretbit, { punkter: p, fraX, tilX, fraY, tilY }: Linje): boolean {
  if (tilX < venstre - 8 || fraX > venstre + side + 8 || tilY < topp - 8 || fraY > topp + side + 8) return false;
  const n = p.length;
  ctx.beginPath();
  ctx.moveTo((p[0] - venstre) * m, (p[1] - topp) * m);
  // Kurver mellom midtpunktene, så linja er rund også helt innzoomet
  for (let i = 2; i < n - 2; i += 2) {
    ctx.quadraticCurveTo((p[i] - venstre) * m, (p[i + 1] - topp) * m, ((p[i] + p[i + 2]) / 2 - venstre) * m, ((p[i + 1] + p[i + 3]) / 2 - topp) * m);
  }
  ctx.lineTo((p[n - 2] - venstre) * m, (p[n - 1] - topp) * m);
  return true;
}
