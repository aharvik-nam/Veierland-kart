---
name: Turer på Veierland
description: Et tegnet reisekart over øya – blekk på pergament, med reiseruten i sinober.
colors:
  pergament: "#f2e6c9"
  pergament-lys: "#faf3e1"
  pergament-mork: "#e8d7b0"
  blekk: "#2a1f16"
  sepia: "#66492c"
  sinober: "#a8321c"
  sinober-mork: "#8a2614"
  indigo: "#2f4a7d"
  varsel: "#f3d9a0"
  pigment-historie: "#7c5220"
  pigment-bading: "#23675f"
  pigment-mat: "#9b2f45"
  pigment-natur: "#4d6a23"
typography:
  display:
    fontFamily: "'EB Garamond', 'Iowan Old Style', Georgia, serif"
    fontSize: "1.7rem"
    fontWeight: 600
    lineHeight: 1.1
  kartusj:
    fontFamily: "'EB Garamond', 'Iowan Old Style', Georgia, serif"
    fontSize: "2.05rem"
    fontWeight: 600
    lineHeight: 1
    letterSpacing: "0.06em"
  headline:
    fontFamily: "'EB Garamond', 'Iowan Old Style', Georgia, serif"
    fontSize: "1.1rem"
    fontWeight: 600
  title:
    fontFamily: "'EB Garamond', 'Iowan Old Style', Georgia, serif"
    fontSize: "1.35rem"
    fontWeight: 600
    lineHeight: 1.15
  body:
    fontFamily: "'EB Garamond', 'Iowan Old Style', Georgia, serif"
    fontSize: "18px"
    fontWeight: 400
    lineHeight: 1.4
  label:
    fontFamily: "'EB Garamond', 'Iowan Old Style', Georgia, serif"
    fontSize: "0.92rem"
    fontWeight: 400
rounded:
  ramme: "4px"
  knapp: "8px"
  ark: "14px"
  rund: "50%"
spacing:
  gutter: "18px"
  rad: "8px"
  seksjon: "22px"
components:
  knapp-start:
    backgroundColor: "{colors.sinober}"
    textColor: "{colors.pergament-lys}"
    rounded: "{rounded.knapp}"
    padding: "0 20px"
    height: "50px"
  knapp-start-hover:
    backgroundColor: "{colors.sinober-mork}"
  knapp-sekundaer:
    backgroundColor: "{colors.pergament-lys}"
    textColor: "{colors.blekk}"
    rounded: "{rounded.knapp}"
    height: "46px"
  valg:
    backgroundColor: "{colors.pergament-lys}"
    textColor: "{colors.blekk}"
    rounded: "{rounded.knapp}"
    padding: "8px 14px"
    height: "44px"
  valg-valgt:
    backgroundColor: "{colors.blekk}"
    textColor: "{colors.pergament-lys}"
  kort:
    backgroundColor: "{colors.pergament-lys}"
    textColor: "{colors.blekk}"
    rounded: "{rounded.ramme}"
    padding: "12px 14px"
---

# Design System: Turer på Veierland

## Overview

**Creative North Star: "Reisekartet"**

Turen er en oppdagelsesferd tegnet i blekk på et gammelt kart. Hele flaten er pergament, og kartet er vårt eget håndtegnede eventyrkart over øya: blekkstrek, bakkestreker og sepiaskygge, olivengrønne trekroner og sjø med bølgestreker. Det glir over i papiret mot kanten. Stedsnavnene ligger som eget lag i EB Garamond og dukker opp etter hvor langt man zoomer inn. Reiseruten er det eneste som får sterk farge: sinober, som blekkes inn fra brygga når turen lages og deretter står som fotspor.

Det man ennå ikke har sett, er ukjent land: med en rute er de andre stedene tegnet med blyant (stiplet og blekt). Målet er en milepæl som får sinoberstempel når man er fremme, og fortellinger langs ruten telles som funn. Verden er generisk gammelt håndtegnet kart – ingen navn, runer, figurer eller kartkunst fra kjente bøker.

Lesbarhet ute i sol går foran stemning: all tekst holder WCAG AA mot pergamentet, brødtekst er 17px, og trykkflater er minst 44px.

