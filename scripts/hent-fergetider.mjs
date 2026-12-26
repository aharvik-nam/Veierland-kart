// Henter rutetidene fra fergeappen (veierland-ferge) til src/data/fergetider.json.
// Appen henter dem også selv når den åpnes; denne kopien brukes uten nett og første gang.
//   node scripts/hent-fergetider.mjs
import { writeFile } from 'node:fs/promises';

const svar = await fetch('https://veierland-ferge.vercel.app/timetable.json');
if (!svar.ok) throw new Error(`Fikk ${svar.status} fra fergeappen`);
const tider = await svar.json();
if (tider.version !== 1) throw new Error(`Ukjent format: version ${tider.version}`);
await writeFile(new URL('../src/data/fergetider.json', import.meta.url), JSON.stringify(tider));
console.log(`Rutetider fra ${tider.generated}`);
