/* ============================================================================
   satser.js — ALLE satser, grænser og standardværdier ét sted.

   Skal du opdatere programmet til et nyt år, er det som hovedregel KUN denne
   fil (og kommuner.js) du behøver at røre.

   Skattesatser, beløbsgrænser og afgifter er kontrolleret mod de officielle
   kilder den 30. december 2026 (Skatteministeriets satstabeller på svmn.dk,
   skat.dk, Den juridiske vejledning, vurderingsportalen.dk, virk.dk og
   borger.dk). ANTAGELSER.md har kilden for hver sats.

   Renter, kurser og bidragssatser er IKKE officielle tal. De er udgangspunkter,
   som skifter fra dag til dag og fra institut til institut, og som brugeren
   kan rette under "Flere valg".

   verificeret = false får programmet til at skrive, at satserne ikke er
   kontrolleret. Sæt flaget til false, hvis du retter satser uden at slå dem op.
   ========================================================================= */

var SATSER = {

  aar: 2026,
  verificeret: true,
  verificeretDato: '30. december 2026',

  /* --- Indkomstskat ------------------------------------------------------
     Kæden er: bruttoløn − ATP − eget pensionsbidrag = AM-grundlag, minus
     AM-bidrag = personlig indkomst, minus ligningsmæssige fradrag =
     skattepligtig indkomst, minus personfradrag = grundlag for kommune- og
     kirkeskat. Beløbsgrænser er ÅRLIGE kroner.                            */
  skat: {
    amBidrag: 0.08,              // arbejdsmarkedsbidrag, 8 % af AM-grundlaget
    atpPrAar: 1188,              // lønmodtagerens ATP-andel ved fuld tid: 99 kr. pr. md.

    personfradrag: 54100,        // personfradrag for voksne

    // Beskæftigelsesfradrag (ligningsloven § 9 J): procent af lønnen FØR
    // AM-bidrag, med et maksimalt fradrag. Loftet nås ved ca. 496.500 kr.
    beskaeftigelsesfradragPct: 0.1275,
    beskaeftigelsesfradragMax: 63300,

    // Ekstra beskæftigelsesfradrag til enlige forsørgere, samme grundlag.
    enligForsoergerfradragPct: 0.115,
    enligForsoergerfradragMax: 50600,

    // Jobfradrag (§ 9 K): procent af samme grundlag over en bundgrænse.
    jobfradragBundgraense: 235200,
    jobfradragPct: 0.045,
    jobfradragMax: 3100,

    // Statsskatterne. Grundlaget er personlig indkomst (+ positiv
    // nettokapitalindkomst) minus personfradrag for bundskatten.
    bundskat: 0.1201,

    /* Skattereformen pr. 1. januar 2026 delte topskatten op i tre trin.
       Trinnene er MARGINALE: satsen gælder kun den del af den personlige
       indkomst der ligger mellem dette trins grænse og det næstes.
       Grænserne opgøres efter AM-bidrag, som i skattelovgivningen.
         7,5 %  "mellemskat"
        15,0 %  "topskat"
        20,0 %  "top-topskat" (topskat + 5 procentpoint)                    */
    topskattetrin: [
      { fra: 641200,  sats: 0.075 },
      { fra: 777900,  sats: 0.150 },
      { fra: 2592700, sats: 0.200 }
    ],

    /* Det skrå skatteloft (personskatteloven § 19): kommuneskat + bundskat +
       mellemskat må ikke overstige loftet. Gør de det, sættes mellemskatten
       ned med forskellen. Kirkeskat og AM-bidrag ligger uden for loftet.
       Mellemskatten betales af al personlig indkomst over mellemskatte-
       grænsen, så nedslaget følger med op gennem topskat og toptopskat.
       Loftet rammer kommuner med en skatteprocent over 25,06.              */
    skatteloft: 0.4457,

    /* Rentefradrag (negativ nettokapitalindkomst).
       Værdien er kommuneskat + kirkeskat, og for den del der ligger under
       grænsen lægges der 8 procentpoint til. Grænsen fordobles for ægtefæller
       og samlevende købere, der hæfter for lånet i fællesskab.             */
    rentefradragGraense: 50000,
    rentefradragTillaegPct: 0.08
  },

  /* --- Overførselsindkomst ---------------------------------------------- */
  ydelser: {
    // Børne- og ungeydelse pr. barn pr. MÅNED. Ydelsen falder med alderen,
    // så her bruges et gennemsnit, som kan rettes i UI'et.
    boerneYdelsePrMaaned: 1300
  },

  /* --- Ejendomsværdiskat ------------------------------------------------
     Grundlaget er 80 % af den offentlige ejendomsvurdering
     (forsigtighedsprincippet).                                            */
  ejendomsvaerdiskat: {
    grundlagPct: 0.80,
    sats: 0.0051,                // af grundlaget op til progressionsgrænsen
    satsOverGraense: 0.014,      // af den del der ligger over
    progressionsgraense: 9007000   // måles på grundlaget, altså de 80 %
  },

  /* --- Grundskyld -------------------------------------------------------
     Grundlaget er 80 % af grundværdien. Promillen er kommunal og slås op i
     kommuner.js — standardpromillen bruges kun hvis kommunen mangler.      */
  grundskyld: {
    grundlagPct: 0.80,
    standardPromille: 7.0
  },

  /* --- Realkredit og bank ----------------------------------------------
     RENTER ÆNDRER SIG LØBENDE. Tallene her er udgangspunkter, som brugeren
     kan rette under "Avanceret" i programmet.                              */
  laan: {
    maksRealkreditLtv: 0.80,     // lovkrav: realkredit højst 80 % af købesum
    minUdbetalingPct: 0.05,      // lovkrav: mindst 5 % kontant udbetaling

    /* Bidragssatsen er MARGINAL: hver del af lånet betaler satsen for det
       bånd af belåningsgraden, den ligger i. Lånets sats er gennemsnittet.
       Et lån på 0–80 % med fast rente og afdrag ender på 0,74 %.

       Tallene følger Totalkredits prisblad for nye lån fra 1. april 2026,
       men er IKKE aflæst direkte i prisbladet:
         · fast rente og tillæggene for afdragsfrihed stammer fra uddrag af
           prisbladet og Totalkredits nyhed om prisnedsættelsen
         · båndene for variabel rente (F5) er valgt, så de giver prisbladets
           samlede sats på 0,88 % for et lån på 0–80 %
       Andre institutter har andre satser. Ret tallene her, hvis du kender
       dit eget instituts prisblad.                                          */
    bidrag: {
      tilOgMedLtv: [0.40, 0.60, 0.80],
      fast:                      [0.0045, 0.0085, 0.0120],
      variabel:                  [0.0060, 0.0100, 0.0135],
      tillaegAfdragsfriFast:     [0.0002, 0.0008, 0.0065],
      tillaegAfdragsfriVariabel: [0.0010, 0.0030, 0.0065]
    },

    // Banklånet der dækker mellem udbetalingen og de 80 %.
    bank: {
      rente: 0.0750,
      loebetidAar: 15,
      kurs: 100
    }
  },

  /* --- De fire låntyper der sammenlignes -------------------------------- */
  laantyper: [
    {
      id: 'fast30',
      navn: 'Fastforrentet 30 år',
      kort: 'Fast 30 år',
      beskrivelse: 'Fast ydelse i hele løbetiden. Ingen renterisiko.',
      rente: 0.0450,
      kurs: 98.0,
      loebetidAar: 30,
      afdragsfriAar: 0,
      fastRente: true
    },
    {
      id: 'fast30af',
      navn: 'Fastforrentet 30 år, afdragsfri',
      kort: 'Fast 30 år, afdragsfri',
      beskrivelse: '10 år uden afdrag, derefter afdrag over 20 år. Lav ydelse nu, større ydelse senere.',
      rente: 0.0500,
      kurs: 97.0,
      loebetidAar: 30,
      afdragsfriAar: 10,
      fastRente: true
    },
    {
      id: 'f5',
      navn: 'Rentetilpasning F5',
      kort: 'F5',
      beskrivelse: 'Renten fastsættes hvert 5. år. Lavere rente nu, men renterisiko.',
      rente: 0.0290,
      kurs: 100,
      loebetidAar: 30,
      afdragsfriAar: 0,
      fastRente: false
    },
    {
      id: 'f5af',
      navn: 'Rentetilpasning F5, afdragsfri',
      kort: 'F5, afdragsfri',
      beskrivelse: 'Laveste ydelse af de fire, og den største risiko, både på rente og på ydelsesspringet.',
      rente: 0.0320,
      kurs: 100,
      loebetidAar: 30,
      afdragsfriAar: 10,
      fastRente: false
    }
  ],

  /* Stresstest: hvor meget den variable rente antages at ændre sig ved hver
     rentetilpasning. 0 = renten holdes konstant.                          */
  rentestressPct: 0,

  /* --- Købsomkostninger (engangsudgifter) ------------------------------- */
  koebsomkostninger: {
    tinglysningFastEjerskifte: 1850,   // fast afgift ved ejerskifte
    tinglysningPctEjerskifte: 0.006,   // 0,6 % af købesummen
    tinglysningFastPant: 1825,         // fast afgift ved pantebrev
    tinglysningPctPant: 0.0125,        // 1,25 % af hovedstolen (sat ned fra 1,45 % den 1. januar 2026)
    boligadvokat: 8000,
    laanesagsgebyr: 6000,
    kurtagePct: 0.0020,                // kurtage af realkreditlånets hovedstol
    tilstandsrapportMv: 0              // sælgers udgift som standard
  },

  /* --- Salgsomkostninger (når boligen sælges igen) ----------------------
     Bruges kun af formuepanelet, der viser hvad der er tilbage efter et salg
     om 10 år. Køber betaler selv tinglysningen af ejerskiftet, så sælgers
     side er salær, markedsføring, energimærke og indfrielse af lånene.
     Salæret forhandles og svinger meget, så alle fire tal kan rettes.      */
  salgsomkostninger: {
    maeglerPct: 0.020,             // salær som andel af salgsprisen
    maeglerMin: 45000,             // minimumssalær
    markedsfoering: 15000,         // fotos, annoncer, skiltning
    energimaerke: 6000,
    indfrielsesgebyr: 3000         // institutternes gebyr for at indfri lånene
  },

  /* Hvor mange år formuepanelet fremskriver. */
  fremskrivningAar: 10,

  /* --- Vejledende rådighedsbeløb ---------------------------------------
     Bankernes tommelfingerregler for hvad der skal være tilbage om måneden
     til mad, tøj og fritid. Bruges udelukkende som farveindikator.         */
  raadighed: {
    enligVoksen: 6500,
    parSamlet: 11000,
    prBarn: 3000,
    // Under 100 % af normen = rød, under denne faktor = gul, derover grøn.
    gulGraenseFaktor: 1.25
  },

  /* --- Standardværdier til inputfelterne -------------------------------
     Alt hvad brugeren ellers skulle indtaste, forudfyldes herfra.          */
  standard: {
    koebspris: 3500000,
    boligtype: 'villa',
    areal: 130,

    /* Ejerudgiften indtastes som den STÅR i salgsopstillingen.
       "Ejerudgift" er et lovbestemt begreb fra ejendomsmæglerloven (2015):
       den samlede ejerudgift pr. måned SKAL indeholde både ejendomsværdiskat
       og grundskyld, foruden forsikring, ejerforening og renovation.
       Derfor trækker programmet altid begge skatter ud igen — det beregner
       dem selv, og de ville ellers tælle med to gange.                     */
    ejerudgiftRaa: 4200,

    antalKoebere: 2,
    bruttoloen1: 50000,
    bruttoloen2: 50000,
    kommune: 'Aarhus',
    kirkeskat: true,
    pensionPct: 5,
    antalBoern: 0,
    opsparing: 400000,
    andenGaeldYdelse: 0,
    internetTvMobil: 700,
    forsikringer: 900,
    transport: 2500,
    abonnementerOevrigt: 800,
    befordringsfradrag: 0,

    /* Pasning pr. barn pr. måned — vuggestue, børnehave, SFO eller klub.
       Taksten er kommunal og falder med barnets alder, så dette er et groft
       gennemsnit. Feltet følger antal børn, indtil brugeren retter det.    */
    pasningPrBarn: 2500,

    /* Fagforening og A-kasse er BÅDE en månedlig udgift og et ligningsmæssigt
       fradrag. Beløbet er månedligt; beregn.js ganger op til årligt, når det
       sendes videre til skatteberegningen.                                  */
    fagforeningAkasseMd: 600,

    /* Opsamlingspost: medicin, børnebidrag, opsparing til børn, og hvad der
       ellers er fast, men ikke har sin egen kategori.                       */
    andetFast: 0
  },

  /* Boligtypernes betydning for standardværdierne.
     grundvaerdiAndel: grundværdiens typiske andel af den samlede vurdering.
     forbrugPrM2: årligt skøn for varme, vand og el pr. m².                 */
  boligtyper: {
    ejerlejlighed: { navn: 'Ejerlejlighed', grundvaerdiAndel: 0.15, forbrugPrM2: 105 },
    raekkehus:     { navn: 'Rækkehus',      grundvaerdiAndel: 0.25, forbrugPrM2: 130 },
    villa:         { navn: 'Villa/parcelhus', grundvaerdiAndel: 0.30, forbrugPrM2: 150 }
  }
};
