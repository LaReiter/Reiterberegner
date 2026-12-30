# Antagelser, satser og forenklinger

Denne fil er programmets ærlighedsdokument. Den har to formål: at gøre det klart
**hvad tallene bygger på**, og at gøre det nemt at **opdatere satserne** til et nyt år.

> **Status: skatter og afgifter er kontrolleret den 30. december 2026. Renter, kurser
> og bidragssatser er det ikke.**
> `SATSER.verificeret` i [js/satser.js](js/satser.js) står på `true`. Retter du satser
> uden at slå dem op, sætter du flaget til `false`, og programmet skriver det under
> **Om beregningen**.

---

## 1. Satserne for 2026 og deres kilder

`svmn.dk` er Skatte- og Vækstministeriets satstabeller, *Satser og beløbsgrænser i
lovgivningen* (skm.dk viser nu videre dertil). DJV er Den juridiske vejledning på
info.skat.dk.

### Kontrolleret mod officielle kilder

| Sats | Værdi 2026 | Ligger i | Kilde |
|------|-----------|----------|-------|
| AM-bidrag | 8 % af lønnen efter ATP og eget pensionsbidrag | `SATSER.skat.amBidrag`, [js/skat.js](js/skat.js) | svmn.dk, arbejdsmarkedsbidragsloven § 1; info.skat.dk, eIndkomst-vejledningen 8.2 |
| ATP, lønmodtagerens andel | 99 kr. pr. md. = 1.188 kr. | `atpPrAar` | virk.dk, ATP-satser |
| Personfradrag | 54.100 kr. | `personfradrag` | svmn.dk, personskatteloven |
| Beskæftigelsesfradrag | 12,75 %, højst 63.300 kr., af lønnen før AM-bidrag | `beskaeftigelsesfradrag…` | svmn.dk, ligningsloven § 9 J; DJV C.A.4.3.7 |
| Ekstra beskæftigelsesfradrag, enlige forsørgere | 11,5 %, højst 50.600 kr. | `enligForsoergerfradrag…` | svmn.dk, ligningsloven § 9 J, stk. 4 |
| Jobfradrag | 4,5 % af lønnen over 235.200 kr., højst 3.100 kr. | `jobfradrag…` | DJV C.A.4.3.8 |
| Bundskat | 12,01 % | `bundskat` | svmn.dk, personskatteloven |
| Mellemskat | 7,5 % over 641.200 kr. | `topskattetrin` | skat.dk, *Bundskat, mellemskat, topskat og toptopskat* |
| Topskat | yderligere 7,5 % over 777.900 kr. | `topskattetrin` | samme |
| Toptopskat | yderligere 5 % over 2.592.700 kr. | `topskattetrin` | samme |
| Skatteloft | 44,57 % af kommuneskat + bundskat + mellemskat | `skatteloft` | svmn.dk, personskatteloven § 19; DJV C.C.5.2.15.2 |
| Rentefradrag | 8 procentpoint ekstra af de første 50.000 kr. | `rentefradrag…` | svmn.dk, personskatteloven § 11 |
| Ejendomsværdiskat | 0,51 % op til 9.007.000 kr., 1,4 % derover, af 80 % af vurderingen | `SATSER.ejendomsvaerdiskat` | vurderingsportalen.dk; svmn.dk, ejendomsskatteloven |
| Grundskyld | kommunens promille af 80 % af grundværdien | `SATSER.grundskyld`, [js/kommuner.js](js/kommuner.js) | vurderingsportalen.dk |
| Tinglysning af skøde | 1.850 kr. + 0,6 % | `SATSER.koebsomkostninger` | svmn.dk, tinglysningsafgiftsloven § 4 |
| Tinglysning af pant | 1.825 kr. + 1,25 % (sat ned fra 1,45 % den 1. januar 2026) | `SATSER.koebsomkostninger` | skat.dk, nyhedsbrev om ny afgiftssats pr. 1. januar 2026 |
| Børne- og ungeydelse | 1.790 / 1.416 / 1.114 kr. pr. md. for 0–2, 3–6 og 7–17 år. Programmet bruger 1.300 kr. som gennemsnit | `SATSER.ydelser` | borger.dk |
| Kommuneskat, kirkeskat og grundskyldspromille, 98 kommuner | se filen | `KOMMUNE_RAEKKER` i [js/kommuner.js](js/kommuner.js) | Danmarks Statistik, tabel PSKAT, hentet 30. december 2026 |

