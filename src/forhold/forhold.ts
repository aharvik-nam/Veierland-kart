// Styrer sol og vind på kartet, flatt eller i 3D: henter terrenget og været når de slås på, sier fra til
// tegneren, og forteller bladet «Vær» når sola går ned, eller hva som gikk galt.
import { hentTerreng, type Terreng } from './terreng';
import { solnedgang, solposisjon } from './sol';
import { hentVarsel, naermeste, type Vaerpunkt } from './vaer';

const OYA = { lat: 59.155, lng: 10.351 };

export type Forholdsinfo = { linjer: string[]; feil?: string };

/** Den som tegner. null: vises ikke */
export type Tegner = {
  sol(vis: { terreng: Terreng; tid: Date } | null): void;
  vind(vis: { terreng: Terreng; fra: number; ms: number } | null): void;
};

export type Forhold = {
  settSol(pa: boolean): void;
  settVind(pa: boolean): void;
  /** Tidspunktet sol og vind vises for */
  settTid(tid: Date): void;
  /** Det som er på vei, blir ikke tegnet */
  fjern(): void;
};

const klokke = (t: Date) => t.toLocaleTimeString('nb-NO', { hour: '2-digit', minute: '2-digit' });

export function lagForhold(tegner: Tegner, vis: (info: Forholdsinfo) => void): Forhold {
  let borte = false;
  let varsel: Vaerpunkt[] | null = null;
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
    if (vind && varselHentet && !(varsel && naermeste(varsel, tid))) feil = 'Uten været kan vi ikke tegne vinden.';
    vis({ linjer, feil });
  };

  const oppdaterSol = async () => {
    if (!sol) return tegner.sol(null);
    try {
      const terreng = await hentTerreng();
      if (sol && !borte) tegner.sol({ terreng, tid });
    } catch {
      if (!borte) vis({ linjer: [], feil: 'Fikk ikke hentet terrenget' });
    }
  };

  const oppdaterVind = async () => {
    if (!vind) return tegner.vind(null);
    if (!varselHentet) {
      varsel = await hentVarsel();
      if (borte) return;
      varselHentet = true;
      oppdaterInfo();
    }
    const p = varsel && naermeste(varsel, tid);
    if (!p || !vind) return;
    try {
      const terreng = await hentTerreng();
      if (vind && !borte) tegner.vind({ terreng, fra: p.vindFra, ms: p.vind });
    } catch {
      if (!borte) vis({ linjer: [], feil: 'Fikk ikke hentet terrenget' });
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
    fjern() {
      borte = true;
    },
  };
}
