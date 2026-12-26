# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

Mobilweb først (brukes på telefonen ute på øya), men skal også fungere på større skjerm. Kan legges på hjemskjermen og åpnes i fullskjerm.

## Users

Primært dagsbesøkende og turister som tar ferga til Veierland og ikke kjenner øya. De står gjerne på fergekaia (Vestgården eller Tangen) med et begrenset antall timer før ferga går tilbake, og vil vite hva de rekker å se og hvordan de går.

## Product Purpose

Viser Veierland som et tegnet kart med badeplasser, kafeer, kulturminner, natur og havner. Man trykker på et sted og får veien dit til fots, fra der man står eller fra fergekaia. Underveis følger appen posisjonen, viser hvor langt det er igjen og forteller stedsnavn og lokalhistorie når man går forbi. De fleste vil bare finne fram til ett sted, så kartet får skjermen; det finnes ingen turplanlegging.

Appen lykkes når besøkende:
- ser med en gang hva som finnes på øya, og hvor langt det er dit
- finner stedene – badeplasser, kafeer og kulturminner – uten å gå seg bort
- lærer lokalhistorie og stedsnavn mens de går

Den skal erstatte den gamle appen på veierland-kart.vercel.app når den er testet på øya.

## Positioning

Et turkart laget for én bestemt øy: ruter langs Veierlands egne veier og stier (OpenStreetMap), med lokale stedsnavn og fortellinger knyttet til punktene man faktisk går forbi. Ikke en generell kartapp.

## Operating Context

- Ute, til fots, med telefonen i hånda; ofte sol og gjenskinn, gjerne med barn eller i følge.
- God 5G-dekning på øya.
- Bruken starter typisk ved fergekaia.

## Capabilities and Constraints

- Forside: skal du til øya (fergetider), er du der (hva har du lyst til?), eller vil du bare se kartet. Rutetidene kommer fra fergeappen og vedlikeholdes bare der.
- Gå hit: trykk på et sted → korteste vei til fots fra der du står (på øya) eller fra nærmeste fergekai, med lengde og gangtid.
- På tur: GPS-posisjon, avstand og tid igjen, avvik fra ruten, fortellinger som dukker opp og leses høyt (kan slås av), målet hukes av når man er fremme og huskes ut dagen.
- Natur: arter som er funnet på øya, hva man kan se nå, og omtrent hvor. Viser aldri stedet for truede arter.
- Kart og vær: skog, hus og stedsnavn av og på, høydekurver i stedet for de tegnede åsene; været nå, sol og skygge, vind og le.
- Ingen turplanlegging (rundturer, interesser, tid): fjernet fordi folk flest bare vil gå til ett sted.
- Ingen innlogging, konto eller server: alt kjører i nettleseren.
- Begreper: se GLOSSARY.md (Sted, Interesse, Anbefalt sted, Gå hit, Rute, Mål, Startpunkt, Fortelling, På tur, Besøkt, Funn, Opplesning).
- Stack: Vite, React, TypeScript, Leaflet; driftes på Vercel.
- Ikke avgjort: om appen skal ha engelsk tekst for utenlandske turister (all tekst er norsk i dag).

## Brand Commitments

- Navnet: «Veierland» (kortnavn) / «Turer på Veierland».
- Ingen innlogging – appen skal virke med en gang.

## Evidence on Hand

- Steder: `src/data/steder.json` (20 steder), fortellinger: `src/data/fortellinger.json` (69 stedsnavn og lokalhistorie), veinett: `src/data/veinett.json`.
- Bilder: 7 fritt lisensierte bilder fra Wikimedia Commons i `public/bilder/` (fotograf og lisens i dataene). De fleste steder mangler bilde; ikke bruk bilder uten kjent lisens.
- Appikon: `public/ikon.svg`, `public/ikon-*.png`.
- Ingen brukeromtaler, besøkstall eller pressedekning – ikke finn på slikt.

## Product Principles

1. Ett trykk: trykk på et sted, og du får veien dit.
2. Kartet først, telefonen i hånda: det viktigste skal kunne leses og brukes med én hånd, ute, i farten.
3. Øya forteller: lokale stedsnavn og historie er det som gjør turen til noe mer enn en rute.
4. Med en gang: ingen konto, ingen oppsett – åpne lenken og gå.
5. Ærlig om øya: bare ekte steder, ekte fakta og bilder med kjent opphav.

## Accessibility & Inclusion

Mål: WCAG AA-kontrast (allerede tilpasset i fargene). Store trykkflater for bruk utendørs. Opplesning av fortellinger lar folk lytte i stedet for å lese mens de går.