Den procentuelle del af tinglysningsafgiften rundes op til nærmeste 100 kr., før det
faste beløb lægges til.

Kommunetabellen har én kilde og er ikke krydstjekket mod en anden. Kolonnen hedder
stadig `promilleSkoen` af hensyn til gemte beregninger, men tallene er ikke længere skøn.

**Én uoverensstemmelse:** Den juridiske vejledning C.H.4.2.5.1 viser 9.706.000 kr. som
progressionsgrænse i et konstrueret eksempel. Ministeriets satstabel og
Vurderingsstyrelsen siger begge 9.007.000 kr., og det er dét tal, programmet bruger.

### Ikke kontrolleret

| Sats | Ligger i | Hvad vi ved |
|------|----------|-------------|
| Realkreditrenter og kurser pr. låntype | `SATSER.laantyper` | Udgangspunkter. Ingen dagskurser fra december 2026 kunne læses. Tidligere på året lå den åbne 30-årige obligation på 4 % med en kurs tæt på 100, så standardrenten på 4,50 % er måske en halv procent for høj. Slå dagens tal op hos dit institut |
| Bidragssatser | `SATSER.laan.bidrag` | Følger Totalkredits prisblad for nye lån fra 1. april 2026, men er ikke aflæst direkte i prisbladet. Fast rente og tillæggene for afdragsfrihed stammer fra uddrag. Båndene for variabel rente er valgt, så de giver prisbladets samlede sats på 0,88 % for et lån på 0–80 % |
| Banklånets rente og løbetid | `SATSER.laan.bank` | Udgangspunkt. Spørg din egen bank |
| Salgsomkostninger ved et videresalg | `SATSER.salgsomkostninger` | Skøn. Salæret forhandles og svinger meget |
| Mindste udbetaling 5 % | `SATSER.laan.minUdbetalingPct` | Står i god skik-reglerne som udgangspunkt, ikke som en absolut grænse |
| 80 %-grænsen måles på lånets kursværdi | [js/laan.js](js/laan.js) | Grænsen på 80 % er bekræftet. At den måles på kursværdien og ikke hovedstolen, er ikke bekræftet |
| A-kasse er fuldt fradragsberettiget | — | Ikke slået op. Loftet på 7.000 kr. for fagligt kontingent er bekræftet |
| Historisk prisudvikling pr. landsdel | [js/prisudvikling.js](js/prisudvikling.js) | Danmarks Statistik, tabel EJEN77. Uændret fra version 1, se afsnit 2 |

Renter, kurser, bankrente og de kommunale satser kan rettes direkte i programmet under
**Flere valg**, uden at røre koden.

---

## 2. Sådan regner programmet

### Finansieringen
- Udbetalingen skal være mindst **5 %** af købesummen (god skik-reglernes udgangspunkt). Slideren kan ikke gå lavere.
- Realkreditlån kan højst udgøre **80 %** af købesummen for en helårsbolig.
- Banklånet dækker forskellen mellem udbetalingen og de 80 %, og forsvinder derfor
  helt ved en udbetaling på 20 % eller mere.
- **Kurstab:** hovedstolen er `lånebehov ÷ (kurs ÷ 100)`. Ved kurs 98 låner man altså
  mere end man får udbetalt, og forskellen betales der renter og bidrag af.
