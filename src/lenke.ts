// En planlagt tur deles som lenke: valgene ligger i adressen, f.eks.
// ?start=vestgarden&i=historie,bading&t=120&v=0  (eller start=59.15,10.34 for «min posisjon»)
// Har man valgt steder selv, ligger de i e=, f.eks. &e=veierland-kirke,hvervodden
import { erInteresseId } from './interesser';
import { fergekaier, steder, type Startpunkt } from './steder';
import type { Valg } from './planlegg';

export const TIDER = [60, 120, 180, 240];

export function tilLenke(valg: Valg): string {
  const start = fergekaier.some((f) => f.id === valg.start.id)
    ? valg.start.id
    : `${valg.start.lat.toFixed(5)},${valg.start.lng.toFixed(5)}`;
  const p = new URLSearchParams({
    start,
    i: valg.interesser.join(','),
    t: String(valg.minutter),
    v: String(valg.variant),
  });
  if (valg.egne) p.set('e', valg.egne.join(','));
  return `?${p.toString().replace(/%2C/g, ',')}`;
}

export function fraLenke(sok: string): Valg | null {
  const p = new URLSearchParams(sok);
  const interesser = (p.get('i') ?? '').split(',').filter(erInteresseId);
  const minutter = Number(p.get('t'));
  const e = p.get('e');
  const egne = e === null ? undefined : e.split(',').filter((id) => steder.some((s) => s.id === id));
  if ((!interesser.length && !egne?.length) || !TIDER.includes(minutter)) return null;

  const s = p.get('start') ?? '';
  let start: Startpunkt | undefined = fergekaier.find((f) => f.id === s);
  if (!start) {
    const [lat, lng] = s.split(',').map(Number);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    start = { id: 'posisjon', navn: 'Startpunkt', lat, lng };
  }
  const valg: Valg = { start, interesser, minutter, variant: Math.max(0, Math.floor(Number(p.get('v')) || 0)) };
  if (egne) valg.egne = egne;
  return valg;
}
