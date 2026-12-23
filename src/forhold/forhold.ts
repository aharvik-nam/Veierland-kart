// Styrer sol- og vindlagene på kartet: henter terrenget og været når de slås på,
// og forteller lagarket hva som vises («Vind 6 m/s fra sørvest», når sola går ned osv.).
import type L from 'leaflet';
import { hentTerreng, type Terreng } from './terreng';
import { solnedgang, solposisjon } from './sol';
import { hentSjotemperatur, hentVarsel, naermeste, retningsnavn, vindord, type Vaerpunkt } from './vaer';
import { Sollag, Vindlag } from './kartlag';

const OYA = { lat: 59.155, lng: 10.351 };

export type Forholdsinfo = { linjer: string[]; feil?: string };

export type Forhold = {
  settSol(pa: boolean): void;
  settVind(pa: boolean): void;
  /** Tidspunktet sol og vind vises for */
  settTid(tid: Date): void;
};

const klokke = (t: Date) => t.toLocaleTimeString('nb-NO', { hour: '2-digit', minute: '2-digit' });

export function lagForhold(kart: L.Map, vis: (info: Forholdsinfo) => void): Forhold {
  let terreng: Terreng | null = null;
  let sollag: Sollag | null = null;
  let vindlag: Vindlag | null = null;
  let varsel: Vaerpunkt[] | null = null;
  let sjo: number | null = null;
  let sol = false;
  let vind = false;
  let tid = new Date();
  let varselHentet = false;

  const oppdaterInfo = () => {
    const linjer: string[] = [];
    let feil: string | undefined;
    if (sol) {
      const p = solposisjon(tid, OYA.lat, OYA.lng);
      const ned = solnedgang(tid, OYA.lat, OYA.lng);
      if (p.hoyde <= 0) linjer.push('Sola er under horisonten');
      else if (ned) linjer.push(`Sola går ned ${klokke(ned)}`);
    }
    if (vind) {
      const p = varsel && naermeste(varsel, tid);
      if (p) {
        linjer.push(`${vindord(p.vind).replace(/^./, (c) => c.toUpperCase())}, ${Math.round(p.vind)} m/s fra ${retningsnavn(p.vindFra)}`);
        linjer.push(`${Math.round(p.luft)} °C i lufta${sjo !== null ? ` · ${Math.round(sjo)} °C i sjøen` : ''}`);
      } else if (varselHentet) feil = 'Fikk ikke hentet været fra Meteorologisk institutt';
      else linjer.push('Henter været …');
    }
    vis({ linjer, feil });
  };

  const medTerreng = async () => {
    if (terreng) return terreng;
    terreng = await hentTerreng();
    return terreng;
  };

  const oppdaterSol = async () => {
    if (!sol) {
      sollag?.remove();
      return;
    }
    try {
      const g = await medTerreng();
      sollag ??= new Sollag(g);
      if (!kart.hasLayer(sollag)) sollag.addTo(kart);
      sollag.settTid(tid);
    } catch {
      vis({ linjer: [], feil: 'Fikk ikke hentet terrenget' });
    }
  };

  const oppdaterVind = async () => {
    if (!vind) {
      vindlag?.remove();
      return;
    }
    if (!varselHentet) {
      [varsel, sjo] = await Promise.all([hentVarsel(), hentSjotemperatur()]);
      varselHentet = true;
      oppdaterInfo();
    }
    const p = varsel && naermeste(varsel, tid);
    if (!p || !vind) return;
    try {
      const g = await medTerreng();
      vindlag ??= new Vindlag(g);
      if (!kart.hasLayer(vindlag)) vindlag.addTo(kart);
      vindlag.settVind(p.vindFra, p.vind);
    } catch {
      vis({ linjer: [], feil: 'Fikk ikke hentet terrenget' });
    }
  };

  return {
    settSol(pa) {
      sol = pa;
      oppdaterInfo();
      void oppdaterSol();
    },
    settVind(pa) {
      vind = pa;
      oppdaterInfo();
      void oppdaterVind();
    },
    settTid(t) {
      tid = t;
      oppdaterInfo();
      void oppdaterSol();
      void oppdaterVind();
    },
  };
}
