/**
 * Lager src/data/veinett.json: gangbare veier og stier på Veierland fra OpenStreetMap.
 *
 *   node scripts/lag-veinett.mjs
 *
 * Tar bare med det man faktisk har lov til å gå på: private veier, innkjørsler og
 * veier stengt for gående filtreres bort. Veier som mest ligger på fastlandet droppes.
 */
import { writeFileSync } from 'fs';

const UT = new URL('../src/data/veinett.json', import.meta.url);
const BBOX = '59.12,10.31,59.21,10.40';
const VEITYPER = 'path|track|footway|service|unclassified|residential|steps|tertiary|pedestrian';

// Grovt omriss av Veierland [lng, lat]
const OY = [[10.33789, 59.16842], [10.36339, 59.16944], [10.37303, 59.13686], [10.33108, 59.1317], [10.33789, 59.16842]];

const PRIVAT = ['private', 'no'];

function erLovligAGa(tags = {}) {
  if (PRIVAT.includes(tags.foot)) return false;
  if (PRIVAT.includes(tags.access) && !['yes', 'designated', 'permissive'].includes(tags.foot)) return false;
  if (['driveway', 'parking_aisle'].includes(tags.service)) return false;
  return true;
}

function paOya(lat, lng) {
  let inne = false;
  for (let i = 0, j = OY.length - 1; i < OY.length; j = i++) {
    const [xi, yi] = OY[i];
    const [xj, yj] = OY[j];
    if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) inne = !inne;
  }
  return inne;
}

function avstand(a, b) {
  const R = 6371000;
  const rad = Math.PI / 180;
  const s =
    Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lon - a.lon) * rad) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

const sporring = `[out:json][timeout:30];way["highway"~"^(${VEITYPER})$"](${BBOX});out geom;`;
const svar = await fetch('https://overpass-api.de/api/interpreter', {
  method: 'POST',
  body: new URLSearchParams({ data: sporring }),
  headers: { 'User-Agent': 'veierland-tur/1.0' },
});
if (!svar.ok) throw new Error(`Overpass svarte ${svar.status}`);
const veier = (await svar.json()).elements ?? [];

const pa = veier.filter((w) => {
  const g = w.geometry ?? [];
  return g.length && g.filter((p) => paOya(p.lat, p.lon)).length / g.length > 0.5;
});
const lovlige = pa.filter((w) => erLovligAGa(w.tags));
console.log(`${veier.length} veier fra OSM, ${pa.length} på øya, ${pa.length - lovlige.length} private fjernet`);

const nodes = [];
const indeks = new Map();
const node = (p) => {
  const n = `${p.lat.toFixed(6)},${p.lon.toFixed(6)}`;
  if (!indeks.has(n)) {
    indeks.set(n, nodes.length);
    nodes.push([+p.lat.toFixed(6), +p.lon.toFixed(6)]);
  }
  return indeks.get(n);
};
const edges = [];
for (const w of lovlige) {
  const g = w.geometry;
  for (let i = 1; i < g.length; i++) {
    const m = avstand(g[i - 1], g[i]);
    if (m > 0) edges.push([node(g[i - 1]), node(g[i]), Math.round(m * 10) / 10]);
  }
}

const km = edges.reduce((s, e) => s + e[2], 0) / 1000;
console.log(`${nodes.length} noder, ${edges.length} kanter, ${km.toFixed(1)} km`);
writeFileSync(
  UT,
  JSON.stringify({ generatedAt: new Date().toISOString(), source: 'OpenStreetMap contributors (Overpass API)', nodes, edges }),
);
console.log(`Skrev ${UT.pathname}`);
