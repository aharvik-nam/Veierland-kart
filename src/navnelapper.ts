// Navnelapper på markørene: hvor hver lapp får plass uten å dekke andre markører, lapper eller
// navn i kartet. Den prøver under, over, til høyre og til venstre; får den ikke plass, vises den ikke.
export type Boks = { x1: number; y1: number; x2: number; y2: number };
export type Side = 'under' | 'over' | 'hoyre' | 'venstre';
/** Midten av en markør, radien, og størrelsen på lappen. Helst: siden som prøves først */
export type Punkt = { x: number; y: number; r: number; b: number; h: number; helst?: Side | null };

const SIDER: Side[] = ['under', 'over', 'hoyre', 'venstre'];
/** Luft mellom markøren og lappen; samme som i style.css */
export const LUFT = 3;

function lapp({ x, y, r, b, h }: Punkt, side: Side): Boks {
  if (side === 'under') return { x1: x - b / 2, x2: x + b / 2, y1: y + r + LUFT, y2: y + r + LUFT + h };
  if (side === 'over') return { x1: x - b / 2, x2: x + b / 2, y1: y - r - LUFT - h, y2: y - r - LUFT };
  if (side === 'hoyre') return { x1: x + r + LUFT, x2: x + r + LUFT + b, y1: y - h / 2, y2: y + h / 2 };
  return { x1: x - r - LUFT - b, x2: x - r - LUFT, y1: y - h / 2, y2: y + h / 2 };
}

const krysser = (a: Boks, b: Boks) => a.x1 < b.x2 && a.x2 > b.x1 && a.y1 < b.y2 && a.y2 > b.y1;
const inni = (a: Boks, b: Boks) => a.x1 >= b.x1 && a.x2 <= b.x2 && a.y1 >= b.y1 && a.y2 <= b.y2;

/** Siden hver lapp skal stå på, eller null når den ikke får plass. De første i lista velger først */
export function plasserLapper(punkter: Punkt[], hindre: Boks[], ramme: Boks): (Side | null)[] {
  const markorer = punkter.map((p) => ({ x1: p.x - p.r, x2: p.x + p.r, y1: p.y - p.r, y2: p.y + p.r }));
  const opptatt = [...hindre, ...markorer];
  return punkter.map((p) => {
    const side = (p.helst ? [p.helst, ...SIDER] : SIDER).find((s) => {
      const boks = lapp(p, s);
      return inni(boks, ramme) && !opptatt.some((o) => krysser(boks, o));
    });
    if (!side) return null;
    opptatt.push(lapp(p, side));
    return side;
  });
}
