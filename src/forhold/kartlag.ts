// Sol og vind tegnet på eventyrkartet. Begge er lerreter over kartbitene som tegnes på nytt
// i skjermens oppløsning når kartet flyttes, så strekene har samme tykkelse på alle zoomnivåer.
//  - Sol: skygge er en kjølig blågrå vannfarge med lett indigoskravur, sol på åpen mark en varm gyllen tone.
//  - Vind: korte, bølgende vindstreker driver over kartet i vindretningen og stilner i le.
import L from 'leaflet';
import { erSjo, lefelt, rute, solfelt, type Terreng } from './terreng';
import { solposisjon } from './sol';

const BLEKK = 'rgba(42, 31, 22, ';
const SOLTONE = [240, 180, 60];
/** Le: varm, lys rosa oker, som et lunt sted i solveggen */
const LETONE = [206, 118, 74];
const SKYGGETONE = [62, 78, 118];
/** Hvor sterk skyggen under trekronene er, mot skygge på åpen mark */
const SKOGSKYGGE = 0.55;

/** Lerret over kartet, plassert i kartets koordinater og tegnet på nytt når det flyttes */
abstract class Skjermlerret extends L.Layer {
  protected lerret = document.createElement('canvas');
  protected kart: L.Map | null = null;

  onAdd(kart: L.Map) {
    this.kart = kart;
    this.lerret.className = 'forhold-lerret leaflet-zoom-hide';
    kart.getPane('overlayPane')!.appendChild(this.lerret);
    kart.on('moveend zoomend resize', this.plasser, this);
    this.plasser();
    return this;
  }

  onRemove(kart: L.Map) {
    kart.off('moveend zoomend resize', this.plasser, this);
    this.lerret.remove();
    this.kart = null;
    return this;
  }

  protected plasser() {
    const kart = this.kart;
    if (!kart) return;
    const str = kart.getSize();
    const pr = Math.min(2, window.devicePixelRatio || 1);
    this.lerret.width = str.x * pr;
    this.lerret.height = str.y * pr;
    this.lerret.style.width = `${str.x}px`;
    this.lerret.style.height = `${str.y}px`;
    L.DomUtil.setPosition(this.lerret, kart.containerPointToLayerPoint([0, 0]));
    this.tegn();
  }

  /** Terrengmodellens ytterkant i skjermpunkter */
  protected rammePaSkjerm(g: Terreng) {
    const kart = this.kart!;
    const no = kart.latLngToContainerPoint([g.maxLat, g.minLng]);
    const so = kart.latLngToContainerPoint([g.minLat, g.maxLng]);
    return { x: no.x, y: no.y, b: so.x - no.x, h: so.y - no.y };
  }

  protected abstract tegn(): void;
}

/** Ganger rutene opp og glatter dem, så kantene blir myke i stedet for 15 m store firkanter */
const OPP = 3;
function glatt(felt: Float32Array, kol: number, rader: number): Float32Array {
  const b = kol * OPP;
  const h = rader * OPP;
  let a = new Float32Array(b * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < b; x++) a[y * b + x] = felt[((y / OPP) | 0) * kol + ((x / OPP) | 0)];
  // to omganger boksglatting, vannrett og loddrett, gir nesten en gaussisk kant
  const r = 2;
  for (let omgang = 0; omgang < 2; omgang++) {
    const t = new Float32Array(b * h);
    for (let y = 0; y < h; y++) {
      let sum = 0;
      for (let x = -r; x <= r; x++) sum += a[y * b + Math.min(b - 1, Math.max(0, x))];
      for (let x = 0; x < b; x++) {
        t[y * b + x] = sum / (2 * r + 1);
        sum += a[y * b + Math.min(b - 1, x + r + 1)] - a[y * b + Math.max(0, x - r)];
      }
    }
    const u = new Float32Array(b * h);
    for (let x = 0; x < b; x++) {
      let sum = 0;
      for (let y = -r; y <= r; y++) sum += t[Math.min(h - 1, Math.max(0, y)) * b + x];
      for (let y = 0; y < h; y++) {
        u[y * b + x] = sum / (2 * r + 1);
        sum += t[Math.min(h - 1, y + r + 1) * b + x] - t[Math.max(0, y - r) * b + x];
      }
    }
    a = u;
  }
  return a;
}

/** En glattet maske fra et felt, til å strekke ut over kartet */
function maske(g: Terreng, verdi: (i: number) => number, farge: number[]): HTMLCanvasElement {
  const felt = new Float32Array(g.kol * g.rader);
  for (let i = 0; i < felt.length; i++) felt[i] = verdi(i);
  const a = glatt(felt, g.kol, g.rader);
  const c = document.createElement('canvas');
  c.width = g.kol * OPP;
  c.height = g.rader * OPP;
  const ctx = c.getContext('2d')!;
  const bilde = ctx.createImageData(c.width, c.height);
  for (let i = 0; i < a.length; i++) {
    if (a[i] <= 0.004) continue;
    bilde.data[i * 4] = farge[0];
    bilde.data[i * 4 + 1] = farge[1];
    bilde.data[i * 4 + 2] = farge[2];
    bilde.data[i * 4 + 3] = Math.round(255 * Math.min(1, a[i]));
  }
  ctx.putImageData(bilde, 0, 0);
  return c;
}

