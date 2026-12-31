// Kartet man har valgt, i 3D, over det flate kartet: snu den med en finger, og trykk på stedene som ellers.
// Selve tegningen ligger i scene.ts og hentes først når man åpner den.
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import Kompass from '../Kompass';
import type { Valgt } from '../Kart';
import type { Fortelling, Underveis } from '../fortellinger';
import type { InteresseId } from '../interesser';
import { lagForhold, type Forhold, type Forholdsinfo } from '../forhold/forhold';
import { KREDITT, type Bakkekart } from '../kartkilder';
import { kanViseNavn, visBareOmriss, type Kartlagvalg } from '../kartlag';
import { fortellingform, malform, startform, stedform } from '../markorer';
import type { Naturprikker } from '../natur';
import type { Rute } from '../rute';
import { steder, type Startpunkt, type Sted } from '../steder';
import type { LatLng } from '../veinett';
import { lagForholdstegner } from './forhold3d';
import { RAMME } from './landskap';
import { lagMerkelag, MEG, type Merke } from './merkelag';
import type { Scene3D } from './scene';

type Props = {
  rute: Rute | null;
  underveis: Underveis[];
  start: Startpunkt | null;
  /** Piksler nederst som dekkes av stripa */
  bunn: number;
  velg: (valgt: Valgt | null) => void;
  kaier: Sted[];
  bareInteresse: InteresseId | null;
  naturprikker: Naturprikker | null;
  velgPrikk: (pos: LatLng) => void;
  pos: LatLng | null;
  fokus: LatLng | null;
  fokusId: string | null;
  besokt: Set<string>;
  funn: Set<string>;
  lag: Kartlagvalg;
  /** Tidspunktet sol og vind vises for; null er nå */
  tid: Date | null;
  /** Det sol og vind sier om stedet og tiden, til bladet «Vær» */
  forholdsinfo: (info: Forholdsinfo) => void;
  /** Tilbake til det flate kartet */
  lukk: () => void;
};

/** Med sol eller vind på vises bare omrisset, som på det flate kartet */
const bakkekart = (lag: Kartlagvalg): Bakkekart => (visBareOmriss(lag) ? 'omriss' : lag.grunn);
const KARTET: Record<Bakkekart, string> = { tegnet: 'det tegnede kartet', omriss: 'kartet', friluft: 'friluftskartet', flyfoto: 'flyfotoet', historisk: 'det historiske kartet' };
/** Piksler fingeren kan flytte seg og fortsatt være et trykk */
const TRYKK = 8;
const paKartet = ([lat, lng]: LatLng) => lat > RAMME.sor && lat < RAMME.nord && lng > RAMME.vest && lng < RAMME.ost;

