/* ============================================================================
   kommuner.js — de 98 kommuner med kommuneskat, kirkeskat, grundskyld og landsdel.

   KILDE OG STATUS
   De tre talkolonner er officielle satser for skatteåret 2026:

     Kilde:   Danmarks Statistik, Statistikbanken, tabel PSKAT
              "Personbeskatningen efter område, beskatningsprocent og tid"
              (tabellen senest opdateret af DST 2026-12-02).
              https://www.statistikbanken.dk/PSKAT
     Hentet:  2026-12-30 via DST's åbne API
              (https://api.statbank.dk/v1/data/PSKAT/CSV, Tid=2026).

     • kommuneskat    — "Kommunal udskrivningsprocent" 2026.
     • kirkeskat      — "Kirkeskatteprocent" 2026.
     • promilleSkoen  — "Grundskyldspromille" 2026. Navnet er historisk:
       kolonnen var tidligere et skøn, men indeholder nu DST's tal. Egenskaben
       hedder stadig promilleSkoen, fordi ui.js og tests.js læser den.
       Promillerne blev fastsat på ny med boligskattereformen i 2024 og
       spænder i 2026 fra 3,1 (Frederiksberg) til 17,7 (Varde).

   Alle 98 kommuner er kontrolleret mod PSKAT, og kun mod den ene kilde —
   tallene er ikke krydstjekket mod Skatteministeriets eller Indenrigs- og
   Sundhedsministeriets oversigter. Satserne gælder kun 2026; PSKAT har også
   2027-tal, og tabellen skal opdateres ved årsskifte.

   Navne: DST skriver "Vesthimmerlands"; her står "Vesthimmerland".

   SATSER.verificeret (i satser.js) styres ikke herfra. Begge satser kan
   fortsat overskrives manuelt i UI'et, så en fejl i tabellen aldrig
   blokerer for en korrekt beregning.

   LANDSDEL er en fast administrativ inddeling (NUTS3), ikke et skøn.
   Den bruges af prisudvikling.js, fordi Danmarks Statistik opgør boligpriser
   på landsdele og ikke på kommuner. Id'erne følger DST:

     01 Byen København        05 Østsjælland            09 Østjylland
     02 Københavns omegn      06 Vest- og Sydsjælland   10 Vestjylland
     03 Nordsjælland          07 Fyn                    11 Nordjylland
     04 Bornholm              08 Sydjylland

   Format pr. række: [ navn, kommuneskat %, kirkeskat %, grundskyldspromille, landsdel ]
   ========================================================================= */

