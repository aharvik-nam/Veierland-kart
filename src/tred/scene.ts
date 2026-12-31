// Øya i 3D: kartet lagt over høydemodellen. På det tegnede er trærne og husene fra tegningen reist opp.
// Filene til det tegnede lages med verktoy/tred/lag_tred.py. three.js er stort, så denne fila lastes først når man åpner 3D.
// Det tegnes bare når noe endrer seg, så visningen ikke bruker strøm når den står stille.
import {
  CanvasTexture,
  DoubleSide,
  Float32BufferAttribute,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  MeshBasicMaterial,
  MOUSE,
  PerspectiveCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  SRGBColorSpace,
  type Texture,
  TextureLoader,
  TOUCH,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { hentTerreng } from '../forhold/terreng';
import type { Solposisjon } from '../forhold/sol';
import type { Bakkekart } from '../kartkilder';
import type { LatLng } from '../veinett';
import { hentKartbilde } from './kartbilde';
import { BREDDE, LENGDE, OVERDREVET, TIL_TERRENG, lagHoyde, punkterPaOya, tilMeter } from './landskap';

type Ark = { bredde: number; hoyde: number; plass: [number, number, number, number][]; star: [number, number, number, number][] };
type Scenedata = { meterPerPiksel: number; traer: Ark; hus: Ark };
type Punkt = { x: number; y: number; z: number };
/** Hvor kameraet ser, i meter og radianer: 0 er mot nord, og hoyde er vinkelen ned mot bakken */
type Blikk = { x: number; z: number; avstand: number; retning: number; hoyde: number };

const SYNSFELT = 28;
const NAERMEST = 650;
const LENGST = 20_000;
const FLATEST = 0.3;
const BRATTEST = 1.45;
/** Så mange ganger høyere er åsene når lyset regnes ut */
const LYSHOYDE = 3;
/** Litt fra vest, så både kysten og åsene synes. Er plassen høy og smal, ser man øya mer ovenfra, for den er lang */
const startblikk = (bredde: number, hoyde: number) => ({
  retning: bredde > hoyde ? -0.42 : -0.14,
  hoyde: Math.asin(Math.min(0.9, Math.max(0.63, hoyde / bredde / 1.75))),
});

export type Scene3D = ReturnType<typeof settOpp>;

/** Telefonen eller nettleseren kan ikke tegne i 3D */
export class Uten3D extends Error {}

export async function lagScene(beholder: HTMLElement): Promise<Scene3D> {
  // Først: kan den tegne i det hele tatt? Bildene er store, så de hentes ikke til ingen nytte
  let tegner: WebGLRenderer;
  try {
    tegner = new WebGLRenderer({ antialias: true, alpha: true });
  } catch {
    throw new Uten3D();
  }
  try {
    return settOpp(tegner, beholder, lagHoyde(await hentTerreng()));
  } catch (feil) {
    tegner.dispose();
    throw feil;
  }
}

/** Hvor mye lyset i åsene synes. Flyfotoet har egne skygger fra før */
const LYSSTYRKE: Record<Bakkekart, number> = { tegnet: 1, omriss: 1, friluft: 1, flyfoto: 0.55, historisk: 0.8 };

const laster = new TextureLoader();
async function hentTegning(navn: string): Promise<Texture> {
  const bilde = await laster.loadAsync(`/tred/${navn}.webp`);
  bilde.colorSpace = SRGBColorSpace;
  return bilde;
}

/** Trærne og husene, som bare hører til det tegnede kartet */
async function hentReiste() {
  const [data, traer, hus] = await Promise.all([
    fetch('/tred/scene.json').then((svar) => {
      if (!svar.ok) throw new Error(`HTTP ${svar.status}`);
      return svar.json() as Promise<Scenedata>;
    }),
    hentTegning('traer'),
    hentTegning('hus'),
  ]);
  return { data, traer, hus };
}

function settOpp(tegner: WebGLRenderer, beholder: HTMLElement, hoydeVed: (x: number, z: number) => number) {
  tegner.setPixelRatio(Math.min(devicePixelRatio, 2));
  tegner.setClearAlpha(0);
  const lerret = tegner.domElement;
  beholder.prepend(lerret);
  /** Telefoner får et mindre bilde av det tegnede kartet */
  const liten = Math.min(screen.width, screen.height) < 700 || tegner.capabilities.maxTextureSize < 8192;

  const scene = new Scene();
  /** 0 er flatt som kartet, 1 er ferdig reist */
  const reist = { value: 0 };
  const verdier = {
    lysstyrke: { value: 1 },
    /** Fargene for sol, skygge og le, og masken for skyggen som skraveres */
    farger: { value: null as Texture | null },
    skygge: { value: null as Texture | null },
    /** Hvor sterkt fargene og skraveringen vises */
    styrke: { value: new Vector2() },
    tilTerreng: { value: new Vector4(...TIL_TERRENG) },
    punkt: { value: tegner.getPixelRatio() },
  };
  const bakke = lagBakke(hoydeVed, verdier);
  bakke.visible = false;
  scene.add(bakke);

  /** Kartet som ligger på bakken, og det som skal stå på det */
  let kartet: Bakkekart | null = null;
  let onsket: Bakkekart | null = null;
  let borte = false;
  let reiste: { traer: Mesh<InstancedBufferGeometry, ShaderMaterial>; hus: Mesh<InstancedBufferGeometry, ShaderMaterial> } | null = null;
  let synlig = { traer: true, hus: true };
  const visReiste = () => {
    if (!reiste) return;
    reiste.traer.visible = kartet === 'tegnet' && synlig.traer;
    reiste.hus.visible = kartet === 'tegnet' && synlig.hus;
  };
  /** Sol og vind vises på omrisset, som på det flate kartet */
  let forhold: { farger: HTMLCanvasElement; skygge: HTMLCanvasElement | null; sol: Solposisjon | null } | null = null;
  const visForhold = () => {
    const vises = kartet === 'omriss' ? forhold : null;
    verdier.styrke.value.set(vises ? 1 : 0, vises?.skygge ? 1 : 0);
    settLys(bakke.geometry, vises?.sol && vises.sol.hoyde > 0 ? vises.sol : null);
  };
  function settForhold(nytt: typeof forhold) {
    forhold = nytt;
    for (const [verdi, lerret] of [[verdier.farger, nytt?.farger], [verdier.skygge, nytt?.skygge]] as const) {
      verdi.value?.dispose();
      verdi.value = null;
      if (!lerret) continue;
      verdi.value = new CanvasTexture(lerret);
      verdi.value.premultiplyAlpha = true;
    }
    visForhold();
    be();
  }

  /** Bytter kartet på bakken når det er hentet. Det forrige ligger der så lenge. Svarer med kartet som ligger der til slutt */
  async function settKart(nytt: Bakkekart): Promise<Bakkekart | null> {
    onsket = nytt;
    if (kartet === nytt) return kartet;
    const [bilde, deler] = await Promise.all([
      nytt === 'tegnet' ? hentTegning(liten ? 'grunn-liten' : 'grunn') : hentKartbilde(nytt).then((lerret) => new CanvasTexture(lerret)),
      nytt === 'tegnet' && !reiste ? hentReiste() : null,
    ]);
    // Har man valgt et annet kart i mellomtiden, er det det som gjelder
    if (borte || onsket !== nytt) {
      bilde.dispose();
      return kartet;
    }
    bilde.colorSpace = SRGBColorSpace;
    bilde.anisotropy = Math.min(8, tegner.capabilities.getMaxAnisotropy());
    if (deler && !reiste) {
      const lag = (ark: Ark, tegning: Texture) => lagReiste(ark, tegning, deler.data.meterPerPiksel, hoydeVed, reist);
      reiste = { traer: lag(deler.data.traer, deler.traer), hus: lag(deler.data.hus, deler.hus) };
      scene.add(reiste.traer, reiste.hus);
    }
    bakke.material.map?.dispose();
    bakke.material.map = bilde;
    bakke.material.needsUpdate = true;
    bakke.visible = true;
    verdier.lysstyrke.value = LYSSTYRKE[nytt];
    kartet = nytt;
    visForhold();
    visReiste();
    be();
    return kartet;
  }

  const kamera = new PerspectiveCamera(SYNSFELT, 1, 40, 40_000);
  // Hele flaten styrer, også ikonene: man kan begynne å dra på et ikon
  const styring = new OrbitControls(kamera, beholder);
  styring.enableDamping = true;
  styring.dampingFactor = 0.12;
  styring.minDistance = NAERMEST;
  styring.maxDistance = LENGST;
  styring.minPolarAngle = Math.PI / 2 - BRATTEST;
  styring.maxPolarAngle = Math.PI / 2 - FLATEST;
  styring.screenSpacePanning = false;
  styring.touches = { ONE: TOUCH.ROTATE, TWO: TOUCH.DOLLY_PAN };
  styring.mouseButtons = { LEFT: MOUSE.ROTATE, MIDDLE: MOUSE.DOLLY, RIGHT: MOUSE.PAN };

  /** Piksler nederst som dekkes av stripa, og hvor langt bildet har glidd mot det */
  let bunn = 0;
  let bunnNa = 0;
  let bredde = 1;
  let hoyde = 1;
  let ramme = 0;
  let flukt: ((naa: number) => boolean) | null = null;
  /** Dit kameraet er på vei */
  let paVei: Blikk | null = null;
  const lyttere = new Set<() => void>();

  const be = () => {
    ramme ||= requestAnimationFrame(tegn);
  };
  function tegn(naa: number) {
    ramme = 0;
    if (flukt && !flukt(naa)) flukt = paVei = null;
    const igjen = bunn - bunnNa;
    if (igjen) {
      bunnNa = Math.abs(igjen) < 1 || roligBevegelse() ? bunn : bunnNa + igjen * 0.22;
      settUtsnitt(kamera, bunnNa);
    }
    const iBevegelse = styring.update();
    // Man kan ikke flytte seg bort fra øya
    const { target } = styring;
    const x = Math.min(BREDDE * 0.36, Math.max(-BREDDE * 0.36, target.x));
    const z = Math.min(LENGDE * 0.4, Math.max(-LENGDE * 0.4, target.z));
    kamera.position.add({ x: x - target.x, y: 0, z: z - target.z });
    target.set(x, target.y, z);
    kamera.updateMatrixWorld();
    bakke.scale.y = Math.max(0.001, reist.value);
    tegner.render(scene, kamera);
    for (const l of lyttere) l();
    if (flukt || iBevegelse || bunn !== bunnNa) be();
  }
  styring.addEventListener('change', be);
  // Telefonen kan ta bildet når appen ligger i bakgrunnen; three.js bygger det opp igjen
  lerret.addEventListener('webglcontextrestored', be);

  const blikk = (): Blikk => ({
    x: styring.target.x,
    z: styring.target.z,
    avstand: styring.getDistance(),
    retning: styring.getAzimuthalAngle(),
    hoyde: Math.PI / 2 - styring.getPolarAngle(),
  });
  const settBlikk = (b: Blikk, k = kamera) => {
    const ut = Math.cos(b.hoyde) * b.avstand;
    k.position.set(b.x + Math.sin(b.retning) * ut, Math.sin(b.hoyde) * b.avstand, b.z + Math.cos(b.retning) * ut);
    k.lookAt(b.x, 0, b.z);
    k.updateMatrixWorld();
    if (k === kamera) styring.target.set(b.x, 0, b.z);
  };

  /** Glir til et nytt blikk. Tar man i kartet underveis, er det man selv som styrer */
  const gaaTil = (til: Partial<Blikk>, ms = 700) => {
    const fra = blikk();
    const flatt = reist.value;
    const mal = (paVei = { ...(paVei ?? fra), ...til });
    // Korteste vei rundt
    mal.retning = fra.retning + Math.atan2(Math.sin(mal.retning - fra.retning), Math.cos(mal.retning - fra.retning));
    if (roligBevegelse()) ms = 0;
    let start = 0;
    flukt = (naa) => {
      start ||= naa;
      const t = ms ? Math.min(1, (naa - start) / ms) : 1;
      const v = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
      const mellom = (a: number, b: number) => a + (b - a) * v;
      settBlikk({
        x: mellom(fra.x, mal.x),
        z: mellom(fra.z, mal.z),
        avstand: mellom(fra.avstand, mal.avstand),
        retning: mellom(fra.retning, mal.retning),
        hoyde: mellom(fra.hoyde, mal.hoyde),
      });
      reist.value = flatt + (1 - flatt) * v;
      return t < 1;
    };
    be();
  };
  styring.addEventListener('start', () => {
    flukt = paVei = null;
    reist.value = 1;
    be();
  });

  const punkt = new Vector3();
  const tilSkjerm = (p: Punkt, k = kamera) => {
    punkt.set(p.x, p.y * reist.value, p.z).project(k);
    return { x: ((punkt.x + 1) / 2) * bredde, y: ((1 - punkt.y) / 2) * hoyde, synlig: punkt.z < 1 };
  };
  const paBakkenMeter = ({ x, z }: { x: number; z: number }): Punkt => ({ x, y: hoydeVed(x, z), z });
  const paBakken = (pos: LatLng) => paBakkenMeter(tilMeter(pos));

  /** Øya står midt i det som er igjen over stripa */
  function settUtsnitt(k: PerspectiveCamera, dekket: number) {
    k.aspect = bredde / hoyde;
    k.setViewOffset(bredde, hoyde, 0, dekket / 2, bredde, hoyde);
  }
  /** Kameraet slik det står når stripa har fått høyden sin */
  const ferdigKamera = () => {
    const k = kamera.clone();
    settUtsnitt(k, bunn);
    k.updateMatrixWorld();
    return k;
  };

  /** Hvor kameraet må stå for at alle punktene får plass over stripa */
  const blikkFor = (punkter: Punkt[], hoydevinkel: number, retning: number): Blikk => {
    const xs = punkter.map((p) => p.x);
    const zs = punkter.map((p) => p.z);
    const b: Blikk = { x: (Math.min(...xs) + Math.max(...xs)) / 2, z: (Math.min(...zs) + Math.max(...zs)) / 2, avstand: LENGST, retning, hoyde: hoydevinkel };
    const prove = ferdigKamera();
    const luft = { x: 34, topp: 96, bunn: bunn + 26 };
    const kasse = () => {
      settBlikk(b, prove);
      const s = punkter.map((p) => {
        punkt.set(p.x, p.y, p.z).project(prove);
        return [((punkt.x + 1) / 2) * bredde, ((1 - punkt.y) / 2) * hoyde];
      });
      const [sx, sy] = [s.map((q) => q[0]), s.map((q) => q[1])];
      return { v: Math.min(...sx), h: Math.max(...sx), o: Math.min(...sy), n: Math.max(...sy) };
    };
    for (let runde = 0; runde < 3; runde++) {
      let [inne, ute] = [NAERMEST * 1.8, LENGST];
      for (let i = 0; i < 12; i++) {
        b.avstand = (inne + ute) / 2;
        const k = kasse();
        const plass = k.h - k.v <= bredde - 2 * luft.x && k.n - k.o <= hoyde - luft.topp - luft.bunn;
        if (plass) ute = b.avstand;
        else inne = b.avstand;
      }
      b.avstand = ute;
      // Midt i det som er ledig
      const k = kasse();
      const meter = (2 * Math.tan((SYNSFELT * Math.PI) / 360) * b.avstand) / hoyde;
      const dx = ((k.v + k.h) / 2 - bredde / 2) * meter;
      const dz = (((k.o + k.n) / 2 - (luft.topp + hoyde - luft.bunn) / 2) * meter) / Math.sin(b.hoyde);
      b.x += dx * Math.cos(retning) + dz * Math.sin(retning);
      b.z += -dx * Math.sin(retning) + dz * Math.cos(retning);
    }
    return b;
  };

  const passInn = () => {
    bredde = Math.max(1, beholder.clientWidth);
    hoyde = Math.max(1, beholder.clientHeight);
    tegner.setSize(bredde, hoyde);
    settUtsnitt(kamera, bunnNa);
    be();
  };
  passInn();
  const maal = new ResizeObserver(passInn);
  maal.observe(beholder);

  return {
    tilSkjerm,
    paBakken,
    paBakkenMeter,
    /** Punkter spredt over hele øya */
    oya: punkterPaOya(hoydeVed).map(paBakkenMeter),
    blikk,
    /** Bildet over stripa, i skjermpunkter */
    plass: () => ({ bredde, hoyde: hoyde - bunnNa }),
    /** Hvor mange meter et skjermpunkt dekker midt i bildet */
    meterPerPunkt: () => (2 * Math.tan((SYNSFELT * Math.PI) / 360) * styring.getDistance()) / hoyde,
    /** Stedet under et skjermpunkt, om bakken var flat */
    fraSkjerm(x: number, y: number): { x: number; z: number } | null {
      punkt.set((x / bredde) * 2 - 1, 1 - (y / hoyde) * 2, 0.5).unproject(kamera).sub(kamera.position);
      if (punkt.y >= 0) return null;
      const t = -kamera.position.y / punkt.y;
      return { x: kamera.position.x + punkt.x * t, z: kamera.position.z + punkt.z * t };
    },
    /** Om landskapet skal tegnes på nytt straks */
    skalTegne: () => ramme !== 0,
    /** Kjøres hver gang noe er tegnet */
    vedTegning(l: () => void) {
      lyttere.add(l);
      be();
      return () => void lyttere.delete(l);
    },
    /** Piksler nederst som dekkes av stripa */
    settBunn(piksler: number, straks = false) {
      bunn = piksler;
      if (straks) {
        bunnNa = bunn;
        settUtsnitt(kamera, bunn);
      }
      be();
    },
    settKart,
    settForhold,
    settLag(lag: { traer: boolean; hus: boolean }) {
      synlig = lag;
      visReiste();
      be();
    },
    /** Kartet reiser seg: fra rett ovenfra, som det flate kartet, til på skrå */
    reisOpp(punkter: Punkt[]) {
      const fra = startblikk(bredde, hoyde - bunn - 120);
      const til = blikkFor(punkter, fra.hoyde, fra.retning);
      settBlikk({ ...til, retning: 0, hoyde: BRATTEST });
      reist.value = 0;
      gaaTil(til, 1600);
    },
    visAlle(punkter: Punkt[]) {
      const b = paVei ?? blikk();
      gaaTil(blikkFor(punkter, Math.max(b.hoyde, 0.5), b.retning), 900);
    },
    /** Går til et sted, og nærmere når man er lenger unna enn dette */
    gaaTilSted(p: Punkt, hoyst: number) {
      gaaTil({ x: p.x, z: p.z, avstand: Math.max(NAERMEST, Math.min((paVei ?? blikk()).avstand, hoyst)) });
    },
    /** Nærmere, så steder som er slått sammen, står for seg selv */
    skill(punkter: Punkt[]) {
      const midt = (hent: (p: Punkt) => number) => punkter.reduce((sum, p) => sum + hent(p), 0) / punkter.length;
      const [x, z] = [midt((p) => p.x), midt((p) => p.z)];
      const nabo = Math.max(...punkter.map((p) => Math.hypot(p.x - x, p.z - z)));
      gaaTil({ x, z, avstand: Math.max(NAERMEST, Math.min(blikk().avstand * 0.6, (nabo * hoyde) / 60)) });
    },
    /** Om et punkt er godt synlig over stripa når den har fått høyden sin */
    erSynlig(p: Punkt) {
      const s = tilSkjerm(p, ferdigKamera());
      return s.synlig && s.x > 40 && s.x < bredde - 40 && s.y > 80 && s.y < hoyde - bunn - 20;
    },
    motNord: () => gaaTil({ retning: 0 }, 600),
    snu: (radianer: number) => gaaTil({ retning: (paVei ?? blikk()).retning + radianer }, 220),
    vipp: (radianer: number) => gaaTil({ hoyde: Math.min(BRATTEST, Math.max(FLATEST, (paVei ?? blikk()).hoyde + radianer)) }, 220),
    zoom: (ganger: number) => gaaTil({ avstand: Math.min(LENGST, Math.max(NAERMEST, (paVei ?? blikk()).avstand * ganger)) }, 220),
    /** Zoomen det flate kartet ville hatt, så navnene dukker opp på samme sted i begge */
    zoomnivaa() {
      return Math.log2((156_543 * Math.cos((59.15 * Math.PI) / 180)) / this.meterPerPunkt());
    },
    fjern() {
      borte = true;
      cancelAnimationFrame(ramme);
      maal.disconnect();
      lyttere.clear();
      styring.dispose();
      for (const b of [bakke.material.map, verdier.farger.value, verdier.skygge.value]) b?.dispose();
      for (const o of [bakke, reiste?.traer, reiste?.hus]) {
        o?.geometry.dispose();
        o?.material.dispose();
      }
      for (const o of [reiste?.traer, reiste?.hus]) o?.material.uniforms.bilde.value.dispose();
      tegner.dispose();
      tegner.forceContextLoss();
      lerret.remove();
    },
  };
}

const roligBevegelse = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Lyset i åsene: mykt fra nordvest som i tegningen, eller fra der sola står */
function settLys(form: PlaneGeometry, sol: Solposisjon | null) {
  const { normal: n, color } = form.attributes;
  const rad = Math.PI / 180;
  const mot = sol
    ? new Vector3(Math.sin(sol.asimut * rad) * Math.cos(sol.hoyde * rad), Math.sin(sol.hoyde * rad), -Math.cos(sol.asimut * rad) * Math.cos(sol.hoyde * rad))
    : new Vector3(-0.55, 0.75, -0.35).normalize();
  // Lav sol skal ikke gjøre flat mark mørk, bare forskjellen på sidene av åsen større
  const [flatt, bratt] = sol ? [0.95 - 0.6 * mot.y, 0.6] : [0.64, 0.5];
  const flate = new Vector3();
  for (let i = 0; i < n.count; i++) {
    // Lyset faller som på brattere åser, så formene synes også når de ikke er høye
    flate.set((n.getX(i) * LYSHOYDE) / OVERDREVET, n.getY(i), (n.getZ(i) * LYSHOYDE) / OVERDREVET).normalize();
    const v = Math.min(1.08, Math.max(0.64, flatt + bratt * flate.dot(mot)));
    color.setXYZ(i, v, v * 0.985, v * 0.95);
  }
  color.needsUpdate = true;
}

/**
 * Bakken: kartet over høydene. Den blekner ut i papiret i kanten. Oppå ligger fargene for sol, skygge og le, og
 * skrå indigostreker der det er skygge. Strekene er like tynne og tette på skjermen uansett hvor nær man er:
 * annenhver blekner bort når de kommer for tett.
 */
function lagBakke(hoydeVed: (x: number, z: number) => number, verdier: Record<string, { value: unknown }>) {
  const form = new PlaneGeometry(BREDDE, LENGDE, 229, 383);
  form.rotateX(-Math.PI / 2);
  const p = form.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, hoydeVed(p.getX(i), p.getZ(i)));
  form.computeVertexNormals();
  form.setAttribute('color', new Float32BufferAttribute(new Float32Array(p.count * 3), 3));
  settLys(form, null);
  const farge = new MeshBasicMaterial({ vertexColors: true, transparent: true });
  farge.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, verdier);
    s.fragmentShader = `
      uniform float lysstyrke, punkt;
      uniform sampler2D farger, skygge;
      uniform vec2 styrke;
      uniform vec4 tilTerreng;
      float strek(float c, float avstand, float perPunkt) {
        return 1. - smoothstep(.3, 1.1, abs(fract(c / avstand + .5) - .5) * avstand / perPunkt);
      }
      ${s.fragmentShader}`
      .replace(
        '#include <color_fragment>',
        `diffuseColor.rgb *= mix(vec3(1.), vColor, lysstyrke);
      vec2 kant = min(vMapUv, 1. - vMapUv);
      diffuseColor.a *= smoothstep(.02, .12, min(kant.x * .75, kant.y));`,
      )
      .replace(
        '#include <colorspace_fragment>',
        `#include <colorspace_fragment>
      vec2 her = vMapUv * tilTerreng.xy + tilTerreng.zw;
      vec4 f = texture2D(farger, her) * styrke.x;
      gl_FragColor.rgb = gl_FragColor.rgb * (1. - f.a) + f.rgb;
      float c = vMapUv.x * ${BREDDE.toFixed(1)} - vMapUv.y * ${LENGDE.toFixed(1)};
      float perPunkt = max(length(vec2(dFdx(c), dFdy(c))) * punkt, .0001);
      float trinn = log2(perPunkt * 3.6);
      float tett = exp2(floor(trinn) + 1.);
      float skravur = max(strek(c, tett * 2., perPunkt), strek(c, tett, perPunkt) * (1. - smoothstep(.35, 1., fract(trinn))));
      gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(.184, .29, .49), skravur * texture2D(skygge, her).a * styrke.y * .5);`,
      );
  };
  return new Mesh(form, farge);
}