- Bidragssatsen er **marginal**. De første 40 % af boligens værdi betaler én sats, de
  næste 20 % en højere og de sidste 20 % den højeste. Lånets sats er det vægtede
  gennemsnit, målt på **hovedstolen** (ikke provenuet). Satserne er forskellige for fast
  og variabel rente, og afdragsfrihed giver et tillæg i hvert bånd. Et lån på 0–80 %
  ender på 0,74 % (fast), 0,93 % (fast, afdragsfri), 0,89 % (F5) og 1,18 % (F5,
  afdragsfri). Satsen holdes fast i hele løbetiden.

### Ydelsen
- Annuitet: `y = H · r / (1 − (1 + r)^−n)`, hvor `r` er den månedlige rente.
- Ydelsen genberegnes når renten ændrer sig, og når afdragsfriheden ophører.
- **Bidrag = restgæld × bidragssats ÷ 12** hver måned, og falder derfor efterhånden
  som gælden nedbringes.
- Det tal programmet viser som "månedlig udgift" er **gennemsnittet for år 1**.

### Ejendomsskatterne
- Beregningsgrundlaget er **80 %** af vurderingen henholdsvis grundværdien
  (forsigtighedsprincippet fra boligskattereformen 2024).
- Ejendomsværdiskatten er progressiv: lav sats op til progressionsgrænsen, høj sats over.
- Grundskyld = grundlaget × kommunens promille.

### Rentefradraget
- Fradragsberettiget er realkreditrenter **plus bidrag** (bidrag til et
  realkreditinstitut er en fradragsberettiget renteudgift) plus bankrenter.
- Skatteværdien er `kommuneskat + kirkeskat + 8 procentpoint` af de første
  50.000 kr. negativ nettokapitalindkomst pr. år, og `kommuneskat + kirkeskat`
  af resten. **Grænsen fordobles til 100.000 kr. ved to købere.**

### Nettolønnen
```
bruttoløn
  − ATP
  − eget pensionsbidrag (arbejdsgiveradministreret ordning)
= AM-grundlag
  − AM-bidrag, 8 % af AM-grundlaget
= personlig indkomst
  − beskæftigelsesfradrag, jobfradrag, befordring, fagforening og A-kasse
= skattepligtig indkomst
```
- **Kommune- og kirkeskat** betales af den skattepligtige indkomst minus personfradraget.
- **Bundskat** betales af den personlige indkomst minus personfradraget.
- **Mellemskat, topskat og toptopskat** betales af den del af den personlige indkomst,
  der ligger over hver grænse.
- **Beskæftigelses- og jobfradrag** beregnes af bruttolønnen, altså før AM-bidrag. ATP og
  eget pensionsbidrag tæller med i grundlaget.
- **Skatteloftet:** er kommuneskat + bundskat + mellemskat over 44,57 %, sættes
  mellemskatten ned med forskellen. Det sker i kommuner med en skatteprocent over
  25,06. Mellemskatten betales af al personlig indkomst over 641.200 kr., så nedslaget
  følger med op gennem topskat og toptopskat. Kirkeskat og AM-bidrag ligger uden for
  loftet.

Beregnes for hver køber separat, så to forskellige lønninger behandles rigtigt.
Fagforening, A-kasse og befordring oplyses for hele husstanden og deles ligeligt mellem
køberne.

### Ejerudgiften — og hvorfor skatterne trækkes fra
**Ejerudgift** er et lovbestemt begreb, indført med ændringen af ejendomsmæglerloven i
2015: ejendomsmæglere skal oplyse den samlede ejerudgift pr. måned, og den indeholder
**altid** ejendomsværdiskat og grundskyld, foruden ejendomsforsikring, ejerforening,
renovation, skorstensfejning og lignende.

