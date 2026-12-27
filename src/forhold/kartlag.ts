// Sol og vind tegnet på eventyrkartet, på lerreter over kartbitene som følger kartet når man drar og zoomer.
//  - Sol: skygge er en kjølig blågrå vannfarge med lett indigoskravur, sol på åpen mark en varm gyllen tone.
//  - Vind: korte, bølgende vindstreker driver over kartet i vindretningen og stilner i le.
import L from 'leaflet';
import { lefelt, rute, solfelt, type Terreng } from './terreng';
import { solposisjon } from './sol';

const BLEKK = 'rgba(42, 31, 22, ';
const SOLTONE = [240, 180, 60];
/** Le: varm, lys rosa oker, som et lunt sted i solveggen */
const LETONE = [206, 118, 74];
const SKYGGETONE = [62, 78, 118];
/** Hvor sterk skyggen under trekronene er, mot skygge på åpen mark */
const SKOGSKYGGE = 0.55;

/** Hvor mye større enn skjermen streklerretet er på hver side, så kanten ikke synes straks man drar eller zoomer ut */
const LUFT = 0.25;
/** Fargeflaten har fast størrelse, som øya på dette zoomnivået, og skaleres derfra */
const FARGEZOOM = 14;

/**
 * Sol eller vind over kartet, på to lerreter som begge er festet til et punkt på kartet og
 * flyttes og skaleres sammen med kartbitene mens man zoomer:
 *  - fargene er én flate over hele øya, så de dekker kartet uansett hvor langt man zoomer ut
 *  - strekene dekker skjermen og tegnes på nytt når kartet står stille, så de alltid er like tykke
 */
abstract class Forholdslag extends L.Layer {
  protected kart: L.Map | null = null;
  protected lerret = lagLerret();
  private farge = lagLerret();
  private fester = new Map<HTMLCanvasElement, { punkt: L.LatLng; zoom: number }>();
  /** Fra hjørnet av skjermen til hjørnet av streklerretet, i skjermpunkter */
  protected luft = L.point(0, 0);
  /** Størrelsen på streklerretet i skjermpunkter */
  protected str = L.point(0, 0);

  constructor(protected terreng: Terreng) {
    super();
  }

  getEvents(): { [navn: string]: L.LeafletEventHandlerFn } {
    return { zoom: this.folg, viewreset: this.folg, zoomanim: this.folg, moveend: this.plasser, resize: this.plasser };
  }

  onAdd(kart: L.Map) {
    this.kart = kart;
    const g = this.terreng;
    const nv = L.latLng(g.maxLat, g.minLng);
    const b = kart.project([g.minLat, g.maxLng], FARGEZOOM).subtract(kart.project(nv, FARGEZOOM));
    this.farge.style.width = `${b.x}px`;
    this.farge.style.height = `${b.y}px`;
    this.fester.set(this.farge, { punkt: nv, zoom: FARGEZOOM });
    kart.getPane('overlayPane')!.append(this.farge, this.lerret);
    this.plasser();
    return this;
  }

  onRemove() {
    this.farge.remove();
    this.lerret.remove();
    this.fester.clear();
    this.kart = null;
    return this;
  }

  /** Legger lerretene der kartet er nå, eller dit det er på vei når zoomen glir (zoomanim) */
  protected folg(e: Partial<L.ZoomAnimEvent> = {}) {
    const kart = this.kart;
    if (!kart) return;
    const { center = kart.getCenter(), zoom = kart.getZoom() } = e;
    for (const [lerret, feste] of this.fester) {
      const skala = kart.getZoomScale(zoom, feste.zoom);
      const p = (kart as Kartmedzoom)._latLngToNewLayerPoint(feste.punkt, zoom, center);
      L.DomUtil.setTransform(lerret, skala === 1 ? p.round() : p, skala);
    }
  }

