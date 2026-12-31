# Turer på Veierland

Et tegnet kart over Veierland. Trykk på et sted, og appen viser veien dit til fots.

- **Forside:** første gang spør appen om du skal til øya eller er der. Skal du dit, ser du de neste fergene; er du der, velger du hva du har lyst til og får en liste over steder med gangtid. Etterpå er forsiden fire blader nederst, som du sveiper mellom: Turer (bade, spise, historie og neste ferge), Natur, Kart og Vær. Er du på øya, åpner den på Natur.
- **Natur:** fugler, planter, sopp og dyr som er funnet på Veierland. Lista viser hva du kan se nå og hva som kommer senere på året, og prikkene i kartet viser omtrent hvor. Trykk på en prikk for å se hva som er funnet der. Truede og sårbare arter får ikke sted.
- **Ferge:** de neste avgangene til øya og hjem, siste ferge i dag, og hvilke turer som må bestilles. Fergekaiene ferga går til, står i kartet. Tidene hentes fra fergeappen (`veierland-ferge`), så de oppdateres bare der.
- **Gå hit:** trykk på et sted i kartet for å se bilde og beskrivelse, og trykk «Gå hit». Er du på øya, går ruten fra der du står og turmodus starter av seg selv; ellers går den fra fergekaien nærmest deg, og du trykker «Start» når du er der. Stripa nederst viser lengde og gangtid.
- **Fortellinger underveis:** stedsnavn og lokalhistorie langs ruten vises som små bøker i kartet.
- **Kart og vær:** på bladet «Kart» slår du skog, hus og stedsnavn av og på, og «Høyder» bytter de tegnede åsene med høydekurver. Der kan du også bytte til friluftskart, flyfoto eller et historisk kart; uten nett vises det tegnede kartet i stedet for dem. På «Vær» ser du været nå, og kan tegne sol og skygge eller vind og le på kartet for klokkeslettet du velger.
- **På tur:** appen følger posisjonen din (GPS), viser hvor langt det er igjen, sier fra om du er kommet bort fra ruten, og viser fortellingene når du går forbi (med en kort vibrering) og leser dem høyt. Opplesningen kan slås av med høyttaler-knappen. Skjermen holdes våken mens du går.
- **Avhuking:** målet hukes av i kartet når dere kommer fram, og haken huskes resten av dagen.
- **Funn:** fortellingene dere går forbi på tur, telles som funn («Funn 3 av 14»). Funne fortellinger blir røde i kartet, og huskes resten av dagen.
- **Les opp:** hver fortelling har en «Les opp»-knapp i kortet. Stemmen er telefonens egen; norsk stemme brukes når telefonen har en.
- **iPad og PC:** menyen, stedene og fortellingene står i et fast panel til venstre, og kartet har hele høyden ved siden av. Når du har en rute, viser panelet alle fortellingene langs veien.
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
| `src/Blader.tsx` | Bladene i stripa nederst som man sveiper mellom; i panelet på iPad og PC står de fast |
| `src/bredSkjerm.ts` | Når skjermen er stor nok til panelet |
| `src/Fortellingsliste.tsx` | Fortellingene langs ruten, i panelet |
| `src/Meny.tsx`, `src/forsidevalg.ts` | Velkomsten, ferga, listene over steder og bladet «Turer» |
| `src/Natur.tsx`, `src/natur.ts` | Bladet «Natur», artslistene og artskortene |
| `src/Kartbrytere.tsx`, `src/Vaer.tsx` | Bladene «Kart» og «Vær» |
| `src/kartlag.ts` | Valgene på bladet «Kart» |
| `src/tred/` | Øya i 3D: `scene.ts` tegner den med three.js og lastes først når den åpnes, `merkelag.ts` legger ikonene, navnene og ruten oppå, `kartbilde.ts` setter sammen friluftskartet, flyfotoet og det historiske kartet til bakken, `forhold3d.ts` tegner sol og vind, og `landskap.ts` regner |
| `public/tred/`, `verktoy/tred/lag_tred.py` | Bakken, trærne og husene til 3D-visningen, klippet ut av eventyrkartet. Kjør skriptet når kartbitene er laget på nytt |
| `src/kartkilder.ts`, `src/grunnkart.ts` | Hvor friluftskartet, flyfotoet og det historiske kartet hentes fra, og de samme kartene som lag på det flate kartet |
| `src/markorer.ts` | Hvordan stedene, målet og fortellingene ser ut, likt på det flate kartet og i 3D |
| `src/navnelapper.ts` | Hvor navnene får plass når bare én type steder vises, og i 3D |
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
| `src/data/kartnavn.json` | **Navnene som står på kartet**, med plass og hvor langt inne de dukker opp. Skrivemåten følger det kontrollerte navnekartet |
| `src/data/fortellinger.json` | **Alle fortellinger** (stedsnavn og lokalhistorie). Legg til nye her |
| `src/data/veinett.json` | Veier og stier fra OpenStreetMap |
| `src/data/utvalg.json` | **Artene med egen tekst**, og månedene de er lettest å se. Legg til nye her |
| `src/data/artsbilder.json` | Hvem som tok hvert artsfoto, med lisens og kilde |
| `public/arter/`, `verktoy/arter/` | Fotoene av artene, og skriptet som lager dem av listen i `bilder.json` |
| `src/data/arter.json` | Alle artene som er funnet på øya. Lages av skriptet under |
| `src/data/bruk.json` | Tekstene «Før i tiden» om hva artene ble brukt til, med kilder. Skrives for hånd |
| `scripts/hent-arter.mjs` | Henter artsfunnene på nytt fra GBIF, og navn og rødliste fra Artsdatabanken |
| `src/hoydekurver.ts`, `public/hoydekurver.json` | Høydekurvene. Lages av høydemodellen med `verktoy/hoydekurver/lag_hoydekurver.py` |
| `src/lerretlag.ts` | Kartlag appen tegner selv (havet og høydekurvene) |
| `src/gardsgrenser.ts`, `src/data/gardsgrenser.json` | De gamle gårdsgrensene, lest av et kart i boken [Veierlandsminner](http://urn.nb.no/URN:NBN:no-nb_digibok_2013091008016) (Veierland vel, Nøtterøy 1998) og lagt over kysten med `verktoy/gardsgrenser/lag_gardsgrenser.py` |
| `src/hav.ts`, `public/hav/` | Havet og nabokystene utenfor kartbitene, som blekner ut i papiret. Lages med `verktoy/hav/lag_hav.py` |
| `scripts/lag-veinett.mjs` | Henter veinettet på nytt fra OpenStreetMap |
| `scripts/hent-fergetider.mjs` | Henter kopien av rutetidene på nytt fra fergeappen |

## Legge til et sted

Legg til en linje i `src/data/steder.json`:

```json
{ "navn": "Navn på stedet", "interesse": "bading", "beskrivelse": "Kort tekst.", "lat": 59.15, "lng": 10.35 }
```

Legg til `"anbefalt": true` for steder som er verdt en omvei. De får en stjerne på kortet.
Legg til `"utenSti": true` for steder man ikke går til. De står på kartet, men uten «Gå hit». Med `"ikkeHit": "Huset er privat."` skriver du selv hvorfor.
Legg til `"kilder": [{ "navn": "Boken …, s. 12" }]` på steder og fortellinger for å oppgi kilden under teksten. En nettside får også `"url"`.
Legg til `"underveis": true` på et sted som også skal være en fortelling når ruten går forbi.
Fortellinger dukker opp når ruten går innenfor 120 m. Med `"synligFra": 150` kan noe som ses på avstand få lengre rekkevidde.

`interesse` er en av `historie`, `bading`, `mat`, `natur` og `havn`. Steder lenger enn 150 m fra en sti får «Kan ikke nås til fots» i stedet for «Gå hit».

## Legge til et bilde

Legg bildefilen i `public/bilder/` (helst ca. 960 px bred JPEG) og legg til `bilde` på stedet i `src/data/steder.json` eller fortellingen i `src/data/fortellinger.json`:

```json
"bilde": { "fil": "kjolholmasen.jpg", "fotograf": "Ditt navn" }
```

For bilder fra andre, ta med lisens og hvor det er hentet fra, f.eks. `"lisens": "CC BY-SA 4.0", "kilde": "https://commons.wikimedia.org/wiki/File:…"`. Fotograf og lisens vises under bildet. Bildene som er med nå, er fra Wikimedia Commons.

## Artene

Funnene kommer fra [GBIF](https://www.gbif.org/), mest fra Artsobservasjoner og museene. Bare funn med CC BY 4.0 eller friere lisens er med, og kildene står nederst i lista «Alle …» i appen. Skriptet runder stedene av til omtrent hundre meter, tar bort funn i hager og ved husadresser, og lagrer ikke hvem som gjorde funnet. Rødlistede arter, krypdyr, amfibier, flaggermus, ugler, rovfugl og orkideer får aldri sted.

«Før i tiden» på artskortene er egne tekster om hva planter, trær, dyr og sopp ble brukt til, i `src/data/bruk.json`. De bygger på artikler hos [Nøtterøy Historielag](https://www.notteroyhistorielag.no/), [NIBIO](https://www.nibio.no/) og i [Store norske leksikon](https://snl.no/), og på stedshistoriene i appen, og hver tekst lenker til kildene sine. Skriv «på øya» bare om det som er kjent fra Veierland, og nevn stedet når det gjelder Nøtterøy eller øyene rundt. En tekst kan også ha `tittel`, `bruktTil` og `obs` (en advarsel i rødt), og linjeskift i `tekst` gir nytt avsnitt. Arter som ikke er registrert på øya (bøk og rognasal), må ha `navn` og `gruppe`; de står i lista «før i tiden», men ikke på kartet. Sett `forbehold` når teksten handler om mat eller medisin, si fra om giftige arter, og skriv aldri at en sopp kan spises.

Alle arter med eget kort, både de i utvalget og de med «Før i tiden», har et foto å kjenne dem igjen på. Fotoene er delt i iNaturalist (74) og i [Artsobservasjoner](https://www.artsobservasjoner.no/), som Artsdatabanken driver (55), og funnet via GBIF. Lisensen gjelder ett og ett bilde, og mange er ikke frie: bruk bare bilder merket CC BY eller CC0, og sjekk at bildet viser kjennetegnet i teksten. Sjekk også arten på selve funnet hos GBIF: noen navn er byttet, og et søk kan da gi hele slekten (rognasal heter *Hedlundia hybrida* der). Bruk bare foto fra bekreftede funn, slik alle fotoene i appen er: enten godkjent i Artsobservasjoner (`identificationVerificationStatus: validated` hos GBIF), eller fra iNaturalist, der GBIF bare tar inn funn som minst to er enige om. Nytt bilde: legg adressen og utsnittet i `verktoy/arter/bilder.json`, fotograf, lisens og kilde i `src/data/artsbilder.json`, og kjør `python3 verktoy/arter/lag_bilder.py <mappe>`. Arter uten bilde får ikonet til gruppen sin.
