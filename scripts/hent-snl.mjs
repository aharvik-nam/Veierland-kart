// Henter korte utdrag om artene på øya fra Store norske leksikon (src/data/snl.json).
//
// De fleste artiklene der har «begrenset gjenbruk»: da er det lov å sitere et utdrag og lenke, men ikke
// å gjengi artikkelen (https://meta.snl.no/begrenset_gjenbruk). Derfor tar vi bare et par setninger,
// ordrett, med forfatter og lenke. Ikke øk MAKS uten å spørre redaksjonen.
//
//   NODE_USE_ENV_PROXY=1 node scripts/hent-snl.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const UT = new URL('../src/data/snl.json', import.meta.url);
const MAKS = 240;
const arter = JSON.parse(readFileSync(new URL('../src/data/arter.json', import.meta.url), 'utf8')).arter;

async function hent(url, forsok = 3) {
  for (let i = 1; ; i++) {
    const svar = await fetch(url, { headers: { 'User-Agent': 'veierland-tur/1.0' } });
    if (svar.ok) return svar.json();
    if (svar.status === 404) return null;
    if (i === forsok) throw new Error(`${svar.status} ${url}`);
    await new Promise((r) => setTimeout(r, 2000 * i));
  }
}

const TEGN = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: ' ', shy: '' };
const tekst = (html = '') =>
  html
    .replace(/<[^>]+>/g, '')
    .replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (m, d, h, n) => (n ? TEGN[n] ?? m : String.fromCodePoint(d ? Number(d) : parseInt(h, 16))))
    .replace(/\s+/g, ' ')
    .trim();

const delOpp = (t) => t.split(/(?<=[a-zæøå)»][.!?]|\[…\]) (?=[A-ZÆØÅ«])/);

/** Så mange hele setninger fra starten som det er plass til */
function setninger(t, plass) {
  let ut = '';
  for (const s of delOpp(t)) {
    if ((ut + s).length > plass) break;
    ut += (ut && ' ') + s;
  }
  return ut.replace(/([.!?]) \[…\]$/, '$1');
}

/** Et kort sitat kan si «utmerket matsopp» og mangle den giftige dobbeltgjengeren i neste setning. Ta det bort */
const utenMat = (t) =>
  delOpp(t)
    .map((s) => (/matsopp|spiselig|ikke giftig/i.test(s) ? '[…]' : s))
    .join(' ')
    .replace(/\[…\]( \[…\])+/g, '[…]');

/** Artikkelen begynner ofte med «er en …», rett etter tittelen */
function utdrag(artikkel, navn, gruppe) {
  const [ingress, ...deler] = artikkel.xhtml_body.split(/<h2[^>]*>/);
  const avsnitt = (html) => [...html.matchAll(/<p[^>]*>(.*?)<\/p>/gs)].map((m) => tekst(m[1])).filter(Boolean);
  const forste = avsnitt(ingress)
    .join(' ')
    .replace(/^E?r (?=\S)/, (er) => er.toLowerCase())
    .replace(/, se omtale i artikkelen [^.]+\./, ' […]');
  // Etter tittelen kommer «er en …», «eller tågebær, er …», eller et ledd med komma foran
  const tittel = navn[0].toUpperCase() + navn.slice(1);
  const hele = /^[a-zæøå]/.test(forste) ? `${tittel}${/^(er|var|eller) /.test(forste) ? '' : ','} ${forste}` : forste;
  const rens = gruppe === 'sopp' ? utenMat : (t) => t;
  const start = setninger(rens(hele), MAKS);
  // «… er en flerårig urt i kattehalefamilien.» sier lite alene. Ta med hvordan den ser ut eller hvor den vokser
  const mer = deler.map((d) => d.split('</h2>')).find(([h]) => /beskriv|skildring|utseende|utbred|utbrei|voksested|levevis/i.test(h));
  const fortsettelse = start.length < 100 && mer ? setninger(rens(avsnitt(mer[1])[0] ?? ''), MAKS - start.length) : '';
  return fortsettelse && !start.includes(fortsettelse) ? `${start} […] ${fortsettelse}` : start;
}

/** Om artikkelen er om denne arten, og ikke om slekten eller noe annet med samme navn */
function erOmArten(artikkel, latin) {
  const m = artikkel?.metadata;
  const deres = tekst(m?.scientific_name);
  if (!deres.includes(' ')) return false;
  // Arten kan ha byttet slekt hos den ene: da er det gamle navnet nevnt, eller siste ledd det samme
  const ledd = (n) => n.split(' ')[1]?.slice(0, 5);
  return deres === latin || deres.startsWith(`${latin} `) || tekst(m.scientific_name_other).includes(latin) || ledd(deres) === ledd(latin);
}

async function finn({ navn, latin }) {
  const direkte = navn && (await hent(`https://snl.no/${encodeURIComponent(navn.replaceAll(' ', '_'))}.json`));
  if (direkte && erOmArten(direkte, latin)) return direkte;
  for (const t of (await hent(`https://snl.no/api/v1/search?${new URLSearchParams({ query: latin, limit: 3 })}`)) ?? []) {
    if (t.encyclopedia_id !== 1) continue;
    const a = await hent(t.article_url_json);
    if (tekst(a?.metadata?.scientific_name) === latin) return a;
  }
  return null;
}

const ut = {};
const treff = {};
let neste = 0;
// Fire om gangen, så vi ikke belaster leksikonet
await Promise.all(Array.from({ length: 4 }, async () => {
  while (neste < arter.length) {
    const art = arter[neste++];
    const a = await finn(art);
    const tittel = a?.title.split(/ [–-] /)[0];
    const sitat = a && utdrag(a, tittel, art.gruppe);
    const g = (treff[art.gruppe] ??= { med: 0, uten: [] });
    if (!sitat) {
      g.uten.push(art.navn ?? art.latin);
      continue;
    }
    g.med++;
    // «Store norske leksikon (2005–2007)» og andre verk står også som forfattere
    const av = a.authors.map((f) => f.full_name.trim()).filter((n) => !/\(\d{4}/.test(n));
    ut[art.latin] = { sitat, ...(av.length && { av }), url: a.url, ...(!art.navn && { navn: tittel.toLowerCase() }) };
  }
}));

const latin = Object.keys(ut).sort();
writeFileSync(UT, `{"hentet":"${new Date().toISOString().slice(0, 10)}","arter":{\n${latin.map((l) => `${JSON.stringify(l)}:${JSON.stringify(ut[l])}`).join(',\n')}\n}}\n`);
for (const [g, { med, uten }] of Object.entries(treff)) console.log(`${g}: ${med} av ${med + uten.length}. Uten artikkel om arten: ${uten.sort().join(', ')}`);