  /** Tegner strekene på nytt for det som vises nå. Skjer når kartet har stoppet */
  protected plasser() {
    const kart = this.kart;
    if (!kart) return;
    const skjerm = kart.getSize();
    const pr = Math.min(2, window.devicePixelRatio || 1);
    const forrige = this.fester.get(this.lerret);
    const skala = this.skalert();
    this.luft = skjerm.multiplyBy(LUFT).round();
    this.str = skjerm.add(this.luft.multiplyBy(2));
    // Å sette størrelsen lager lerretet på nytt, så det gjøres bare når den er endret
    if (this.lerret.width !== Math.floor(this.str.x * pr) || this.lerret.height !== Math.floor(this.str.y * pr)) {
      this.lerret.width = this.str.x * pr;
      this.lerret.height = this.str.y * pr;
    }
    this.lerret.style.width = `${this.str.x}px`;
    this.lerret.style.height = `${this.str.y}px`;
    this.fester.set(this.lerret, { punkt: kart.containerPointToLatLng(this.luft.multiplyBy(-1)), zoom: kart.getZoom() });
    this.folg();
    if (forrige) this.flyttet(this.paLerret(forrige.punkt), skala);
    this.tegn();
  }

  /** Hvor mye streklerretet er skalert siden det ble tegnet */
  protected skalert(): number {
    const feste = this.fester.get(this.lerret);
    return this.kart && feste ? this.kart.getZoomScale(this.kart.getZoom(), feste.zoom) : 1;
  }

  /** Streklerretet er lagt på nytt: der hjørnet av det forrige er nå, og hvor mye kartet er skalert siden */
  protected flyttet(_hjorne: L.Point, _skala: number) {}

  /** Et sted på kartet, i skjermpunkter fra hjørnet av streklerretet */
  protected paLerret(sted: L.LatLngExpression): L.Point {
    return this.kart!.latLngToContainerPoint(sted).add(this.luft);
  }

  /** Terrengmodellens ytterkant på streklerretet */
  protected ramme() {
    const g = this.terreng;
    const nv = this.paLerret([g.maxLat, g.minLng]);
    const so = this.paLerret([g.minLat, g.maxLng]);
    return { x: nv.x, y: nv.y, b: so.x - nv.x, h: so.y - nv.y };
  }

  /** Maler masker oppå hverandre på fargeflaten, hver med sin styrke */
  protected mal(...flater: [HTMLCanvasElement, number][]) {
    this.farge.width = flater[0][0].width;
    this.farge.height = flater[0][0].height;
    const ctx = this.farge.getContext('2d')!;
    for (const [flate, styrke] of flater) {
      ctx.globalAlpha = styrke;
      ctx.drawImage(flate, 0, 0);
    }
  }

  protected abstract tegn(): void;
}

/** Leaflets egne lag (bilder, markører) bruker den samme til å finne plassen sin midt i en zoom */
type Kartmedzoom = L.Map & { _latLngToNewLayerPoint(sted: L.LatLng, zoom: number, midt: L.LatLng): L.Point };

