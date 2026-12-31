// Sol og vind i 3D: fargene for skygge, sol og le legges på bakken i scene.ts, og vindstrekene tegnes på et
// eget lerret over den. Da kan strekene drive uten at hele landskapet tegnes på nytt for hvert bilde.
import { leflate, malFlater, solflater, type Flate } from '../forhold/flater';
import type { Tegner } from '../forhold/forhold';
import type { Terreng } from '../forhold/terreng';
import { antallStreker, BILDETID, lagStrek, tegnStrek, vindHer, vindretning, type Vindstrek } from '../forhold/vindstrek';
import { BREDDE, LENGDE, tilLatLng } from './landskap';
import type { Scene3D } from './scene';

/** Strekene svever litt over bakken, så de ikke skjærer ned i åsene */
const OVER_BAKKEN = 4;

export function lagForholdstegner(scene: Scene3D, flate: HTMLElement): Tegner & { fjern(): void } {
  let sol: ReturnType<typeof solflater> | null = null;
  let le: Flate | null = null;
  const vind = lagVindstreker(scene, flate);
  const farger = document.createElement('canvas');
  const mal = () => {
    const flater = [...(sol?.farger ?? []), ...(le ? [le] : [])];
    if (flater.length) malFlater(farger, flater);
    scene.settForhold(flater.length ? { farger, skygge: sol?.skygge ?? null, sol: sol?.sol ?? null } : null);
  };
  return {
    sol(vis) {
      if (!vis && !sol) return;
      sol = vis && solflater(vis.terreng, vis.tid);
      mal();
    },
    vind(vis) {
      if (!vis && !le) return;
      const ny = vis && leflate(vis.terreng, vis.fra);
      le = ny && ny.farge;
      vind.sett(vis && ny && { ...vis, le: ny.le });
      mal();
    },
    fjern: vind.fjern,
  };
}

type Vind = { terreng: Terreng; le: Float32Array; fra: number; ms: number };

function lagVindstreker(scene: Scene3D, flate: HTMLElement) {
  const lerret = document.createElement('canvas');
  lerret.className = 'tred-vind';
  lerret.hidden = true;
  flate.append(lerret);
  const penn = lerret.getContext('2d')!;
  const stille = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let vind: Vind | null = null;
  // Her er x og y meter i landskapet, mot øst og mot sør
  let streker: Vindstrek[] = [];
  let bilde = 0;
  /** Meter per skjermpunkt da strekene ble strødd ut */
  let strodd = 1;

  /** En strek et tilfeldig sted på skjermen, som venter litt før den tegnes fram. Utenfor kartet prøver den igjen */
  const nyStrek = (vent: number): Vindstrek => {
    const { bredde, hoyde } = scene.plass();
    for (let forsok = 0; forsok < 4; forsok++) {
      const p = scene.fraSkjerm(Math.random() * bredde, Math.random() * hoyde);
      if (!p || Math.abs(p.x) > BREDDE * 0.47 || Math.abs(p.z) > LENGDE * 0.47) continue;
      const s = lagStrek(p.x, p.z, vind!.ms, -vent);
      // Uten bevegelse blir den stående slik den er
      if (stille) s.alder = Math.random() * s.levetid;
      return s;
    }
    return { ...lagStrek(0, 0, vind!.ms, 0), levetid: 0 };
  };

  const flytt = (tid: number) => {
    const { bredde, hoyde } = scene.plass();
    const meter = scene.meterPerPunkt();
    // Zoomer man ut, samles strekene midt på skjermen, så da tynnes de ut
    if (meter > strodd * 1.3 || meter < strodd / 1.3) {
      streker = streker.filter(() => Math.random() < (strodd / meter) ** 2);
      strodd = meter;
    }
    const antall = Math.round(antallStreker(bredde * hoyde, vind!.ms));
    while (streker.length < antall) streker.push(nyStrek(Math.random() * 60));
    streker.length = antall;
    const { ux, uy, fart } = vindretning(vind!.fra, vind!.ms);
    streker = streker.map((s) => {
      s.x += ux * fart * tid * meter;
      s.y += uy * fart * tid * meter;
      s.alder += tid;
      if (s.alder > s.levetid) return nyStrek(0);
      const p = scene.tilSkjerm(scene.paBakkenMeter({ x: s.x, z: s.y }));
      return p.synlig && p.x > -40 && p.y > -40 && p.x < bredde + 40 && p.y < hoyde + 40 ? s : nyStrek(Math.random() * 40);
    });
  };

  const tegn = () => {
    if (!vind) return;
    const { bredde, hoyde } = scene.plass();
    const pr = Math.min(2, devicePixelRatio || 1);
    if (lerret.width !== Math.floor(bredde * pr) || lerret.height !== Math.floor(hoyde * pr)) {
      lerret.width = bredde * pr;
      lerret.height = hoyde * pr;
    }
    penn.setTransform(pr, 0, 0, pr, 0, 0);
    penn.clearRect(0, 0, bredde, hoyde);
    penn.lineCap = 'round';
    const { ux, uy } = vindretning(vind.fra, vind.ms);
    const meter = scene.meterPerPunkt();
    for (const s of streker) {
      const [lat, lng] = tilLatLng(s.x, s.y);
      tegnStrek(penn, s, vindHer(vind.terreng, vind.le, lat, lng), (langs, tvers) => {
        const p = scene.paBakkenMeter({ x: s.x + (ux * langs - uy * tvers) * meter, z: s.y + (uy * langs + ux * tvers) * meter });
        p.y += OVER_BAKKEN;
        return scene.tilSkjerm(p);
      });
    }
  };

  let forrige = 0;
  const steg = (naa: number) => {
    // Farten følger klokka, ikke skjermen: noen telefoner viser 120 bilder i sekundet, andre 60
    flytt(forrige ? Math.min(100, naa - forrige) / BILDETID : 1);
    forrige = naa;
    // Snus øya, tegnes strekene sammen med landskapet, så de ikke henger etter
    if (!scene.skalTegne()) tegn();
    bilde = requestAnimationFrame(steg);
  };
  const slutt = scene.vedTegning(() => {
    if (vind && stille) flytt(0);
    tegn();
  });

  return {
    sett(ny: Vind | null) {
      vind = ny;
      lerret.hidden = !ny;
      cancelAnimationFrame(bilde);
      streker = [];
      forrige = 0;
      if (!ny) return;
      strodd = scene.meterPerPunkt();
      flytt(0);
      // Alle skal ikke dukke opp samtidig
      for (const s of streker) s.alder = Math.random() * s.levetid;
      if (stille) tegn();
      else bilde = requestAnimationFrame(steg);
    },
    fjern() {
      cancelAnimationFrame(bilde);
      vind = null;
      slutt();
      lerret.remove();
    },
  };
}
