# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

Mobilweb først (brukes på telefonen ute på øya), men skal også fungere på større skjerm. Kan legges på hjemskjermen og åpnes i fullskjerm.

## Users

Primært dagsbesøkende og turister som tar ferga til Veierland og ikke kjenner øya. De står gjerne på fergekaia (Vestgården eller Tangen) med et begrenset antall timer før ferga går tilbake, og vil vite hva de rekker å se og hvordan de går.

## Product Purpose

Lager en rundtur på Veierland ut fra hvor man starter, hva man er interessert i (historie og kulturminner, bading, mat og kafé, natur, havn og sjø) og hvor mye tid man har – eller ut fra steder man velger selv i kartet. Underveis følger appen posisjonen, viser neste stopp og forteller stedsnavn og lokalhistorie når man går forbi.

Appen lykkes når besøkende:
- rekker ferga – turen passer tiden de har, og de er tilbake på kaia i tide
- finner stedene – badeplasser, kafeer og kulturminner – uten å gå seg bort
- lærer lokalhistorie og stedsnavn mens de går

Den skal erstatte den gamle appen på veierland-kart.vercel.app når den er testet på øya.

## Positioning

En turplanlegger laget for én bestemt øy: ruter langs Veierlands egne veier og stier (OpenStreetMap), med lokale stedsnavn og fortellinger knyttet til punktene man faktisk går forbi. Ikke en generell kartapp.

## Operating Context

- Ute, til fots, med telefonen i hånda; ofte sol og gjenskinn, gjerne med barn eller i følge.
- God 5G-dekning på øya.
- Bruken starter typisk ved fergekaia; tidspunktet for ferga tilbake styrer turen.
- Turer kan deles som lenke (valgene ligger i nettadressen).

## Capabilities and Constraints

- Planlegg tur: startpunkt, interesser og tid → forslag med stopp, opphold, lengde og tid tilbake; «Vis et annet forslag».
- Egne steder: velg og fjern steder i kartet; turen går innom akkurat dem i korteste rekkefølge.
- Spill av turen som animasjon i kartet.
- På tur: GPS-posisjon, neste stopp, avvik fra ruten, fortellinger som dukker opp og leses høyt (kan slås av), avhuking av besøkte stopp som huskes ut dagen.
- Ingen innlogging, konto eller server: alt kjører i nettleseren.
- Begreper: se GLOSSARY.md (Planlagt tur, Interesse, Sted, Anbefalt sted, Stopp, Opphold, Egne steder, Startpunkt, Fortelling, På tur, Besøkt, Opplesning).
- Stack: Vite, React, TypeScript, Leaflet; driftes på Vercel.
- Ikke avgjort: om appen skal ha engelsk tekst for utenlandske turister (all tekst er norsk i dag); fergetider i appen.

## Brand Commitments

- Navnet: «Veierland» (kortnavn) / «Turer på Veierland».
- Ingen innlogging – appen skal virke med en gang.

## Evidence on Hand

- Steder: `src/data/steder.json` (20 steder), fortellinger: `src/data/fortellinger.json` (69 stedsnavn og lokalhistorie), veinett: `src/data/veinett.json`.
- Bilder: 7 fritt lisensierte bilder fra Wikimedia Commons i `public/bilder/` (fotograf og lisens i dataene). De fleste steder mangler bilde; ikke bruk bilder uten kjent lisens.
- Appikon: `public/ikon.svg`, `public/ikon-*.png`.
- Ingen brukeromtaler, besøkstall eller pressedekning – ikke finn på slikt.

## Product Principles

1. Tiden styrer: alt skal hjelpe den besøkende å bruke timene på øya godt og rekke ferga.
2. Kartet først, telefonen i hånda: det viktigste skal kunne leses og brukes med én hånd, ute, i farten.
3. Øya forteller: lokale stedsnavn og historie er det som gjør turen til noe mer enn en rute.
4. Med en gang: ingen konto, ingen oppsett – åpne lenken og gå.
5. Ærlig om øya: bare ekte steder, ekte fakta og bilder med kjent opphav.

## Accessibility & Inclusion

Mål: WCAG AA-kontrast (allerede tilpasset i fargene). Store trykkflater for bruk utendørs. Opplesning av fortellinger lar folk lytte i stedet for å lese mens de går.