Programmet beregner selv de to skatter, og det er nødvendigt: de afhænger af *køberen*,
ikke af sælgeren, fordi en ny ejer ikke får overgangsrabatterne fra 2024. Derfor trækkes
de altid ud af det indtastede beløb igen — ellers ville de tælle med to gange. Der er
ikke noget at krydse af; det følger af definitionen.

Regnestykket vises både under feltet på boligsiden og i specifikationen:

```
Samlet ejerudgift              4.211 kr.
− ejendomsværdiskat           −1.528 kr.
− grundskyld                    −480 kr.
= forsikring, ejerforening m.v. 2.203 kr.
```

**Forbeholdet:** salgsopstillingens tal er beregnet på en standardforudsætning om
køberen, mens programmet regner på de vurderinger og satser du har oplyst. Afviger de to,
bliver restbeløbet tilsvarende upræcist. Fradraget kan aldrig overstige ejerudgiften
selv, så resultatet bliver aldrig negativt — men bliver restbeløbet 0, er det et tegn på
at ejendomsvurderingen eller grundværdien bør efterses.

### Rådighedsbeløbet
```
rådighedsbeløb = nettoløn + børne- og ungeydelse + egne indtægter
               + værdi af rentefradrag
               − låneydelser − ejendomsskatter − ejerudgift − forbrug
               − øvrige faste udgifter − ydelse på anden gæld
```
Under **øvrige faste udgifter** hører internet/tv/mobil, forsikringer, transport,
pasning og skole, fagforening og A-kasse, abonnementer, en opsamlingspost til alt
andet fast, og de poster brugeren selv har tilføjet. De vises hver for sig i
specifikationen.

**Egne indtægter** er skattefrie i modellen. De indtastes som det beløb der faktisk går
ind på kontoen, så der er ikke noget at beskatte. Indkomst-slideren rører dem ikke: den
skalerer lønnen og lader ydelserne stå.

**Mad, tøj og fritid indgår ikke i udgifterne** — det er netop det, rådighedsbeløbet
skal dække. Derfor holdes tallet op mod en vejledende norm i stedet.

### Anden gæld og dens løbetid
Hver gældspost oplyses med restgæld og månedlig ydelse. Restløbetiden er

```
n = restgæld ÷ ydelse      (rundet op til hele måneder)
```

**Ydelsen er det samlede månedlige beløb** og dækker afdrag, renter, bidrag og gebyrer
under ét, sådan som det trækkes på kontoen. **Restgælden er det beløb der resterer at
betale.** Renten er dermed allerede indeholdt i begge tal, og der er ingen rentesats at
regne med. Gælden falder ud af 30-års tidslinjen, præcis når den er betalt ud, og
rådighedsbeløbet stiger tilsvarende.

To grænsetilfælde har hver sit svar, så en halvt udfyldt række aldrig giver `NaN`
videre i modellen:

| Situation | Løbetid |
|-----------|---------|
| Restgæld ikke oplyst (0) | hele horisonten, 360 måneder |
| Ingen ydelse | 0 måneder, ingen udgift |

Reglen om uoplyst restgæld er også det, der gør at en beregning gemt før denne version
giver nøjagtigt de samme tal bagefter. Dengang kunne man kun oplyse én samlet ydelse
uden restgæld, og den skal blive ved med at løbe hele vejen.

### Boligens værdi og formueopbygningen
```
friværdi     = boligværdi efter 10 år − restgæld efter 10 år
formue       = friværdi − udbetaling − købsomkostninger − salgsomkostninger
pr. måned    = formue ÷ 120
```

Boligværdien fremskrives med `købspris × (1 + vækst)^år`. Væksten er den
gennemsnitlige årlige stigning (CAGR) over 20 år, fra **2006K1 til 2026K1**, i
Danmarks Statistiks tabel **EJEN77**, nøgletal 3 "Gennemsnitlig pris pr. ejendom",
overdragelsesform "Almindelig fri handel". Vinduet er langt med vilje: det rummer både
boblen op til 2007, faldet efter finanskrisen og opsvinget siden.