export default function Tred(props: Props) {
  const { rute, underveis, start, bunn, kaier, bareInteresse, naturprikker, pos, fokus, fokusId, besokt, funn, lag, tid } = props;
  const onsket = bakkekart(lag);
  const sist = useRef(props);
  sist.current = props;
  const flateRef = useRef<HTMLDivElement>(null);
  const kompassRef = useRef<HTMLSpanElement>(null);
  const [scene, setScene] = useState<Scene3D | null>(null);
  const [feil, setFeil] = useState('');
  /** Tipset står til man har tatt i øya første gang */
  const [tips, setTips] = useState(true);
  const merkelagRef = useRef<ReturnType<typeof lagMerkelag> | null>(null);
  /** Kartet som ligger på bakken nå, det som hentes, og det man sist ba om */
  const [vist, setVist] = useState<Bakkekart>('tegnet');
  const [henter, setHenter] = useState<Bakkekart | null>(null);
  const bedtOm = useRef<Bakkekart | null>(null);
  const forholdRef = useRef<Forhold | null>(null);
  const visKart = async (s: Scene3D, grunn: Bakkekart) => {
    bedtOm.current = grunn;
    setHenter(grunn);
    try {
      setVist((await s.settKart(grunn)) ?? 'tegnet');
    } catch (e) {
      if (grunn === 'tegnet') throw e;
      if (bedtOm.current !== grunn) return;
      // Det tegnede kartet følger med appen, så det kan stå der så lenge
      setVist((await s.settKart('tegnet')) ?? 'tegnet');
    } finally {
      setHenter((n) => (n === grunn ? null : n));
    }
  };

  useEffect(() => {
    let borte = false;
    let laget: Scene3D | null = null;
    let tegner: ReturnType<typeof lagForholdstegner> | null = null;
    import('./scene')
      .then(async ({ lagScene, Uten3D }) => {
        if (borte) return;
        try {
          laget = await lagScene(flateRef.current!);
          await visKart(laget, bakkekart(sist.current.lag));
        } catch (e) {
          if (!(e instanceof Uten3D)) throw e;
          return borte || setFeil('Denne enheten får ikke tegnet øya i 3D.');
        }
        if (borte) return laget.fjern();
        laget.settBunn(sist.current.bunn, true);
        tegner = lagForholdstegner(laget, flateRef.current!);
        forholdRef.current = lagForhold(tegner, (info) => sist.current.forholdsinfo(info));
        merkelagRef.current = lagMerkelag(laget, flateRef.current!, () => kompassRef.current);
        setScene(laget);
      })
      .catch(() => borte || setFeil('Får ikke hentet øya i 3D. Sjekk nettet og prøv igjen.'));
    return () => {
      borte = true;
      merkelagRef.current?.fjern();
      merkelagRef.current = null;
      forholdRef.current?.fjern();
      forholdRef.current = null;
      tegner?.fjern();
      laget?.fjern();
    };
  }, []);

  useEffect(() => {
    scene?.settBunn(bunn);
    merkelagRef.current?.settBunn(bunn);
  }, [scene, bunn]);
  useEffect(() => {
    if (scene && bedtOm.current !== onsket) visKart(scene, onsket).catch(() => {});
  }, [scene, onsket]);
  useEffect(() => forholdRef.current?.settTid(tid ?? new Date()), [scene, tid]);
  useEffect(() => forholdRef.current?.settSol(lag.sol), [scene, lag.sol]);
  useEffect(() => forholdRef.current?.settVind(lag.vind), [scene, lag.vind]);
  useEffect(() => scene?.settLag({ traer: lag.skog === 'traer', hus: lag.hus }), [scene, lag.skog, lag.hus]);
  useEffect(() => merkelagRef.current?.settRute(rute?.linje ?? []), [scene, rute]);

  // De samme merkene som på det flate kartet
  const merker = useMemo(() => {
    const mal = rute?.stopp[0]?.sted ?? null;
    const ut: Merke[] = [];
    if (!naturprikker)
      for (const sted of [...steder, ...kaier]) {
        const erKai = sted.interesse === 'ferge';
        if (sted.id === mal?.id || (erKai && sted.id === start?.id)) continue;
        if (!erKai && bareInteresse && sted.interesse !== bareInteresse) continue;
        const form = stedform(sted, mal !== null, besokt.has(sted.id));
        const valgt = sted.id === fokusId;
        ut.push({
          id: sted.id,
          pos: [sted.lat, sted.lng],
          form: valgt ? { ...form, className: `${form.className} valgt` } : form,
          tittel: sted.navn,
          slag: valgt || erKai ? 'fast' : 'sted',
          interesse: sted.interesse,
          bleik: mal !== null,
          trykk: () => sist.current.velg({ sted }),
        });
      }
    if (mal) {
      if (start) ut.push({ id: 'start', pos: [start.lat, start.lng], form: startform(), tittel: `Start: ${start.navn}`, slag: 'fast' });
      ut.push({ id: mal.id, pos: [mal.lat, mal.lng], form: malform(mal, besokt.has(mal.id)), tittel: mal.navn, slag: 'fast', trykk: () => sist.current.velg({ sted: mal }) });
      for (const { fortelling: f } of underveis)
        ut.push({ id: `f:${f.navn}`, pos: [f.lat, f.lng], form: fortellingform(funn.has(f.navn)), tittel: f.navn, slag: 'fortelling', trykk: () => sist.current.velg({ fortelling: f as Fortelling }) });
    }
    naturprikker?.prikker.forEach(({ pos, antall }, i) => {
      const r = naturprikker.valgt ? 11 : Math.min(11, 4.5 + 1.7 * Math.sqrt(antall));
      ut.push({
        id: `n:${i}`,
        pos,
        form: { className: naturprikker.valgt ? 'naturprikk valgt' : 'naturprikk', html: `<span style="--farge:${naturprikker.farge};--r:${r}px"></span>`, storrelse: 36 },
        tittel: naturprikker.valgt ? 'Funnet omtrent her' : `${antall === 1 ? '1 art' : `${antall} arter`} funnet omtrent her`,
        slag: 'prikk',
        trykk: naturprikker.valgt ? undefined : () => sist.current.velgPrikk(pos),
      });
    });
    if (pos && paKartet(pos)) ut.push({ id: MEG, pos, form: { className: 'tred-meg', html: '<span></span>', storrelse: 22 }, tittel: 'Du er her', slag: 'prikk' });
    return ut;
    // Kaiene er en ny liste hver gang appen tegnes, så de sammenlignes på id
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rute, underveis, start, kaier.map((k) => k.id).join(), bareInteresse, naturprikker, pos, fokusId, besokt, funn]);
  useEffect(() => merkelagRef.current?.settMerker(merker), [scene, merker]);

  useEffect(() => {
    const avType = steder.filter((s) => s.interesse === bareInteresse);
    merkelagRef.current?.settNavn(avType.length ? avType.map((s) => ({ navn: s.navn, pos: [s.lat, s.lng] })) : lag.navn && (vist === 'omriss' || kanViseNavn({ ...lag, grunn: vist })) ? 'kart' : 'ingen');
  }, [scene, lag.navn, vist, bareInteresse]);

  // Kartet reiser seg når det åpnes. Senere går det dit ruten eller lista er
  const apnetRef = useRef(false);
  /** Det som er passet inn over stripa, til man flytter på øya selv */
  const passetInn = useRef<Parameters<Scene3D['visAlle']>[0] | null>(null);
  useEffect(() => {
    if (!scene) return;
    const avType = steder.filter((s) => s.interesse === bareInteresse);
    const punkter = rute ? rute.linje.map(scene.paBakken) : avType.length ? avType.map((s) => scene.paBakken([s.lat, s.lng])) : [...scene.oya, ...steder.map((s) => scene.paBakken([s.lat, s.lng]))];
    passetInn.current = punkter;
    // Stripa får høyden sin rett etterpå
    const t = setTimeout(() => {
      if (apnetRef.current) return scene.visAlle(punkter);
      apnetRef.current = true;
      scene.reisOpp(punkter);
    }, apnetRef.current ? 120 : 0);
    return () => clearTimeout(t);
  }, [scene, rute, bareInteresse]);
  // Blir stripa høyere eller lavere, passes det samme inn på nytt
  useEffect(() => {
    if (!scene || !apnetRef.current || fokus) return;
    const t = setTimeout(() => passetInn.current && scene.visAlle(passetInn.current), 120);
    return () => clearTimeout(t);
  }, [bunn, fokus === null]);
  useEffect(() => {
    if (!scene) return;
    const t = setTimeout(() => setTips(false), 8000);
    return () => clearTimeout(t);
  }, [scene]);

  // Stedet eller fortellingen med kortet oppe skal synes over stripa
  useEffect(() => {
    if (!scene || !fokus) return;
    const t = setTimeout(() => {
      const p = scene.paBakken(fokus);
      if (!scene.erSynlig(p)) scene.gaaTilSted(p, 2600);
    }, 140);
    return () => clearTimeout(t);
  }, [scene, fokus?.[0], fokus?.[1], bunn]);

  // Et trykk, i motsetning til å dra: flaten under styrer øya, så knappene får ikke egne klikk fra fingeren
  const nede = useRef<{ id: number; x: number; y: number; el: Element } | null>(null);
  const trykkPa = (el: Element) => {
    const truffet = merkelagRef.current?.finn(el) ?? null;
    if (Array.isArray(truffet)) {
      passetInn.current = null;
      scene?.skill(truffet.map((m) => scene.paBakken(m.pos)));
    } else if (truffet) truffet.trykk?.();
    else props.velg(null);
  };
  const flyttet = () => {
    setTips(false);
    passetInn.current = null;
  };
  const ned = (e: PointerEvent) => {
    if (!e.isPrimary) flyttet();
    nede.current = e.isPrimary && e.button === 0 ? { id: e.pointerId, x: e.clientX, y: e.clientY, el: e.target as Element } : null;
  };
  const opp = (e: PointerEvent) => {
    const n = nede.current;
    nede.current = null;
    if (!scene || !n || n.id !== e.pointerId) return;
    if (Math.hypot(e.clientX - n.x, e.clientY - n.y) < TRYKK) trykkPa(n.el);
    else flyttet();
  };
  const tast = (e: KeyboardEvent) => {
    const gjor: Record<string, () => void> = {
      ArrowLeft: () => scene?.snu(-0.3),
      ArrowRight: () => scene?.snu(0.3),
      ArrowUp: () => scene?.vipp(0.15),
      ArrowDown: () => scene?.vipp(-0.15),
      '+': () => scene?.zoom(0.75),
      '=': () => scene?.zoom(0.75),
      '-': () => scene?.zoom(1.33),
    };
    if (e.ctrlKey || e.metaKey || e.altKey || !gjor[e.key]) return;
    e.preventDefault();
    flyttet();
    gjor[e.key]();
  };

  const melding =
    feil ||
    (!scene && 'Reiser øya i 3D …') ||
    (henter && `Henter ${KARTET[henter]} …`) ||
    (vist !== onsket && `Får ikke hentet ${KARTET[onsket]} uten nett. Du ser det tegnede så lenge.`) ||
    (tips && !rute && !bareInteresse && !naturprikker && !fokus && (matchMedia('(pointer: coarse)').matches ? 'Dra for å snu øya, og knip for å komme nærmere.' : 'Dra for å snu øya, og rull for å komme nærmere.'));
  return (
    <div className={['kart-wrap tred', scene && 'klar', vist !== 'tegnet' && vist !== 'omriss' && 'annet-kart', vist === 'flyfoto' && 'viser-flyfoto'].filter(Boolean).join(' ')}>
      <div
        ref={flateRef}
        className="tred-flate"
        role="group"
        aria-label="Øya i 3D. Piltastene snur og vipper den, pluss og minus går nærmere og lenger unna."
        tabIndex={0}
        onPointerDown={ned}
        onPointerUp={opp}
        onPointerCancel={() => (nede.current = null)}
        onKeyDown={tast}
        // Fra tastaturet kommer klikket uten finger eller mus
        onClick={(e) => e.detail === 0 && trykkPa(e.target as Element)}
        onWheel={flyttet}
      />
      <button type="button" className="tred-ut" onClick={props.lukk}>
        Flatt kart
      </button>
      {melding && (
        <div className={feil ? 'statuslinje varsel' : 'statuslinje'} role="status">
          <span>{melding}</span>
        </div>
      )}
      {scene && (
        <>
          <p className="tred-kilder" dangerouslySetInnerHTML={{ __html: KREDITT[vist] }} />
          <button type="button" className="posisjon-knapp" onClick={() => scene.motNord()} title="Snu mot nord" aria-label="Snu mot nord">
            <span ref={kompassRef}>
              <Kompass />
            </span>
          </button>
        </>
      )}
    </div>
  );
}
