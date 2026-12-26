# Turer på Veierland

Et tegnet kart over Veierland. Trykk på et sted, og appen viser veien dit til fots.

- **Forside:** første gang spør appen om du skal til øya eller er der. Skal du dit, ser du de neste fergene; er du der, velger du hva du har lyst til og får en liste over steder med gangtid. Etterpå er forsiden en smal rad nederst: Bade, Spise, Natur, Historie og neste ferge.
- **Ferge:** de neste avgangene til øya og hjem, siste ferge i dag, og hvilke turer som må bestilles. Fergekaiene ferga går til, står i kartet. Tidene hentes fra fergeappen (`veierland-ferge`), så de oppdateres bare der.
- **Gå hit:** trykk på et sted i kartet for å se bilde og beskrivelse, og trykk «Gå hit». Er du på øya, går ruten fra der du står og turmodus starter av seg selv; ellers går den fra fergekaien nærmest deg, og du trykker «Start» når du er der. Stripa nederst viser lengde og gangtid.
- **Fortellinger underveis:** stedsnavn og lokalhistorie langs ruten vises som små bøker i kartet.
- **Kartlag:** knappen øverst til høyre åpner små ikoner som slår sol og skygge, vind og le, skog, hus og stedsnavn av og på. Forklaringen på sol og vind står i kortet nederst.
- **På tur:** appen følger posisjonen din (GPS), viser hvor langt det er igjen, sier fra om du er kommet bort fra ruten, og viser fortellingene når du går forbi (med en kort vibrering) og leser dem høyt. Opplesningen kan slås av med høyttaler-knappen. Skjermen holdes våken mens du går.
- **Avhuking:** målet hukes av i kartet når dere kommer fram, og haken huskes resten av dagen.
- **Funn:** fortellingene dere går forbi på tur, telles som funn («Funn 3 av 14»). Funne fortellinger blir røde i kartet, og huskes resten av dagen.
- **Les opp:** hver fortelling har en «Les opp»-knapp i kortet. Stemmen er telefonens egen; norsk stemme brukes når telefonen har en.
- **Hjemskjerm:** appen kan legges på hjemskjermen og åpnes da i fullskjerm som en vanlig app.
- Hold fingeren på kartet (eller høyreklikk) for å se koordinatene til et punkt.

Ordene appen bruker står i [GLOSSARY.md](GLOSSARY.md).

Utseendet er et tegnet reisekart: blekk på pergament, med reiseruten i sinober. Farger, skrift og regler står i [DESIGN.md](DESIGN.md).

## Kom i gang

```bash
npm install
npm run dev      # åpner appen på http://localhost:5173
npm test         # kjører testene
npm run build    # lager ferdig versjon i dist/
```

## Oppbygning

| Fil | Innhold |
| --- | --- |
| `src/rute.ts` | Ruten til et sted: startpunkt, korteste vei, lengde og gangtid |
| `src/veinett.ts` | Veinettet og korteste vei mellom to punkter |
| `src/interesser.ts` | Typene steder, med farge og ikon |
| `src/steder.ts` | Stedene |
| `src/Meny.tsx`, `src/forsidevalg.ts` | Forsiden i stripa nederst, og hva man valgte sist |
| `src/navnelapper.ts` | Hvor navnene får plass når bare én type steder vises |
| `src/ferge/ferge.ts` | Fergekaiene, og neste avganger til øya og hjem |
| `src/ferge/ruter.ts` | Regner ut avganger fra rutetidene. Samme regler som i fergeappen |
| `src/ferge/rutedata.ts` | Henter rutetidene fra fergeappen og husker dem |
| `src/data/fergetider.json` | Kopi av rutetidene, brukt første gang og uten nett |
| `src/lagretRute.ts` | Husker ruten resten av dagen, om telefonen lukker siden |
| `src/fortellinger.ts` | Finner fortellingene turen går forbi |
| `src/bilder.ts` | Bilder av steder og fortellinger, med fotograf og lisens |
| `public/bilder/` | Bildefilene |
| `src/besokt.ts` | Avhuking av mål og funne fortellinger, husket resten av dagen |
| `src/ikoner.tsx`, `src/Kompass.tsx` | Ikonene og kompassrosa, tegnet som SVG |
| `src/style.css` | Utseendet (se [DESIGN.md](DESIGN.md)) |
| `src/opplesning.ts` | Leser fortellinger høyt med telefonens talestemme |
| `public/` | Appikon og `manifest.webmanifest` for hjemskjermen |
| `src/App.tsx`, `src/Kart.tsx` | Skjermbildene |
| `src/data/steder.json` | **Alle steder.** Legg til nye her |
| `src/data/fortellinger.json` | **Alle fortellinger** (stedsnavn og lokalhistorie). Legg til nye her |
| `src/data/veinett.json` | Veier og stier fra OpenStreetMap |
| `scripts/lag-veinett.mjs` | Henter veinettet på nytt fra OpenStreetMap |
| `scripts/hent-fergetider.mjs` | Henter kopien av rutetidene på nytt fra fergeappen |

## Legge til et sted

Legg til en linje i `src/data/steder.json`:

```json
{ "navn": "Navn på stedet", "interesse": "bading", "beskrivelse": "Kort tekst.", "lat": 59.15, "lng": 10.35 }
```

Legg til `"anbefalt": true` for steder som er verdt en omvei. De får en stjerne på kortet.

`interesse` er en av `historie`, `bading`, `mat`, `natur` og `havn`. Steder lenger enn 150 m fra en sti får «Kan ikke nås til fots» i stedet for «Gå hit».

## Legge til et bilde

Legg bildefilen i `public/bilder/` (helst ca. 960 px bred JPEG) og legg til `bilde` på stedet i `src/data/steder.json` eller fortellingen i `src/data/fortellinger.json`:

```json
"bilde": { "fil": "kjolholmasen.jpg", "fotograf": "Ditt navn" }
```

For bilder fra andre, ta med lisens og hvor det er hentet fra, f.eks. `"lisens": "CC BY-SA 4.0", "kilde": "https://commons.wikimedia.org/wiki/File:…"`. Fotograf og lisens vises under bildet. Bildene som er med nå, er fra Wikimedia Commons.
