# Boligberegner

Et lille dansk program til boligkøb. Det svarer på to spørgsmål:
**hvad koster boligen om måneden, og hvad er rådighedsbeløbet bagefter?**

Du oplyser husstandens økonomi og boligen. Programmet sammenligner fire låntyper
og lader dig skrue på udbetalingen og indkomsten.

## Hent og start

Programmet kan ikke køres fra denne side på GitHub. Du henter det ned og åbner det
på din egen computer:

1. Klik på den grønne knap **Code** øverst på siden, og vælg **Download ZIP**.
2. Pak hele ZIP-filen ud. I Windows: højreklik på filen, og vælg **Udpak alle**.
3. Dobbeltklik på `index.html` i den udpakkede mappe.

Programmet åbner i din browser. Der skal ikke installeres noget, og det virker uden
net.

Mapperne `css`, `js` og `fonts` skal blive liggende ved siden af `index.html`.
Åbner du `index.html` inde fra ZIP-filen uden at pakke ud, kommer siden frem uden
udseende og uden beregninger.

## Sådan bruger du det

Programmet har tre sider, som du skifter mellem øverst på skærmen.

Alle felter er udfyldt med skøn på forhånd. Du kan derfor gå direkte til resultatet
og bagefter rette de tal, du kender bedre.

### 1. Din økonomi

Husstanden, indtægter, faste udgifter, opsparing og gæld.

![Siden Din økonomi med to købere og deres bruttoløn](billeder/oekonomi.png)

### 2. Boligen

Pris, type, areal, kommune, ejerudgift og forbrug.

![Siden Boligen med boligtype, købspris, areal, kommune og løbende udgifter](billeder/bolig.png)

### 3. Resultat

Rådighedsbeløbet om måneden, tegnet som møntstakke. Én mønt er 1.000 kr.

![Resultatsiden med rådighedsbeløbet som møntstakke, de fire låntyper, to skydere og købet tegnet som et hus](billeder/resultat.png)

Her vælger du låntype og skruer på udbetalingen og indkomsten. Alt regnes om med
det samme. Længere nede står købet delt i udbetaling, realkreditlån og banklån,
udgifterne de næste 30 år og boligens værdi om 10 år. Knappen **Om beregningen**
nederst viser alle antagelser.

De fire ikoner øverst til højre er **Udskriv**, **Gem som fil**, **Hent fil** og
**Start forfra**.

## Det regner programmet med

- **Fire låntyper:** fast rente i 30 år og F5, hver med og uden afdrag.
- **Skat:** nettoløn ud fra bruttoløn, kommune og kirkeskat, og værdien af
  rentefradraget.
- **Boligens skatter:** ejendomsværdiskat og grundskyld for alle 98 kommuner.
- **Lånet:** bidrag, kurstab og banklån, når udbetalingen er under 20 %.
- **Købet:** tinglysning, advokat og lånesagsgebyr, og om opsparingen rækker.

## Vigtigt om satserne

**Skatter og afgifter gælder 2026.** De er kontrolleret mod officielle kilder den
30. december 2026. Programmet er ikke opdateret til 2027.

**Renter, kurser og bidragssatser er ikke kontrolleret.** De er udgangspunkter, som
skifter fra dag til dag og fra institut til institut. Slå dagens rente og kurs op hos
dit realkreditinstitut, og ret dem under **Flere valg** på resultatsiden, før du
bruger tallene til en rigtig beslutning.

Kilder, regnemetoder og forenklinger står i [ANTAGELSER.md](ANTAGELSER.md).

## Dine tal bliver hos dig

Programmet sender ingenting over nettet. Det, du taster, gemmes kun i din egen
browser og er der igen, næste gang du åbner programmet.

Skifter du browser eller computer, følger tallene ikke med. Brug **Gem som fil** til
at tage dem med og **Hent fil** til at læse dem ind igen. Filen hedder
`boligberegning-…-kr.json`. Sådan kan du også gemme flere boliger og sammenligne dem.

## Filerne

| Fil | Indhold |
|---|---|
| `index.html` | Programmet. Det er den, du åbner |
| `css/styles.css` | Udseendet: farver, layout, udskrift, lyst og mørkt tema |
| `fonts/` | Skrifterne Roboto og Fraunces, så de virker uden net |
| `js/satser.js` | Alle satser og standardværdier |
| `js/kommuner.js` | De 98 kommuner: kommuneskat, kirkeskat, grundskyld og landsdel |
| `js/prisudvikling.js` | Historisk prisudvikling pr. landsdel, fra Danmarks Statistik |
| `js/format.js` | Danske talformater som 1.234 kr. og 12 % |
| `js/laan.js` | Ydelse, afdragsplan, bidrag og kurstab |
| `js/skat.js` | Fra bruttoløn til nettoløn, og værdien af rentefradraget |
| `js/bolig.js` | Ejendomsværdiskat, grundskyld og købsomkostninger |
| `js/formue.js` | Boligens værdi om 10 år, salgsomkostninger og formueopbygning |
| `js/migrer.js` | Oversætter gemte beregninger fra ældre versioner |
| `js/beregn.js` | Samler det hele til de fire scenarier |
| `js/charts.js` | Billederne: husstand, mønter, hus og grafer |
| `js/ui.js` | De tre sider og koblingen mellem felter, beregning og skærm |
| `ANTAGELSER.md` | Satser, kilder og forenklinger |
| `billeder/` | Skærmbillederne i denne vejledning. Programmet bruger dem ikke |

Du skal bruge `index.html`, `css`, `js` og `fonts`, men kun åbne `index.html`.

## Hvis du vil ændre noget

Programmet er ren HTML, CSS og JavaScript uden biblioteker og uden byggetrin. Du
retter en fil i en teksteditor og genindlæser siden.

- **Nye satser eller et nyt år:** ret `js/satser.js` og `js/kommuner.js`, og sæt
  `SATSER.aar` til det nye år. Fremgangsmåden står i afsnit 5 i
  [ANTAGELSER.md](ANTAGELSER.md).
- **En femte låntype:** tilføj den til `SATSER.laantyper` i `js/satser.js`. Kort,
  grafer og felter under **Flere valg** kommer af sig selv.
- **Et nyt felt:** tilføj det også i `standardtilstand()` i `js/ui.js`. Ellers
  bliver det ikke gemt.
- **Andre farver:** variablerne `--rs-*` øverst i `css/styles.css`. Billederne bruger
  de samme variabler og følger med, også i mørkt tema.

To ting er gode at vide, før du bygger videre:

1. **Ingen ES-moduler.** Filerne indlæses med almindelige `<script>`-tags. Browseren
   blokerer `import` og `export`, når en side åbnes direkte fra disken.
2. **Billederne sætter farve med `style="fill: var(--rs-cat-1)"`** og ikke med
   attributten `fill`. Attributten forstår ikke `var()`.
