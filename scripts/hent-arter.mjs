// Henter artene som er funnet på Veierland, til Natur-sidene i appen (src/data/arter.json).
// Funnene kommer fra GBIF (mest Artsobservasjoner og museene), navnene og rødlista fra Artsdatabanken.
// Bare funn med CC BY 4.0 eller friere er med. Observatørens navn lagres ikke.
//
//   NODE_USE_ENV_PROXY=1 node scripts/hent-arter.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const UT = new URL('../src/data/arter.json', import.meta.url);
const OMRADE = { sor: 59.139, nord: 59.1685, vest: 10.335, ost: 10.3725 };
const GRUPPER = {
  Aves: 'fugler',
  Magnoliopsida: 'planter', Liliopsida: 'planter', Polypodiopsida: 'planter', Pinopsida: 'planter',
  Agaricomycetes: 'sopp',
  Insecta: 'dyr', Mammalia: 'dyr', Squamata: 'dyr', Amphibia: 'dyr',
};
// Funn fra naboøyene og fastlandet som havner innenfor firkanten
const ANDRE_STEDER = /kjøpmannskj|tenvik|tokenes|sandefjord|rosanes|torød|brekke|vannlok|tjøme|nøtterøy sydøst|hoftøya/i;
// Et funn i en hage eller ved en husadresse skal ikke bli en prikk i kartet
const PRIVAT = /hage|(vei|veien)\s*\d+|fuglebrett/i;
// Bare prikker på Veierland: så langt fra nærmeste vei eller sti kan et funn ligge (meter)
const MAKS_FRA_VEI = 350;
const veier = Object.values(JSON.parse(readFileSync(new URL('../src/data/veinett.json', import.meta.url), 'utf8')).nodes);
const paOya = (lat, lng) =>
  veier.some(([a, b]) => Math.hypot((a - lat) * 111320, (b - lng) * 111320 * Math.cos((lat * Math.PI) / 180)) <= MAKS_FRA_VEI);
/** Norske navn Artsdatabanken mangler, fra Store norske leksikon */
const NAVN = { 'Cuphophyllus pratensis': 'engvokssopp', 'Fomitopsis betulina': 'knivkjuke', 'Skeletocutis nivea': 'småporekjuke', 'Quercusia quercus': 'eikestjertvinge' };
const IKKE_VILLE = new Set(['Felis catus', 'Canis lupus', 'Homo sapiens']);
// Steder vises aldri for disse, heller ikke når de ikke er rødlistet: krypdyr, amfibier, flaggermus,
// ugler, rovfugl og orkideer
const SKJERMET = /^(Squamata|Amphibia|Chiroptera|Strigiformes|Accipitriformes|Falconiformes|Orchidaceae)$/;

async function hent(url, forsok = 3) {
  for (let i = 1; ; i++) {
    const svar = await fetch(url, { headers: { Accept: 'application/json' } });
    if (svar.ok) return svar.json();
    if (i === forsok) throw new Error(`${svar.status} ${url}`);
    await new Promise((r) => setTimeout(r, 2000 * i));
  }
}
/** Fire om gangen, så vi ikke belaster tjenestene */
async function alle(liste, gjor, samtidig = 4) {
  const ut = [];
  let neste = 0;
  await Promise.all(Array.from({ length: samtidig }, async () => {
    while (neste < liste.length) {
      const i = neste++;
      ut[i] = await gjor(liste[i]);
    }
  }));
  return ut;
}

const { sor, nord, vest, ost } = OMRADE;
const sok = (offset, limit = 300) =>
  hent(`https://api.gbif.org/v1/occurrence/search?${new URLSearchParams({
    decimalLatitude: `${sor},${nord}`, decimalLongitude: `${vest},${ost}`, occurrenceStatus: 'PRESENT', limit, offset,
  })}`);
const { count } = await sok(0, 0);
const sider = await alle(Array.from({ length: Math.ceil(count / 300) }, (_, i) => i * 300), (o) => sok(o));
const funn = sider.flatMap((s) => s.results).filter(
  (f) => f.species && GRUPPER[f.class] && !IKKE_VILLE.has(f.species) && !ANDRE_STEDER.test(f.locality ?? '') &&
    /\/(by|zero)\//.test(f.license ?? ''),
);

const perArt = Map.groupBy(funn, (f) => f.species);
const arter = (await alle([...perArt], async ([latin, liste]) => {
  const treff = await hent(`https://artskart.artsdatabanken.no/publicapi/api/taxon?term=${encodeURIComponent(latin)}`);
  const takson = treff.find((t) => !t.SubSpecies && t.ScientificNames.some((n) => n.ScientificName === latin));
  const merker = takson?.TaxonTags ?? [];
  const rodliste = merker.find((t) => /^Norsk Rødliste/i.test(t.TagGroup) && t.Context === 'N')?.Tag;
  // Bare arter Artsdatabanken har risikovurdert som fremmede: potensielt høy, høy eller svært høy risiko
  const fremmed = merker.some((t) => /fremmed/i.test(t.TagGroup) && ['PH', 'HI', 'SE'].includes(t.Tag));
  const truet = ['CR', 'EN', 'VU', 'NT', 'DD'].includes(rodliste);
  const skjermet = truet || liste.some((f) => [f.class, f.order, f.family].some((x) => SKJERMET.test(x ?? '')));
  // Avrundet til omtrent hundre meter, bare fra funn der stedet er oppgitt nøyaktig
  const steder = skjermet ? [] : [...new Set(liste
    .filter((f) => f.coordinateUncertaintyInMeters <= 100 && !PRIVAT.test(f.locality ?? '') && paOya(f.decimalLatitude, f.decimalLongitude))
    .map((f) => `${f.decimalLatitude.toFixed(3)},${(Math.round(f.decimalLongitude * 500) / 500).toFixed(3)}`))].map((s) => s.split(',').map(Number));
  return {
    navn: takson?.PrefferedPopularname || NAVN[latin] || null,
    latin,
    gruppe: GRUPPER[liste[0].class],
    antall: liste.length,
    siste: Math.max(...liste.map((f) => f.year ?? 0)),
    ...(truet && { rodliste }),
    ...(fremmed && { fremmed: true }),
    ...(skjermet && { skjermet }),
    ...(steder.length && { steder }),
  };
})).sort((a, b) => b.antall - a.antall || a.latin.localeCompare(b.latin));

const kilder = await alle([...Map.groupBy(funn, (f) => f.datasetKey)].sort((a, b) => b[1].length - a[1].length), async ([id, liste]) => {
  const d = await hent(`https://api.gbif.org/v1/dataset/${id}`);
  return { tittel: d.title, doi: d.doi, funn: liste.length };
});

const eldre = JSON.parse(readFileSync(UT, { flag: 'a+', encoding: 'utf8' }) || '{"arter":[]}').arter.length;
writeFileSync(UT, `${JSON.stringify({ hentet: new Date().toISOString().slice(0, 10), funn: funn.length, kilder })
  .slice(0, -1)},"arter":[\n${arter.map((a) => JSON.stringify(a)).join(',\n')}\n]}\n`);
console.log(`${funn.length} funn av ${arter.length} arter (${eldre} før), ${kilder.length} kilder`);
