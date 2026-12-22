# Turer på Veierland

En app der besøkende på Veierland planlegger en gåtur etter hva de er interessert i, eller velger en av de ferdige turene.

## Språk

### Planlegging

**Planlagt tur**:
En rundtur til fots som appen setter sammen fra et **Startpunkt**, innom **Stopp** som passer valgte **Interesser**, innenfor tiden man har.
_Unngå_: Rute, forslag, generert tur

**Interesse**:
En av fem ting man kan velge å oppleve på tur: historie og kulturminner, bading, mat og kafé, natur og friluft, eller havn og sjø.
_Unngå_: Kategori, tema

**Sted**:
Et punkt på øya som hører til nøyaktig én **Interesse** og kan bli et **Stopp**.
_Unngå_: POI, severdighet, punkt

**Anbefalt sted**:
Et **Sted** som er verdt en omvei, og som velges foran nærmere **Steder** med samme **Interesse** når tiden rekker.
_Unngå_: Favoritt, høydepunkt, prioritert

**Stopp**:
Et **Sted** som er med i en **Planlagt tur**, med plass i rekkefølgen og et **Opphold**.
_Unngå_: Waypoint, besøk

**Opphold**:
Tiden man blir på et **Stopp**, fast per **Interesse**. Den teller med i turens tid.
_Unngå_: Pause, ventetid

**Egne steder**:
**Steder** man har valgt selv i kartet i stedet for (eller i tillegg til) forslaget. Da går **Planlagt tur** innom akkurat disse, i den rekkefølgen som gir kortest tur, uansett tid.
_Unngå_: Favoritter, egendefinert rute

**Startpunkt**:
Der en **Planlagt tur** starter og slutter: en fergekai på øya eller ens egen posisjon.
_Unngå_: Utgangspunkt, hjem

**Fortelling**:
Et stedsnavn eller litt lokalhistorie knyttet til et punkt på øya. Den vises når en **Planlagt tur** går forbi, uten å være et **Stopp**.
_Unngå_: Trivia, stedsnavn, funfact

**På tur**:
Mens man går en **Planlagt tur** med telefonen: appen følger posisjonen, viser neste **Stopp** og hvor langt det er igjen, og viser hver **Fortelling** én gang når man kommer forbi – og leser den høyt, hvis opplesning er slått på.
_Unngå_: Navigasjon, GPS-modus, live

**Besøkt**:
Et **Stopp** man har vært innom i dag. Det hukes av når man kommer fram **På tur**, eller for hånd i listen, og huskes ut dagen.
_Unngå_: Ferdig, sjekket inn

**Funn**:
En **Fortelling** man har kommet forbi **På tur** i dag. Telles som «Funn 3 av 14» og huskes ut dagen.
_Unngå_: Poeng, samlet, oppnådd

**Opplesning**:
At en **Fortelling** leses høyt med telefonens talestemme, av seg selv **På tur** eller med «Les opp».
_Unngå_: Lydguide, tale, TTS

### Ferdige turer

**Ferdig tur**:
En av de faste, navngitte turene med beskrivelse og høydeprofil, hentet fra Veierland-kart.
_Unngå_: Turforslag, løype