Tallene opgøres pr. **landsdel**, ikke pr. kommune, fordi EJEN77 ikke findes på
kommuneniveau. Opslaget kommune til landsdel står i [js/kommuner.js](js/kommuner.js).
Danmarks Statistik har ingen kategori for rækkehuse, så både villa og rækkehus bruger
serien for enfamiliehuse.

At udbetalingen indgår som et fradrag er ikke en fejl. Den er dine egne penge, altså et
indskud og ikke en gevinst. En større udbetaling sænker restgælden lige så meget, som
den hæver indskuddet, så friværdien er uændret.

---

## 3. Bevidste forenklinger

Hver af disse er et valg, ikke en fejl. De står også opsummeret nederst i programmet.

1. **Månedlige terminer.** Danske realkreditlån afregnes kvartårligt. Forskellen er
   nogle få kroner om måneden.
2. **Ingen inflation eller lønudvikling.** Alle beløb er i faste kroner. Det gør
   30-års tidslinjen sammenlignelig, men undervurderer hvor let ydelsen føles om 20 år.
2b. **Panelet om boligens værdi er den ene undtagelse.** Dér er væksten nominel, så
   både boligværdien og restgælden er i fremtidens kroner. De to er indbyrdes
   konsistente, men den månedlige formueopbygning kan ikke sammenlignes direkte med et
   rådighedsbeløb i dagens kroner. Programmet skriver det ved tallet.
2c. **EJEN77 måler gennemsnitsprisen pr. handel, ikke et rent prisindeks.** Tallet
   stiger også, hvis der tilfældigvis sælges større boliger i en periode. Det er derfor
   et groft mål for prisudviklingen, og derfor kan satsen overskrives i programmet.
   Danmarks Statistik udgiver et egentligt hedonisk prisindeks, som metodisk ville være
   bedre, hvis nogen vil bygge videre her.
2d. **Fortiden er ikke en forudsigelse.** Fremskrivningen viser hvad der sker, hvis
   væksten fortsætter som de sidste 20 år. Det gør den sjældent.
3. **Ingen skatterabat og ingen stigningsbegrænsning på ejendomsskatterne.**
   Rabatordningen fra 2024 gælder kun ejere fra før 1. januar 2024 og følger ikke med
   ved salg. Det er korrekt for en ny køber — og det dyreste skøn.
4. **Den variable rente holdes konstant**, medmindre du sætter et rentestress under
   Flere valg. Med et stress på fx 2 procentpoint stiger F5-renten ved hver
   rentetilpasning, hvilket slår igennem på tidslinjen fra år 6.
4b. **Den variable rente holdes konstant i formuepanelet.** Restgælden efter 10 år
   kommer fra den samme amortiseringsplan som tidslinjen, så et rentestress slår også
   igennem dér.
5. **Renter på anden gæld indgår ikke i rentefradraget.** Programmet kender kun den
   samlede ydelse og den samlede restgæld, ikke hvor stor en del af dem der er renter,
   og kan derfor ikke opgøre fradraget. Rådighedsbeløbet er dermed en smule
   konservativt, hvis du har dyr gæld.
5b. **Fagforeningsfradragets loft anvendes ikke.** Feltet dækker fagforening og A-kasse
   under ét. Fagligt kontingent har et loft på 7.000 kr. om året pr. person, og A-kassen
   har ikke. De to kan ikke skilles ad i ét felt, så fradraget er uden loft. Det betyder
   kun noget ved høje kontingenter.
5c. **Pasning er ét gennemsnitsbeløb pr. barn.** Taksten er kommunal og falder med
   barnets alder, og der kan være søskenderabat og fripladstilskud. Skønnet tager ikke
   højde for nogen af delene — ret feltet, hvis du kender den rigtige takst.
6. **Egen pensionsindbetaling er trukket fra.** Den er opsparing, men den er ikke
   penge du kan bruge nu, og hører derfor ikke i rådighedsbeløbet.