var KOMMUNE_RAEKKER = [
  ['Albertslund',        25.60, 0.80,  9.1, '02'],
  ['Allerød',            25.30, 0.58,  8.0, '03'],
  ['Assens',             26.10, 0.98, 11.2, '07'],
  ['Ballerup',           25.50, 0.75,  8.3, '02'],
  ['Billund',            24.00, 0.89,  7.2, '08'],
  ['Bornholm',           26.20, 0.93, 10.7, '04'],
  ['Brøndby',            24.30, 0.80,  4.9, '02'],
  ['Brønderslev',        26.30, 1.06, 17.1, '11'],
  ['Dragør',             24.80, 0.61,  8.1, '01'],
  ['Egedal',             25.70, 0.76,  8.8, '03'],
  ['Esbjerg',            26.10, 0.81,  9.9, '08'],
  ['Fanø',               26.10, 1.14, 12.5, '08'],
  ['Favrskov',           25.70, 0.96, 10.6, '09'],
  ['Faxe',               25.80, 1.08,  8.0, '06'],
  ['Fredensborg',        25.30, 0.64,  8.3, '03'],
  ['Fredericia',         25.50, 0.88, 13.0, '08'],
  ['Frederiksberg',      24.50, 0.50,  3.1, '01'],
  ['Frederikshavn',      26.20, 1.03, 13.4, '11'],
  ['Frederikssund',      25.60, 0.96, 12.0, '03'],
  ['Furesø',             24.88, 0.70,  7.0, '03'],
  ['Faaborg-Midtfyn',    26.10, 1.05,  8.5, '07'],
  ['Gentofte',           24.14, 0.38,  5.1, '02'],
  ['Gladsaxe',           23.60, 0.75,  5.9, '02'],
  ['Glostrup',           24.60, 0.80,  6.5, '02'],
  ['Greve',              24.59, 0.81,  5.5, '05'],
  ['Gribskov',           25.40, 0.85, 11.1, '03'],
  ['Guldborgsund',       25.80, 1.16, 15.9, '06'],
  ['Haderslev',          26.30, 0.95, 12.7, '08'],
  ['Halsnæs',            25.70, 0.85, 10.9, '03'],
  ['Hedensted',          25.52, 0.98,  7.9, '09'],
  ['Helsingør',          25.82, 0.63,  9.5, '03'],
  ['Herlev',             23.70, 0.80,  5.4, '02'],
  ['Herning',            25.40, 0.99,  9.9, '10'],
  ['Hillerød',           25.60, 0.69,  6.6, '03'],
  ['Hjørring',           26.21, 1.19, 16.5, '11'],
  ['Holbæk',             25.30, 0.96,  8.1, '06'],
  ['Holstebro',          25.50, 1.08, 11.5, '10'],
  ['Horsens',            25.69, 0.79,  8.7, '09'],
  ['Hvidovre',           25.40, 0.72,  6.5, '02'],
  ['Høje-Taastrup',      24.60, 0.80,  6.3, '02'],
  ['Hørsholm',           23.70, 0.62,  8.5, '03'],
  ['Ikast-Brande',       25.10, 0.97,  9.1, '10'],
  ['Ishøj',              25.00, 0.90,  6.5, '02'],
  ['Jammerbugt',         25.70, 1.20, 13.2, '11'],
  ['Kalundborg',         24.20, 1.01, 16.6, '06'],
  ['Kerteminde',         26.10, 0.98, 12.4, '07'],
  ['Kolding',            25.50, 0.92, 11.1, '08'],
  ['København',          23.39, 0.80,  5.1, '01'],
  ['Køge',               25.26, 0.87,  5.3, '05'],
  ['Langeland',          26.30, 1.14, 12.2, '07'],
  ['Lejre',              25.31, 1.05,  9.6, '05'],
  ['Lemvig',             25.70, 1.27, 15.4, '10'],
  ['Lolland',            26.30, 1.23, 17.4, '06'],
  ['Lyngby-Taarbæk',     24.38, 0.60,  6.7, '02'],
  ['Læsø',               26.30, 1.30, 12.7, '11'],
  ['Mariagerfjord',      25.90, 1.15, 15.7, '11'],
  ['Middelfart',         25.80, 0.90,  6.8, '07'],
  ['Morsø',              25.80, 1.20, 15.3, '11'],
  ['Norddjurs',          26.00, 1.00, 16.8, '09'],
  ['Nordfyns',           26.00, 1.04, 15.1, '07'],
  ['Nyborg',             26.30, 1.00, 12.8, '07'],
  ['Næstved',            25.00, 0.98,  9.8, '06'],
  ['Odder',              25.10, 0.95, 14.4, '09'],
  ['Odense',             25.50, 0.68,  5.7, '07'],
  ['Odsherred',          26.30, 0.98, 12.3, '06'],
  ['Randers',            26.00, 0.89, 13.9, '09'],
  ['Rebild',             25.83, 1.20,  8.9, '11'],
  ['Ringkøbing-Skjern',  25.00, 1.05, 16.4, '10'],
  ['Ringsted',           26.10, 0.95,  7.0, '06'],
  ['Roskilde',           25.20, 0.84,  7.4, '05'],
  ['Rudersdal',          23.47, 0.57,  9.4, '03'],
  ['Rødovre',            25.70, 0.72,  7.8, '02'],
  ['Samsø',              25.90, 1.20, 10.5, '09'],
  ['Silkeborg',          25.50, 0.94, 11.0, '09'],
  ['Skanderborg',        26.00, 0.86,  8.6, '09'],
  ['Skive',              25.50, 1.09, 11.6, '10'],
  ['Slagelse',           26.10, 0.96, 11.1, '06'],
  ['Solrød',             24.99, 0.84,  7.9, '05'],
  ['Sorø',               26.30, 0.95,  9.8, '06'],
  ['Stevns',             26.00, 1.10,  8.3, '06'],
  ['Struer',             25.30, 1.20, 15.5, '10'],
  ['Svendborg',          26.30, 1.02,  8.8, '07'],
  ['Syddjurs',           25.90, 0.98, 14.2, '09'],
  ['Sønderborg',         25.70, 0.91, 13.5, '08'],
  ['Thisted',            25.50, 1.27, 11.2, '11'],
  ['Tønder',             25.30, 1.16, 10.8, '08'],
  ['Tårnby',             24.10, 0.61,  6.0, '01'],
  ['Vallensbæk',         25.60, 0.80,  8.6, '02'],
  ['Varde',              25.10, 0.95, 17.7, '08'],
  ['Vejen',              25.80, 1.06,  9.0, '08'],
  ['Vejle',              23.40, 0.89, 10.5, '08'],
  ['Vesthimmerland',     26.30, 1.18,  9.3, '11'],
  ['Viborg',             25.50, 0.93, 11.5, '10'],
  ['Vordingborg',        26.30, 1.02, 13.5, '06'],
  ['Ærø',                26.10, 1.07, 11.1, '07'],
  ['Aabenraa',           25.60, 0.95,  7.8, '08'],
  ['Aalborg',            25.60, 0.98,  7.4, '11'],
  ['Aarhus',             24.52, 0.74,  6.0, '09']
];

var KOMMUNER = {

  /* Alle kommuner som objekter, sorteret som tabellen (alfabetisk på dansk). */
  liste: KOMMUNE_RAEKKER.map(function (r) {
    return {
      navn: r[0],
      kommuneskat: r[1],
      kirkeskat: r[2],
      promilleSkoen: r[3],
      landsdel: r[4]
    };
  }),

  /* Slå en kommune op på navn. Ukendt navn giver null. */
  find: function (navn) {
    var liste = KOMMUNER.liste;
    for (var i = 0; i < liste.length; i++) {
      if (liste[i].navn === navn) return liste[i];
    }
    return null;
  },

  /* Landsgennemsnit — bruges som nødløsning hvis kommunen ikke findes. */
  gennemsnit: function () {
    var liste = KOMMUNER.liste, k = 0, ki = 0, p = 0;
    for (var i = 0; i < liste.length; i++) {
      k += liste[i].kommuneskat;
      ki += liste[i].kirkeskat;
      p += liste[i].promilleSkoen;
    }
    return {
      navn: 'Landsgennemsnit',
      kommuneskat: k / liste.length,
      kirkeskat: ki / liste.length,
      promilleSkoen: p / liste.length,
      landsdel: null
    };
  }
};