export class Sollag extends Skjermlerret {
  private skygge: HTMLCanvasElement | null = null;
  private sol: HTMLCanvasElement | null = null;
  private skog: HTMLCanvasElement | null = null;
  private skravur = document.createElement('canvas');

  constructor(private terreng: Terreng) {
    super();
  }

  /** Regner ut sol og skygge for et tidspunkt */
  settTid(tid: Date) {
    const g = this.terreng;
    const midt = solposisjon(tid, (g.minLat + g.maxLat) / 2, (g.minLng + g.maxLng) / 2);
    const felt = solfelt(g, midt.asimut, midt.hoyde);
    this.skygge = maske(g, (i) => (felt[i] === 0 ? 1 : 0), SKYGGETONE);
    // Under trekronene er det skygge, men kartet viser bare omrisset uten trær når sola er på:
    // skogen får en svakere skyggefarge uten skravur, så den skiller seg fra skygge på åpen mark
    this.skog = maske(g, (i) => (felt[i] === 2 ? SKOGSKYGGE : 0), SKYGGETONE);
    // Lav sol gir svakere gyllen tone
    const styrke = Math.min(1, Math.max(0, midt.hoyde / 20)) * 0.42;
    this.sol = maske(g, (i) => (felt[i] === 1 ? styrke : 0), SOLTONE);
    this.tegn();
  }

  protected tegn() {
    const kart = this.kart;
    if (!kart || !this.skygge || !this.sol || !this.skog) return;
    const pr = this.lerret.width / kart.getSize().x;
    const ctx = this.lerret.getContext('2d')!;
    ctx.setTransform(pr, 0, 0, pr, 0, 0);
    ctx.clearRect(0, 0, this.lerret.width, this.lerret.height);
    const { x, y, b, h } = this.rammePaSkjerm(this.terreng);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(this.sol, x, y, b, h);
    // Skyggen som vannfarge
    ctx.globalAlpha = 0.3;
    ctx.drawImage(this.skygge, x, y, b, h);
    ctx.drawImage(this.skog, x, y, b, h);
    ctx.globalAlpha = 1;

    // Skravur: skrå indigostreker oppå vannfargen, bare der det er skygge
    const s = this.skravur;
    s.width = this.lerret.width;
    s.height = this.lerret.height;
    const sk = s.getContext('2d')!;
    sk.setTransform(pr, 0, 0, pr, 0, 0);
    sk.imageSmoothingEnabled = true;
    sk.imageSmoothingQuality = 'high';
    sk.drawImage(this.skygge, x, y, b, h);
    sk.globalCompositeOperation = 'source-in';
    const str = kart.getSize();
    // Strekene følger kartet når det flyttes, så de ikke ser ut til å gli
    const opphav = kart.latLngToContainerPoint([this.terreng.maxLat, this.terreng.minLng]);
    const avstand = 5.5;
    sk.strokeStyle = 'rgba(47, 74, 125, 0.5)';
    sk.lineWidth = 1;
    sk.lineCap = 'round';
    sk.beginPath();
    const start = Math.floor((-str.y - (opphav.x + opphav.y)) / avstand) - 1;
    for (let n = start; n * avstand + opphav.x + opphav.y < str.x + str.y + avstand; n++) {
      // linjen x + y = c, med en liten skjelving så den ser tegnet ut
      const c = n * avstand + opphav.x + opphav.y;
      const skjelv = Math.sin(n * 1.7) * 0.6;
      sk.moveTo(c - str.y - 2, str.y + 2 + skjelv);
      sk.lineTo(c + 2, -2 - skjelv);
    }
    sk.stroke();
    sk.globalCompositeOperation = 'source-over';
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(s, 0, 0);
  }
}

type Vindstrek = { x: number; y: number; alder: number; levetid: number; lengde: number; fase: number };

export class Vindlag extends Skjermlerret {
  private le: Float32Array | null = null;
  private lemaske: HTMLCanvasElement | null = null;
  private vindFra = 0;
  private fart = 0;
  private streker: Vindstrek[] = [];
  private ramme = 0;
  private stille = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

  constructor(private terreng: Terreng) {
    super();
  }

  settVind(vindFra: number, ms: number) {
    this.vindFra = vindFra;
    this.fart = ms;
    // Le bak åser og knauser. Skogen tar av for vinden nesten overalt på øya, og ville gjort
    // hele øya lun; strekene blåser over tretoppene og stilner bak åsene.
    const le = lefelt(this.terreng, vindFra, false);
    this.le = le;
    this.lemaske = maske(this.terreng, (i) => le[i], LETONE);
    this.streker = [];
    this.tegn();
  }