7. **Rentefradragets værdi lægges til hver måned**, svarende til at det er indregnet
   på forskudsopgørelsen — ikke udbetalt som et årligt overskud.
8. **Ejendomsvurderingen forudfyldes med købsprisen.** Det er sjældent præcist; de
   rigtige tal står på vurderingsportalen.dk.
9. **Børne- og ungeydelsen bruger ét gennemsnitsbeløb pr. barn.** Den rigtige ydelse
   afhænger af barnets alder.
10. **Ét skøn for forbrug pr. m².** Varme, vand og el varierer enormt med boligens
    stand, opvarmningsform og vaner.
11. **Det vejledende rådighedsbeløb er en tommelfingerregel**, ikke en bankregel.
    Bankerne regner forskelligt, og de ser også på formue, jobsikkerhed og
    boligens beliggenhed.
12. **Indkomsten regnes som løn.** Arbejdsgiverens egen pensionsandel kendes ikke, og
    den tæller efter loven med i grundlaget for beskæftigelsesfradraget. Fradraget kan
    derfor blive lidt for lavt for lønninger under ca. 496.000 kr. om året.
13. **Rentefradragets grænse fordobles ved to købere.** Det passer for ægtefæller, og
    for samlevende der deler renterne ligeligt.
14. **Bidragssatsen holdes fast i hele løbetiden.** I virkeligheden kan den falde, når
    belåningsgraden falder.
15. **Købsomkostningerne regnes ud fra den låntype, der giver den største hovedstol.**

---

## 4. Hvad programmet **ikke** regner på

Værd at kende, så du ikke tror det er med:

- **Skat ved salg.** Friværdien opgøres nu i formuepanelet, men en fortjeneste ved salg
  af egen helårsbolig er som hovedregel skattefri efter parcelhusreglen, og programmet
  efterprøver ikke om betingelserne er opfyldt
- Ejerskifteforsikring og tilstandsrapport (betales normalt af sælger)
- Refinansiering, omlægning eller konvertering af lånet undervejs
- Forbedringer, renovering eller løbende vedligeholdelse ud over ejerudgiften
- Formue, aktieindkomst eller B-indkomst
- To boliger på samme tid, fx i en overgangsperiode
- Andelsboliger (andelsboliglån følger helt andre regler end realkredit)
- Fritidshuse (her er grænsen 75 %, ikke 80 %)

---

## 5. Sådan opdaterer du til et nyt år

1. Ret satserne i [js/satser.js](js/satser.js) og kommunetabellen i
   [js/kommuner.js](js/kommuner.js). Kommunetallene hentes fra Danmarks Statistik,
   tabel PSKAT; adressen står i filens hoved.
2. Ret `SATSER.aar` til det nye år.
2b. Hent EJEN77 igen og opdatér [js/prisudvikling.js](js/prisudvikling.js). URL,
   vindue og udtræksdato står i filens hoved, så trækket kan gentages præcist.
3. Åbn [index.html](index.html) og se, at tallene stadig er rimelige. Der følger ingen
   selvtest med, så en tastefejl som en promille sat til 70 i stedet for 7 skal fanges
   med øjnene.
4. Krydstjek ét scenarie mod en offentlig beregner og noter afvigelsen her:

   | Dato | Beregner | Vores tal | Deres tal | Afvigelse | Bemærkning |
   |------|----------|-----------|-----------|-----------|------------|
   |      |          |           |           |           | *(udfyldes ved verifikation)* |

5. Ret `SATSER.verificeretDato`, og lad `SATSER.verificeret` stå på `true`, når
   tabellerne i afsnit 1 er kontrolleret.

**2027:** Danmarks Statistiks tabel PSKAT har allerede kommunernes tal for 2027, og
beløbsgrænserne i skattelovgivningen reguleres hvert år. Programmet regner med 2026.
