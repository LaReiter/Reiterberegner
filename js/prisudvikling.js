/* ============================================================================
   prisudvikling.js — historisk prisudvikling pr. landsdel og boligtype.

   KILDE
     Danmarks Statistik, Statistikbanken, tabel EJEN77 "Ejendomssalg".
     Nøgletal 3 "Gennemsnitlig pris pr. ejendom (1000 kr)".
     Overdragelsesform 1 "Almindelig fri handel".
     Hentet 2026-08-02 via det åbne API:

       https://api.statbank.dk/v1/data/EJEN77/CSV
         ?OMRÅDE=000,01..11&EJENDOMSKATE=0111|2103&BNØGLE=3&OVERDRAG=1
         &Tid=2006K1,2026K1

     Ejendomskategori 0111 = Enfamiliehuse, 2103 = Ejerlejligheder i alt.

   TALLET
     pct er den årlige vækst i procent, beregnet som CAGR over 20 år fra
     2006K1 til 2026K1:  (slut / start)^(1/20) − 1.

     Vinduet er langt med vilje. Det rummer både boligboblen op til 2007,
     faldet efter finanskrisen og opsvinget siden, så ingen enkelt konjunktur
     kommer til at bestemme fremskrivningen.

   ⚠️  TO FORBEHOLD, SOM SKAL STÅ KLART FOR BRUGEREN
     1. EJEN77 måler gennemsnitsprisen pr. handel, ikke et rent prisindeks.
        Tallet stiger også, hvis der tilfældigvis sælges større boliger i en
        periode. Det er altså et groft mål for prisudviklingen, ikke et
        præcist. Derfor kan satsen overskrives i UI'et.
     2. Fortiden er ikke en forudsigelse. Fremskrivningen viser hvad der sker,
        HVIS væksten fortsætter som de sidste 20 år.

   BOLIGTYPER
     Danmarks Statistik har ingen kategori for rækkehuse. De indgår i
     Enfamiliehuse, så både villa og rækkehus bruger den serie. Funktionen
     returnerer `serie`, så UI'et kan sige det ligeud.

   LANDSDELE, IKKE KOMMUNER
     EJEN77 opgøres på landsdele. Opslaget kommune til landsdel står i
     kommuner.js, så der kun findes én tabel over de 98 kommuner.
   ========================================================================= */

var PRISUDVIKLING = (function () {

  var KILDE = {
    tabel: 'EJEN77',
    kilde: 'Danmarks Statistik',
    bnoegle: 'Gennemsnitlig pris pr. ejendom',
    overdragelse: 'Almindelig fri handel',
    vindue: '2006K1 til 2026K1',
    aar: 20,
    hentet: '2026-08-02'
  };

  /* Årlig vækst i procent. hus = enfamiliehuse, lejl = ejerlejligheder. */
  var LANDSDELE = {
    '01': { navn: 'Byen København',        hus: 3.9, lejl: 4.6 },
    '02': { navn: 'Københavns omegn',      hus: 2.9, lejl: 3.4 },
    '03': { navn: 'Nordsjælland',          hus: 2.5, lejl: 2.9 },
    '04': { navn: 'Bornholm',              hus: 3.3, lejl: 4.6, tynd: true },
    '05': { navn: 'Østsjælland',           hus: 2.5, lejl: 3.1 },
    '06': { navn: 'Vest- og Sydsjælland',  hus: 1.5, lejl: 1.6 },
    '07': { navn: 'Fyn',                   hus: 2.8, lejl: 2.5 },
    '08': { navn: 'Sydjylland',            hus: 2.3, lejl: 2.9 },
    '09': { navn: 'Østjylland',            hus: 3.1, lejl: 3.9 },
    '10': { navn: 'Vestjylland',           hus: 2.1, lejl: 2.4 },
    '11': { navn: 'Nordjylland',           hus: 2.9, lejl: 2.7 }
  };

  /* Bruges når kommunen ikke kan slås op. */
  var HELE_LANDET = { navn: 'Hele landet', hus: 3.0, lejl: 4.2 };

  /* Bornholm har så få lejlighedshandler, at kvartalstallene svinger kraftigt,
     og 2026K1 rummer slet ingen handler. Der er derfor målt til 2025K4. */

  function serieFor(boligtype) {
    return boligtype === 'ejerlejlighed' ? 'ejerlejligheder' : 'enfamiliehuse';
  }

  /* ------------------------------------------------------------------------
     Årlig vækst for en kommune og en boligtype.

     Ukendt kommune eller landsdel falder tilbage til landstallet i stedet for
     at kaste. Et manglende opslag må aldrig kunne vælte en beregning.
     --------------------------------------------------------------------- */
  function vaekst(kommuneNavn, boligtype) {
    var kom = KOMMUNER.find(kommuneNavn);
    var id = kom ? kom.landsdel : null;
    var ld = (id && LANDSDELE[id]) ? LANDSDELE[id] : null;
    var kilde = ld || HELE_LANDET;
    var serie = serieFor(boligtype);

    return {
      pct: serie === 'ejerlejligheder' ? kilde.lejl : kilde.hus,
      landsdel: ld ? id : null,
      landsdelNavn: kilde.navn,
      serie: serie,
      tyndtDatagrundlag: !!kilde.tynd,
      erSkoen: true
    };
  }

  return {
    KILDE: KILDE,
    LANDSDELE: LANDSDELE,
    HELE_LANDET: HELE_LANDET,
    vaekst: vaekst
  };
})();
