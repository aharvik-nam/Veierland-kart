// Været fra Meteorologisk institutt (api.met.no, åpent og med CORS): vind og temperatur
// time for time det neste døgnet, og sjøtemperaturen. Svarene huskes en halvtime.

export type Vaerpunkt = {
  tid: string;
  /** Hvor vinden kommer fra, grader fra nord */
  vindFra: number;
  /** m/s */
  vind: number;
  /** °C */
  luft: number;
};

const OYA = { lat: 59.155, lng: 10.351 };

function husket<T>(nokkel: string, levetidMs: number): T | null {
  try {
    const r = localStorage.getItem(nokkel);
    if (!r) return null;
    const e = JSON.parse(r) as { da: number; verdi: T };
    return Date.now() - e.da > levetidMs ? null : e.verdi;
  } catch {
    return null;
  }
}

function husk<T>(nokkel: string, verdi: T): void {
  try {
    localStorage.setItem(nokkel, JSON.stringify({ da: Date.now(), verdi }));
  } catch {
    // ikke noe å gjøre
  }
}

/** Gjør om svaret fra locationforecast til våre timepunkter */
export function tolkVarsel(data: unknown): Vaerpunkt[] {
  const serie = (data as { properties?: { timeseries?: unknown[] } })?.properties?.timeseries;
  if (!Array.isArray(serie)) return [];
  return serie.slice(0, 30).flatMap((p) => {
    const e = p as { time?: string; data?: { instant?: { details?: Record<string, number> } } };
    const d = e.data?.instant?.details;
    if (!e.time || !d || typeof d.wind_speed !== 'number') return [];
    return [{ tid: e.time, vindFra: d.wind_from_direction ?? 0, vind: d.wind_speed, luft: d.air_temperature ?? 0 }];
  });
}

export async function hentVarsel(): Promise<Vaerpunkt[] | null> {
  const lagret = husket<Vaerpunkt[]>('veierland.varsel', 30 * 60000);
  if (lagret) return lagret;
  try {
    const svar = await fetch(`https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${OYA.lat}&lon=${OYA.lng}`, {
      headers: { Accept: 'application/json' },
    });
    if (!svar.ok) return null;
    const punkter = tolkVarsel(await svar.json());
    if (!punkter.length) return null;
    husk('veierland.varsel', punkter);
    return punkter;
  } catch {
    return null;
  }
}

export async function hentSjotemperatur(): Promise<number | null> {
  const lagret = husket<number>('veierland.sjo', 60 * 60000);
  if (lagret !== null) return lagret;
  try {
    const svar = await fetch(`https://api.met.no/weatherapi/oceanforecast/2.0/complete?lat=${OYA.lat}&lon=${OYA.lng}`, {
      headers: { Accept: 'application/json' },
    });
    if (!svar.ok) return null;
    const data = (await svar.json()) as { properties?: { timeseries?: { data?: { instant?: { details?: { sea_water_temperature?: number } } } }[] } };
    const t = data.properties?.timeseries?.[0]?.data?.instant?.details?.sea_water_temperature;
    if (typeof t !== 'number') return null;
    husk('veierland.sjo', t);
    return t;
  } catch {
    return null;
  }
}

/** Timepunktet nærmest et tidspunkt */
export function naermeste(punkter: Vaerpunkt[], tid: Date): Vaerpunkt | null {
  let best: Vaerpunkt | null = null;
  let avstand = Infinity;
  for (const p of punkter) {
    const d = Math.abs(new Date(p.tid).getTime() - tid.getTime());
    if (d < avstand) {
      avstand = d;
      best = p;
    }
  }
  return best;
}

const RETNINGER = ['nord', 'nordøst', 'øst', 'sørøst', 'sør', 'sørvest', 'vest', 'nordvest'];
/** «sørvest» for vind fra 225° */
export function retningsnavn(grader: number): string {
  return RETNINGER[Math.round((((grader % 360) + 360) % 360) / 45) % 8];
}

/** Ord for vindstyrken, etter Beauforts skala */
export function vindord(ms: number): string {
  if (ms < 0.3) return 'stille';
  if (ms < 1.6) return 'flau vind';
  if (ms < 3.4) return 'svak vind';
  if (ms < 5.5) return 'lett bris';
  if (ms < 8) return 'laber bris';
  if (ms < 10.8) return 'frisk bris';
  if (ms < 13.9) return 'liten kuling';
  if (ms < 17.2) return 'stiv kuling';
  if (ms < 20.8) return 'sterk kuling';
  return 'storm';
}