function lagLerret(): HTMLCanvasElement {
  const lerret = document.createElement('canvas');
  lerret.className = 'forhold-lerret leaflet-zoom-animated';
  return lerret;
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

export class Sollag extends Forholdslag {
  private skygge: HTMLCanvasElement | null = null;

  /** Regner ut sol og skygge for et tidspunkt */
  settTid(tid: Date) {
    const g = this.terreng;
    const midt = solposisjon(tid, (g.minLat + g.maxLat) / 2, (g.minLng + g.maxLng) / 2);
    const felt = solfelt(g, midt.asimut, midt.hoyde);
    this.skygge = maske(g, (i) => (felt[i] === 0 ? 1 : 0), SKYGGETONE);
    // Under trekronene er det skygge, men kartet viser bare omrisset uten trær når sola er på:
    // skogen får en svakere skyggefarge uten skravur, så den skiller seg fra skygge på åpen mark
    const skog = maske(g, (i) => (felt[i] === 2 ? SKOGSKYGGE : 0), SKYGGETONE);
    // Lav sol gir svakere gyllen tone
    const styrke = Math.min(1, Math.max(0, midt.hoyde / 20)) * 0.42;
    const sol = maske(g, (i) => (felt[i] === 1 ? styrke : 0), SOLTONE);
    // Skyggen som vannfarge oppå solgløden
    this.mal([sol, 1], [this.skygge, 0.3], [skog, 0.3]);
    this.tegn();
  }

  /** Skravuren blir tettere eller glissere når zoomen er ferdig. Den nye tones inn i stedet for å hoppe */
  protected flyttet(_hjorne: L.Point, skala: number) {
    if (skala !== 1) this.lerret.animate?.([{ opacity: 0.2 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' });
  }

  /** Skravur: skrå indigostreker oppå vannfargen, bare der det er skygge */
  protected tegn() {
    if (!this.kart || !this.skygge) return;
    const { str } = this;
    const pr = this.lerret.width / str.x;
    const ctx = this.lerret.getContext('2d')!;
    ctx.setTransform(pr, 0, 0, pr, 0, 0);
    ctx.clearRect(0, 0, str.x, str.y);
    const { x, y, b, h } = this.ramme();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(this.skygge, x, y, b, h);
    ctx.globalCompositeOperation = 'source-in';
    // Strekene følger kartet når det flyttes, så de ikke ser ut til å gli
    const avstand = 5.5;
    ctx.strokeStyle = 'rgba(47, 74, 125, 0.5)';
    ctx.lineWidth = 1;
    ctx.lineCap = 'round';
    ctx.beginPath();
    const start = Math.floor((-str.y - (x + y)) / avstand) - 1;
    for (let n = start; n * avstand + x + y < str.x + str.y + avstand; n++) {
      // linjen x + y = c, med en liten skjelving så den ser tegnet ut
      const c = n * avstand + x + y;
      const skjelv = Math.sin(n * 1.7) * 0.6;
      ctx.moveTo(c - str.y - 2, str.y + 2 + skjelv);
      ctx.lineTo(c + 2, -2 - skjelv);
    }
    ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
  }
}

/** Alder, levetid og fart for strekene regnes i sekstidels sekunder */
const BILDETID = 1000 / 60;
type Vindstrek = { x: number; y: number; alder: number; levetid: number; lengde: number; fase: number };

export class Vindlag extends Forholdslag {
  private le: Float32Array | null = null;
  private vindFra = 0;
  private fart = 0;
  private streker: Vindstrek[] = [];
  private bilde = 0;
  private stille = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

  settVind(vindFra: number, ms: number) {
    this.vindFra = vindFra;
    this.fart = ms;
    const le = lefelt(this.terreng, vindFra);
    this.le = le;
    // Lune steder som varm vannfarge under strekene
    this.mal([maske(this.terreng, (i) => le[i], LETONE), 0.4]);
    this.streker = [];
    this.tegn();
  }

  getEvents() {
    return { ...super.getEvents(), zoom: this.zoomet, movestart: this.stopp, zoomstart: this.stopp };
  }

  /**
   * Midt i en zoom med fingrene skaleres strekene med kartet. De tegnes på nytt først når de er
   * blitt merkbart tykkere eller tynnere, for å tegne på hvert bilde gjør zoomen hakkete.
   */
  private zoomet() {
    const skala = this.skalert();
    if (skala > 1.15 || skala < 0.87) super.plasser();
    else this.folg();
  }

  onAdd(kart: L.Map) {
    super.onAdd(kart);
    document.addEventListener('visibilitychange', this.synlighet);
    this.start();
    return this;
  }

  onRemove() {
    this.stopp();
    this.streker = [];
    document.removeEventListener('visibilitychange', this.synlighet);
    return super.onRemove();
  }

  private synlighet = () => (document.hidden ? this.stopp() : this.start());

  private start() {
    if (this.stille || this.bilde || !this.kart) return;
    let forrige = 0;
    const steg = (naa: number) => {
      // Farten følger klokka, ikke skjermen: noen telefoner viser 120 bilder i sekundet, andre 60
      const tid = forrige ? Math.min(100, naa - forrige) / BILDETID : 1;
      forrige = naa;
      this.flytt(tid);
      this.tegn();
      this.bilde = requestAnimationFrame(steg);
    };
    this.bilde = requestAnimationFrame(steg);
  }

  private stopp() {
    cancelAnimationFrame(this.bilde);
    this.bilde = 0;
  }

  protected plasser() {
    super.plasser();
    this.start();
  }

  /**
   * Strekene blir liggende der de var på kartet når det har flyttet seg. Zoomer man ut, samles de
   * midt på skjermen, så da tynnes de ut; nye kommer til der det er tomt.
   */
  protected flyttet(hjorne: L.Point, skala: number) {
    this.streker = this.streker.filter(() => Math.random() < skala * skala);
    for (const s of this.streker) {
      s.x = hjorne.x + s.x * skala;
      s.y = hjorne.y + s.y * skala;
    }
    if (!this.stille) return;
    // Uten bevegelse går ikke flytt(), som ellers bytter ut strekene som har havnet utenfor
    const { str } = this;
    this.streker = this.streker.filter((s) => s.x > 0 && s.y > 0 && s.x < str.x && s.y < str.y);
    for (let n = this.antall() - this.streker.length; n > 0; n--) this.streker.push(this.nyStrek(Math.random() * 200));
  }

  /** Hvor mye vinden merkes i et punkt på lerretet: 1 åpent, 0 i le */
  private vindHer(x: number, y: number): number {
    const g = this.terreng;
    const p = this.kart!.containerPointToLatLng([x - this.luft.x, y - this.luft.y]);
    const r = rute(g, p.lat, p.lng);
    if (!r || !this.le) return 1;
    const le = this.le[r.r * g.kol + r.k];
    return Math.max(0, 1 - le / 0.6);
  }

  /** En strek et tilfeldig sted. Med negativ alder venter den litt før den tegnes fram */
  private nyStrek(alder: number): Vindstrek {
    return {
      x: Math.random() * this.str.x,
      y: Math.random() * this.str.y,
      alder,
      levetid: 150 + Math.random() * 120,
      lengde: 16 + Math.random() * 18 + this.fart * 1.2,
      fase: Math.random() * 6.3,
    };
  }

  private antall(): number {
    const flate = (this.str.x * this.str.y) / (1 + 2 * LUFT) ** 2;
    return Math.round(Math.min(260, flate / 3200) * (1 + 2 * LUFT) ** 2 * Math.min(1, 0.25 + this.fart / 8));
  }

  /** Flytter strekene så langt de driver på denne tiden, i sekstidels sekunder */
  private flytt(tid: number) {
    if (!this.kart) return;
    const { str } = this;
    const antall = this.antall();
    while (this.streker.length < antall) this.streker.push(this.nyStrek(-Math.random() * 60));
    this.streker.length = antall;
    const mot = ((this.vindFra + 180) * Math.PI) / 180;
    const fart = (0.25 + this.fart * 0.09) * tid;
    const dx = Math.sin(mot) * fart;
    const dy = -Math.cos(mot) * fart;
    for (let i = 0; i < this.streker.length; i++) {
      const s = this.streker[i];
      s.x += dx;
      s.y += dy;
      s.alder += tid;
      if (s.alder > s.levetid || s.x < -40 || s.y < -40 || s.x > str.x + 40 || s.y > str.y + 40) this.streker[i] = this.nyStrek(0);
    }
  }

  protected tegn() {
    if (!this.kart || !this.le) return;
    if (!this.streker.length) this.streker = Array.from({ length: this.antall() }, () => this.nyStrek(Math.random() * 200));
    const pr = this.lerret.width / this.str.x;
    const ctx = this.lerret.getContext('2d')!;
    ctx.setTransform(pr, 0, 0, pr, 0, 0);
    ctx.clearRect(0, 0, this.str.x, this.str.y);
    const mot = ((this.vindFra + 180) * Math.PI) / 180;
    const ux = Math.sin(mot);
    const uy = -Math.cos(mot);
    ctx.lineCap = 'round';
    for (const s of this.streker) {
      const t = s.alder / s.levetid;
      const inn = Math.min(1, t * 5, (1 - t) * 4);
      const a = inn * this.vindHer(s.x, s.y) * 0.6;
      if (a < 0.03) continue; // også streker som venter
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