/** Trærne eller husene: tegningene står rett opp og ned og snur seg alltid mot deg */
function lagReiste(ark: Ark, bilde: Texture, meterPerPiksel: number, hoydeVed: (x: number, z: number) => number, reist: { value: number }) {
  const antall = ark.star.length;
  const fot = new Float32Array(antall * 3);
  const mal = new Float32Array(antall * 2);
  const bit = new Float32Array(antall * 4);
  ark.star.forEach(([x, z, nr, prosent], i) => {
    const [px, py, b, h] = ark.plass[nr];
    const m = (meterPerPiksel * prosent) / 100;
    fot.set([x, hoydeVed(x, z) - 1, z], i * 3);
    mal.set([b * m, h * m], i * 2);
    bit.set([px / ark.bredde, 1 - (py + h) / ark.hoyde, (px + b) / ark.bredde, 1 - py / ark.hoyde], i * 4);
  });
  const form = new InstancedBufferGeometry();
  form.setAttribute('position', new Float32BufferAttribute([-0.5, 0, 0, 0.5, 0, 0, 0.5, 1, 0, -0.5, 1, 0], 3));
  form.setIndex([0, 1, 2, 0, 2, 3]);
  form.setAttribute('fot', new InstancedBufferAttribute(fot, 3));
  form.setAttribute('mal', new InstancedBufferAttribute(mal, 2));
  form.setAttribute('bit', new InstancedBufferAttribute(bit, 4));
  form.instanceCount = antall;
  const farge = new ShaderMaterial({
    uniforms: { bilde: { value: bilde }, reist },
    side: DoubleSide,
    alphaToCoverage: true,
    vertexShader: `
      attribute vec3 fot;
      attribute vec2 mal;
      attribute vec4 bit;
      uniform float reist;
      varying vec2 her;
      void main() {
        vec3 bortover = normalize(vec3(viewMatrix[0][0], 0., viewMatrix[2][0]));
        vec3 sted = vec3(fot.x, fot.y * reist, fot.z) + bortover * position.x * mal.x + vec3(0., position.y * mal.y * 1.12 * reist, 0.);
        her = mix(bit.xy, bit.zw, vec2(position.x + .5, position.y));
        gl_Position = projectionMatrix * viewMatrix * vec4(sted, 1.);
      }`,
    fragmentShader: `
      uniform sampler2D bilde;
      varying vec2 her;
      void main() {
        vec4 f = texture2D(bilde, her);
        float dekker = clamp((f.a - .5) / max(fwidth(f.a), .0001) + .5, 0., 1.);
        if (dekker < .1) discard;
        gl_FragColor = vec4(f.rgb, dekker);
        #include <colorspace_fragment>
      }`,
  });
  const ting = new Mesh(form, farge);
  ting.frustumCulled = false;
  return ting;
}
