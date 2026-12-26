// Ruten man går, huskes resten av dagen. Telefonen lukker ofte siden når den ligger i lomma;
// da er ruten der fortsatt når man tar den fram igjen.
import { kaisteder } from './ferge/ferge';
import { steder, type Sted, type Startpunkt } from './steder';

export type LagretRute = {
  mal: Sted;
  fra: Startpunkt;
  /** Om man var på tur da siden ble lukket */
  paTur: boolean;
};

const NOKKEL = 'veierland-rute';
const dag = (na: Date) => na.toLocaleDateString('sv-SE'); // ÅÅÅÅ-MM-DD

export const lagringAvRute = (r: LagretRute, na = new Date()) =>
  JSON.stringify({ dag: dag(na), mal: r.mal.id, fra: r.fra, paTur: r.paTur });

/** Ruten fra lagringen, eller null når den er fra en annen dag, ødelagt eller stedet er borte */
export function tolkRute(lagret: string | null, na = new Date()): LagretRute | null {
  if (!lagret) return null;
  try {
    const v = JSON.parse(lagret) as { dag?: unknown; mal?: unknown; fra?: Partial<Startpunkt>; paTur?: unknown };
    const mal = [...steder, ...kaisteder].find((s) => s.id === v.mal);
    const { id, navn, lat, lng } = v.fra ?? {};
    if (v.dag !== dag(na) || !mal || typeof id !== 'string' || typeof navn !== 'string') return null;
    if (typeof lat !== 'number' || typeof lng !== 'number') return null;
    return { mal, fra: { id, navn, lat, lng }, paTur: v.paTur === true };
  } catch {
    return null;
  }
}

export function lesRute(): LagretRute | null {
  try {
    return tolkRute(localStorage.getItem(NOKKEL));
  } catch {
    return null;
  }
}

export function lagreRute(rute: LagretRute | null): void {
  try {
    if (rute) localStorage.setItem(NOKKEL, lagringAvRute(rute));
    else localStorage.removeItem(NOKKEL);
  } catch {
    // Privat nettleservindu e.l.: ruten huskes bare til siden lukkes
  }
}