  onAdd(kart: L.Map) {
    super.onAdd(kart);
    kart.on('movestart zoomstart', this.stopp, this);
    document.addEventListener('visibilitychange', this.synlighet);
    this.start();
    return this;
  }

  onRemove(kart: L.Map) {
    this.stopp();
    kart.off('movestart zoomstart', this.stopp, this);
    document.removeEventListener('visibilitychange', this.synlighet);
    return super.onRemove(kart);
  }

  private synlighet = () => (document.hidden ? this.stopp() : this.start());

  private start() {
    if (this.stille || this.ramme || !this.kart) return;
    const steg = () => {
      this.flytt();
      this.tegn();
      this.ramme = requestAnimationFrame(steg);
    };
    this.ramme = requestAnimationFrame(steg);
  }

  private stopp() {
    cancelAnimationFrame(this.ramme);
    this.ramme = 0;
  }

  protected plasser() {
    this.streker = [];
    super.plasser();
    this.start();
  }

  /** Hvor mye vinden merkes i et skjermpunkt: 1 åpent, 0 i le */
  private vindHer(x: number, y: number): number {
    const g = this.terreng;
    const p = this.kart!.containerPointToLatLng([x, y]);
    const r = rute(g, p.lat, p.lng);
    if (!r || erSjo(g, r.r, r.k) || !this.le) return 1;
    const le = this.le[r.r * g.kol + r.k];
    return Math.max(0, 1 - le / 0.6);
  }

  private nyStrek(spredt: boolean): Vindstrek {
    const str = this.kart!.getSize();
    return {
      x: Math.random() * str.x,
      y: Math.random() * str.y,
      alder: spredt ? Math.random() * 200 : 0,
      levetid: 150 + Math.random() * 120,
      lengde: 16 + Math.random() * 18 + this.fart * 1.2,
      fase: Math.random() * 6.3,
    };
  }

  private flytt() {
    if (!this.kart) return;
    const str = this.kart.getSize();
    const antall = Math.round(Math.min(260, (str.x * str.y) / 3200) * Math.min(1, 0.25 + this.fart / 8));
    while (this.streker.length < antall) this.streker.push(this.nyStrek(this.streker.length < antall / 2));
    this.streker.length = Math.min(this.streker.length, antall);
    const mot = ((this.vindFra + 180) * Math.PI) / 180;
    const fart = 0.25 + this.fart * 0.09;
    const dx = Math.sin(mot) * fart;
    const dy = -Math.cos(mot) * fart;
    for (let i = 0; i < this.streker.length; i++) {
      const s = this.streker[i];
      s.x += dx;
      s.y += dy;
      s.alder++;
      if (s.alder > s.levetid || s.x < -40 || s.y < -40 || s.x > str.x + 40 || s.y > str.y + 40) this.streker[i] = this.nyStrek(false);
    }
  }

  protected tegn() {
    const kart = this.kart;
    if (!kart || !this.le) return;
    if (!this.streker.length) {
      const str = kart.getSize();
      const antall = Math.round(Math.min(260, (str.x * str.y) / 3200) * Math.min(1, 0.25 + this.fart / 8));
      for (let i = 0; i < antall; i++) this.streker.push(this.nyStrek(true));
    }
    const pr = this.lerret.width / kart.getSize().x;
    const ctx = this.lerret.getContext('2d')!;
    ctx.setTransform(pr, 0, 0, pr, 0, 0);
    ctx.clearRect(0, 0, this.lerret.width / pr, this.lerret.height / pr);
    // Lune steder som varm vannfarge under strekene
    if (this.lemaske) {
      const { x, y, b, h } = this.rammePaSkjerm(this.terreng);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.globalAlpha = 0.4;
      ctx.drawImage(this.lemaske, x, y, b, h);
      ctx.globalAlpha = 1;
    }
    const mot = ((this.vindFra + 180) * Math.PI) / 180;
    const ux = Math.sin(mot);
    const uy = -Math.cos(mot);
    ctx.lineCap = 'round';
    for (const s of this.streker) {
      const t = s.alder / s.levetid;
      const inn = Math.min(1, t * 5, (1 - t) * 4);
      const a = inn * this.vindHer(s.x, s.y) * 0.6;
      if (a < 0.03) continue;
      // En bølgende strek langs vinden: to små buer, som vindlinjer på gamle kart
      ctx.strokeStyle = `${BLEKK}${a.toFixed(3)})`;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      const n = 10;
      for (let k = 0; k <= n; k++) {
        const d = (k / n - 0.5) * s.lengde;
        const bolge = Math.sin((k / n) * Math.PI * 2 + s.fase) * 2.2 * Math.sin((k / n) * Math.PI);
        const px = s.x + ux * d - uy * bolge;
        const py = s.y + uy * d + ux * bolge;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
  }
}