**Key Characteristics:**
- Pergament bærer hele flaten; kartet er tegnet i blekk med dempede jordfarger.
- Sinober betyr reiseruten og hovedhandlingen – ingenting annet.
- Dobbel rammelinje (strek, papir, strek) rammer inn kartet. Ark som ligger oppå kartet har håndtegnet blekkkant fra `public/ramme/ark.svg` (laget med `verktoy/rammer/tegn_rammer.py`), aldri en rett CSS-boks. Det samme gjelder knapper, kort og stripa nederst: de tegnes med `border-image` fra `public/ramme/knapp-*.svg` (svak, lys, mork, rod, gul, stiplet), med samme penn.
- Ukjent land er blyant; besøkt land er blekk.
- Ikonene er tegnet med samme penn som kartet: ujevn strek med spisse ender; aldri tegn- eller emojiikoner.

## Colors

Jordpigmenter på pergament: blekk og sepia til strek og tekst, sinober til ruten, og dempede pigmenter som lasur for typene.

### Primary
- **Sinober** (#a8321c): reiseruten, «Gå hit», «Start», funne fortellinger, besøkt mål og lenker. Mørk sinober (#8a2614) til kant og hover.

### Neutral
- **Pergament** (#f2e6c9): grunnen under alt – kart og stripa nederst.
- **Lyst pergament** (#faf3e1): kort, valg og knapper som ligger oppå grunnen.
- **Mørkt pergament** (#e8d7b0): hover på lyse knapper og bakgrunn for bilder som lastes.
- **Blekk** (#2a1f16): tekst, rammelinjer, valgte valg og startflagget (14,5:1 mot lyst pergament).
- **Sepia** (#66492c): sekundær tekst, blyantstrek for ukjent land og hjelpetekst (6,6:1 mot pergament).
- **Varsel** (#f3d9a0): bakgrunn for meldinger og statuslinja når man er utenfor ruten.

### Tertiary
- **Pigmentene** for typene, brukt som fyll i milepæler og som lasur (22 % blandet i lyst pergament) i stedsmarkører: historie (#7c5220), bading (#23675f), mat (#9b2f45), natur (#4d6a23), havn (#2f4a7d). Alle har minst 4,9:1 mot pergament.
- **Indigo** (#2f4a7d): deg selv på kartet.

### Named Rules
**The Sinober Rule.** Sinober betyr «veien du skal gå» og «gjør det nå». Et element i sinober som ikke er ruten, en hovedhandling eller noe man har funnet, er en feil.

**The Eventyrkart Rule.** Kartgrunnen er det håndtegnede eventyrkartet (lages med `verktoy/eventyrkart`), til man selv velger noe annet på bladet «Kart». Der kan man bytte til Friluft (Kartverket), Flyfoto (Esri) eller Historisk (Kartverket), se `src/grunnkart.ts`; da vises ikke åser, skog og hus. Utzoomet (zoom 12–14) brukes en enklere tegning av det samme kartet, med færre trær og bakkestreker og uten stier, så øya ikke blir rotete (`ENKEL=1 FLISER_ZOOM=12-14`); fra zoom 15 til 18 brukes en fin utgave i fire ganger oppløsning (`FIN=1 FLISER_ZOOM=15-18`), med bekker, brygger og alle bygninger etter Kartverkets kart på zoom 17. Havet har spredte bølgestreker, og kartet blekner ut rundt øya, så Veierland ligger alene på papiret. Trær, grønn skogbunn og hus med brygger tegnes som egne gjennomsiktige lag (`LAG=1`, til `public/eventyrkart-traer`, `-skog` og `-hus`). Med lagknappen øverst til høyre i kartet velger man skogen som tegnede trær, grønn skogbunn (en mild olivengrønn vannfarge med mørkere kant) eller av, og slår hus og stedsnavn av og på. Valget huskes. Under «Sol og vind» (src/forhold) vises sol og skygge regnet ut fra Kartverkets høydemodell (`public/terreng/hoyde.bin`): skygge på åpen mark som kjølig blågrå vannfarge med lett indigoskravur, sol som varm gyllen tone; skogen får en svakere skyggefarge uten skravur, siden trærne ikke tegnes så lenge sola er på. Vind og le vises som korte, bølgende blekkstreker som driver i vindretningen, også over land og tretopper, og stilner i le bak åser og knauser. Lesiden får en varm, lys rosa oker vannfarge, som et lunt sted i solveggen; den regnes ut fra horisonten mot vinden over 300 m, med fullt le fra 7°. På land teller bakken alene, fordi skogen tar av for vinden nesten overalt og ville gjort hele øya lun; på vannet teller også skogen langs land, så man ser hvilke viker og badeplasser som er lune. Strekene driver etter klokka, like fort på alle skjermer. Farger, skravur og vindstreker er festet til kartet og følger det når man drar og zoomer; de skal aldri bli hengende igjen eller forsvinne. Været hentes fra Meteorologisk institutt. Så lenge sol eller vind er på, bytter kartet til kartomrisset (`OMRISS=1`, til `public/eventyrkart-omriss`): papir, hav, kyst, bekker, brygger, veier og stier, uten åser, skog, åker, myr og hus, så skygge og vindstreker er lette å lese; skog- og husvalgene dempes så lenge. Omrisset er tenkt som et eget lag som senere også kan slå av alle tegningene i kartet. En glidebryter viser forholdene fram til 18 timer fram i tid, og arket sier vindstyrke, retning, temperatur i luft og sjø og når sola går ned. Alt som ligger på kartet skal se tegnet ut på samme papir: blekkstrek, papirfyll og en liten sepiaskygge ned mot høyre, som trærne har. Havet fortsetter utenfor kartbitene (`verktoy/hav`): strekene blir glissere og svakere og er borte omtrent to kilometer fra øya, uten synlig kant. Nabokystene er bare en svak strek, så øya ligger der alene.

## Typography

**Én skrift:** EB Garamond (med Georgia som reserve), som på eventyrkartet: halvfet (600) til titler, tall, stedsnavn og kartusjen, vanlig (400) til brukstekst og fet (700) til knapper. Garamond har lave småbokstaver, så brødteksten er 18px for å leses ute i sol.

Ingen kapitéler. Kursiv bare i stedsnavn på kartet, som på eventyrkartet.

### Hierarchy
- **Kartusj** (600, 2.05rem, 1, 0.06em): øyas navn skrevet rett på kartet; undertittelen i kursiv.
- **Title** (600, 1.2–1.45rem, 1.15): navn på sted og fortelling, og målet i stripa nederst.
- **Body** (400, 18px, 1.4): alt annet.
- **Label** (400–700, 0.86–0.95rem): klokkeslett, km, typer og hjelpetekst i sepia.

## Layout

Mobil først. Kartet fyller skjermen; nederst ligger en stripe papir med forsiden, eller målet med lengde, gangtid og «Start». CSS-variabelen `--ark` holder stripas høyde, og knapper på kartet følger den. På iPad og PC (minst 700 × 500 px, `src/bredSkjerm.ts`) står alt dette i et fast panel til venstre, 330–400px bredt, og kartet får hele høyden ved siden av; se «Panelet». På en telefon på tvers er stripa et smalt ark (520px) midt nederst. Det finnes ingen planlegging og ikke noe panel: man trykker på et sted, kortet kommer opp i stripa, og man trykker «Gå hit».

## Elevation & Depth

Dybde er papir på papir: kort, kartusj og statuslinje ligger på kartet med en kort, varm skygge. Dobbel rammelinje gir mer struktur enn skygge.

**Shadow Vocabulary**
- `0 2px 6px rgba(42, 31, 22, 0.22)`: knapper og kort som ligger på kartet.
- `inset 0 0 0 3px <papir>, inset 0 0 0 4px <blekk eller strek>`: den indre linja i dobbel ramme.
- `0 -10px 28px rgba(42, 31, 22, 0.22)`: stripa nederst.
- Kartet har en svak vignett mot kantene (radial, sepia 22 %).

## Shapes

Rette, trykte former. Rammer og kort har nesten skarpe hjørner (4px); knapper 8px; stripa nederst 14px øverst. Markører, kompass og klynger er sirkler. Strek er 1,5px blekk; blyant er stiplet sepia.

## Components

**Gå hit og Start.** Hovedhandlingen: sinober med lyst pergament, 50px høy, 8px hjørner, gående-ikon foran teksten. Mørkere sinober ved hover; trykkes inn (scale 0.97).

**Forsiden.** Ligger i stripa nederst, aldri som en egen side foran kartet. Velkomsten har én rød knapp («Jeg skal til øya») og én lys. Etterpå er den bladet «Turer»: en rad med ikoner i interessenes farger, og ferga lengst til høyre bak en tynn strek. Lister (avganger og steder) er rader med tynne streker mellom, uten bokser: det viktigste til venstre i EB Garamond, tid og avstand til høyre i sepia. Den neste ferga er størst, med tiden igjen i sinober. Når en skjerm er åpen, vises ikke tittelen «Veierland», for da er kartet lavt. Velger man en type steder, viser kartet bare dem, med navn der det er plass.

**Fergekaier.** Fylt med indigo og litt større enn stedene. De tegnes et stykke ute i sjøen, så de ikke dekker stedene på land. Stedet som har kortet oppe, får en ring i sinober.

**Kort (sted og fortelling).** Kortet vises i stripa nederst, aldri som en boble over kartet: stripa vokser opp til kortet når man trykker på et sted eller en fortelling, og kartet ligger i ro. Bare hvis kortet dekker punktet, flyttes kartet så mye som trengs. Typelinje, tittel i EB Garamond, og teksten. Kortene viser ikke bilder foreløpig. Bildene som finnes, er blekktegninger i kartets stil (vannfarge, skravur i skyggene og blekkstrek langs de tydelige formene), laget fra fotoene med `verktoy/tegninger/tegn_bilder.py`. De blekner ut i papiret og har ingen ramme. Krediteringen er «Tegnet etter foto av …» med lisensen. Kortet kommer lite opp, med typelinje, navn og knappen («Gå hit», eller «Les opp» og «Funn x av y»), så kartet er synlig. Et håndtak øverst viser at det kan dras: drar man det opp (eller trykker på det), kommer teksten, høyst 55 % av skjermen, og teksten ruller. Drar man et lite kort ned, lukkes det. Fortellinger som dukker opp på tur, kommer i det samme kortet. Lukkes med krysset, ved å dra det ned eller ved å trykke på kartet.

**Bladene.** Stripa har fire blader man sveiper mellom eller trykker på: Turer, Natur, Kart og Vær, i den rekkefølgen. Det valgte er understreket med sinober. På øya åpner appen på Natur, ellers på Turer. Stripa er så høy som bladet man ser på. Med en rute ligger bladene sammenlagt til bare navnene under målet, og Turer er borte; et trykk åpner et blad, og et trykk til legger det sammen.

**Panelet (iPad og PC).** Som tegnforklaringen ved siden av et trykt kart: det samme arket, uten kant eller skygge, for rammen rundt kartet er skillet. Øverst øyas navn, så målet når man har en rute, og så bladene, som alltid står der. Kort og lister åpnes under bladnavnene med hele teksten, uten håndtak å dra i, og «Gå hit» står rett under teksten. «Turer» viser det man kan gjøre som rader, med de neste fergene under. Med en rute heter bladet «Fortellinger» og viser fortellingene langs veien med avstanden dit; de funne har sinober bok.

**Brytere (Kart og Vær).** Ikon i en ring med navnet under; på er fylt med blekk. Trær og skogbunn utelukker hverandre. «Høyder» bytter de tegnede åsene med brune høydekurver for hver 5. meter, kraftigere på de hele tierne, med tall fra 200 m-målestokken og innover. Bladet «Vær» viser været nå, og når sol eller vind er på: klokkeslettet og én linje om hva skravuren, strekene og le-fargen betyr. Da viser kartet bare omrisset.

**Øya i 3D.** En egen bryter til høyre for kartene på bladet «Kart», for den virker sammen med alle fire: fylt med blekk når den er på. Kartet man har valgt, ligger over høydene. På det tegnede er trærne og husene reist opp som papirfigurer som alltid vender mot deg; ingen ny strek, ingen blanke flater og ingen skygger som ikke er tegnet. Åsene er halvannen gang så høye som de er, og det står på bladet; lyset regnes som om de var tre ganger så høye, så formene synes uten at øya blir et fjellandskap. Friluftskartet blekner ut i papiret som en akvarell; flyfotoet går over i mørk sjø, ellers ligger det som en firkant på bordet, og det får svakere lys fordi det har egne skygger. Lar et kart seg ikke hente, vises det tegnede, og linja nederst sier det. Med sol eller vind på ligger omrisset over høydene, uten skog og hus, som på det flate kartet. Lyset i åsene kommer da fra der sola står, skyggen på åpen mark har den samme indigoskravuren, og vindstrekene driver over bakken og blir borte i le. Skravuren og strekene er like tynne på skjermen uansett hvor nær man er. Bryteren «3D» står også ved klokkeslettet på bladet «Vær». Kartet reiser seg fra flatt når det åpnes (1,6 s; med en gang ved prefers-reduced-motion). Ikonene er de samme som på kartet, løftet 16px på en blekkstrek ned til stedet; fergekaien, målet og det valgte stedet får lengre strek når de ellers ville dekket noe. Ruten er den samme sinoberstreken, lagt over bakken. Kompassrosa dreier med øya og snur den mot nord når man trykker. «Flatt kart» øverst til høyre går tilbake. På tur vises alltid det flate kartet.

**Naturen.** Fire artsgrupper med hver sin farge: fugler plomme (#6d3b66), planter skoggrønt, sopp rustrødt, dyr brunt. Fuglene er ikke indigo, for det er fargen på «her er du». Prikkene i kartet er fylte og myke, større når flere arter er funnet der, og stedene er skjult så lenge. Listene viser det man kan se nå først, så «Senere på året». Artskortet har et foto i farger i full bredde (3:2), for det er fargene man kjenner arten igjen på, med fotograf og lisens rett under; alle listene har det samme fotoet i en liten sirkel. Uten foto vises gruppens ikon. Så kommer kjennetegnet i halvfet, og året som tolv streker der blekk er tiden arten er lettest å se og sinober er måneden nå.

**Øyas navn** står øverst på kartet når man ser hele øya, og blekner bort når man zoomer inn, så det ikke dekker kartet.

**Kartusj.** Øyas navn øverst til venstre, skrevet rett på kartet uten boks: en myk papirtone bak og en kalligrafisk sving (`public/ramme/sving.svg`) under navnet. Skjules på tur, når kartet trenger plassen.

**Målestokk.** Som på eventyrkartet: et bånd med vekselvis blekk og papir, med lengden i EB Garamond over.

**Papir.** Stripa og kartets bakgrunn har den samme svake papirstrukturen som kartet (`public/papir.webp`).

**Kompassrose.** Knappen som viser hvor du er: 60px, blekkrose med sinober nordspiss, dreier litt ved hover. Får appen ikke posisjonen, sier statuslinja hvorfor; aldri en `alert`. På tur følger kartet deg til du flytter det selv. Da kommer knappen «Følg meg» over kompasset.

**Kilder.** «Tegnet etter © Kartverket · veier © OpenStreetMap» står skrevet på papiret rett over stripa, alltid synlig, med en myk papirtone bak og uten kant. Kilden til været står på bladet «Vær», og kilden til artene på artskortet og nederst i lista over alle artene.

**Milepæler og markører.** Steder er papirmedaljonger: blekkring, en tynn indre ring og ikonet i typens pigment, og en liten sepiaskygge. Målet er en sirkel fylt med typens pigment og typens ikon; når man er fremme, blir det sinober med hake. Med en rute blir de andre stedene blyant (stiplet, blekt). Fortellinger er en liten bok: stiplet til den er funnet, sinober etterpå.

**Reiseruten.** Sinober, 5px, med lys papirkant (11px) under. Blekkes inn på 1,1s (stroke-dashoffset), og står så som fotspor (`0.1 11`, rund ende). Uten bevegelse (prefers-reduced-motion) står fotsporene med en gang.

## Do's and Don'ts

### Do:
- **Do** legge alt på pergament (#f2e6c9) og bruke blekk (#2a1f16) til tekst og strek.
- **Do** bruke sinober (#a8321c) bare til ruten, hovedhandlingen og det man har funnet eller besøkt.
- **Do** tegne nye ikoner som SVG-strek i `ikoner.tsx` (24×24, strek 2, runde ender) og kjøre `verktoy/ikoner/tegn_ikoner.py`, som tegner dem om med kartets penn.
- **Do** holde brødtekst på 18px og trykkflater på minst 44px; dette brukes ute i sol.
- **Do** vise ukjent land med stiplet sepia og besøkt land med hel strek.

### Don't:
- **Don't** bruke andre kartfliser enn eventyrkartet, eller flate, fargede nåler.
- **Don't** bruke tegn eller emoji som ikoner (✕ ▶ ★ ✓ 🚶).
- **Don't** legge små etiketter med store bokstaver over titler.
- **Don't** låne navn, runer, figurer eller kartkunst fra kjente bøker og filmer; verden er generisk gammelt kart.
- **Don't** legge kort inne i kort; skill med linjer og luft.
- **Don't** bruke andre skrifter enn EB Garamond, kapitéler, eller kursiv utenfor stedsnavn på kartet.
