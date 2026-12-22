# Turer på Veierland

Planlegg en gåtur på Veierland etter hva dere er interessert i, eller velg en av de ferdige turene.

- **Planlegg tur:** velg startpunkt (Vestgården, Tangen eller min posisjon), interesser og tid (1–4 t).
  Appen lager en rundtur langs veier og stier, med stopp, klokkeslett og opphold. Turen kan deles som lenke.
- **Fortellinger underveis:** stedsnavn og lokalhistorie langs ruten står mellom stoppene i lista.
- **Spill av turen:** en gående figur følger ruten i kartet og stopper ved stopp og fortellinger.
- **Velg i kartet:** trykk på et sted for å se mer og legge det til i turen, eller fjerne det. Man kan også begynne med blanke ark og velge alle stedene selv. Stedene har ikon etter type.
- **Arket på mobil:** panelet kan dras (eller trykkes) mellom lavt, halvt og høyt, så kartet kan bli nesten hele skjermen.
- **På tur:** «Start turen» følger posisjonen din (GPS), viser neste stopp og avstand, sier fra om du er kommet bort fra ruten, og viser fortellingene når du går forbi (med en kort vibrering) og leser dem høyt. Opplesningen kan slås av med høyttaler-knappen. Skjermen holdes våken mens du går.
- **Avhuking:** på tur hukes et stopp av når dere kommer fram, i kartet og i listen. Man kan også trykke på nummeret i listen. Hakene huskes resten av dagen.
- **Funn:** fortellingene dere går forbi på tur, telles som funn («Funn 3 av 14»). Funne fortellinger blir røde i kartet og listen, og huskes resten av dagen.
- **Les opp:** hver fortelling har en «Les opp»-knapp, i listen og i kortet i kartet. Stemmen er telefonens egen; norsk stemme brukes når telefonen har en.
- **Hjemskjerm:** appen kan legges på hjemskjermen og åpnes da i fullskjerm som en vanlig app. Appen viser et tips om hvordan (iPhone: Del → «Legg til på Hjem-skjerm»; Android: «Legg til»-knapp).
- **Ferdige turer:** de 6 turene fra den forrige versjonen av appen, med høydeprofil.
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
| `src/planlegg.ts` | Lager en planlagt tur ut fra startpunkt, interesser og tid |
| `src/veinett.ts` | Veinettet og korteste vei mellom to punkter |
| `src/interesser.ts` | De 5 interessene, med farge, ikon og opphold |
| `src/steder.ts` | Stedene og fergekaiene |
| `src/fortellinger.ts` | Finner fortellingene turen går forbi |
| `src/avspilling.ts` | Hvor man er på turen under avspilling |
| `src/lenke.ts` | Delelenke: valgene lagres i nettadressen |
| `src/bilder.ts` | Bilder av steder og fortellinger, med fotograf og lisens |
| `public/bilder/` | Bildefilene |
| `src/besokt.ts` | Avhuking av stopp og funne fortellinger, husket resten av dagen |
| `src/ikoner.tsx`, `src/Kompass.tsx` | Ikonene og kompassrosa, tegnet som SVG |
| `src/style.css` | Utseendet (se [DESIGN.md](DESIGN.md)) |
| `src/opplesning.ts` | Leser fortellinger høyt med telefonens talestemme |
| `src/brukHjemskjerm.ts` | Tipset om å legge appen på hjemskjermen |
| `public/` | Appikon og `manifest.webmanifest` for hjemskjermen |
| `src/App.tsx`, `src/PlanleggTur.tsx`, `src/FerdigeTurer.tsx`, `src/Kart.tsx` | Skjermbildene |
| `src/data/steder.json` | **Alle steder.** Legg til nye her |
| `src/data/fortellinger.json` | **Alle fortellinger** (stedsnavn og lokalhistorie). Legg til nye her |
| `src/data/veinett.json` | Veier og stier fra OpenStreetMap |
| `src/data/turer.json` | De ferdige turene |
| `scripts/lag-veinett.mjs` | Henter veinettet på nytt fra OpenStreetMap |

## Legge til et sted

Legg til en linje i `src/data/steder.json`:

```json
{ "navn": "Navn på stedet", "interesse": "bading", "beskrivelse": "Kort tekst.", "lat": 59.15, "lng": 10.35 }
```

Legg til `"anbefalt": true` for steder som er verdt en omvei. De velges foran nærmere steder når tiden rekker.

`interesse` er en av `historie`, `bading`, `mat`, `natur` og `havn`. Steder lenger enn 150 m fra en sti blir ikke med i planlagte turer.

## Legge til et bilde

Legg bildefilen i `public/bilder/` (helst ca. 960 px bred JPEG) og legg til `bilde` på stedet i `src/data/steder.json` eller fortellingen i `src/data/fortellinger.json`:

```json
"bilde": { "fil": "kjolholmasen.jpg", "fotograf": "Ditt navn" }
```

For bilder fra andre, ta med lisens og hvor det er hentet fra, f.eks. `"lisens": "CC BY-SA 4.0", "kilde": "https://commons.wikimedia.org/wiki/File:…"`. Fotograf og lisens vises under bildet. Bildene som er med nå, er fra Wikimedia Commons.
