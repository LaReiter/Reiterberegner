/* ============================================================================
   migrer.js — oversætter gemte beregninger fra ældre versioner.

   Ren funktion uden DOM, så migreringen kan testes. Det er bevidst: en fejl
   her ødelægger brugerens gemte svar uden at sige noget, og det er netop den
   slags fejl man ikke opdager ved at klikke sig igennem programmet.

   Versionerne:

     v1  ejerudgiftEkskl var ejerudgiften UDEN skatter. Nu indtastes den
         SAMLEDE ejerudgift, som den står i salgsopstillingen, og programmet
         trækker selv skatterne fra. Derfor lægges de til her.
         fagforeningAkasse var et ÅRLIGT fradrag. Nu er det en MÅNEDLIG udgift.

     v2  andenGaeldYdelse var én samlet ydelse uden restgæld og løbetid.
         Nu er gæld en liste, hvor hver post har sin egen restgæld og ydelse.
         erArbejdsindkomst styrede dagpengescenariet, som er fjernet.

   Migreringen er additiv: en v1-blob skal kunne komme hele vejen til v3, så
   reglerne køres i rækkefølge og ikke som et enten-eller.
   ========================================================================= */

var MIGRER = (function () {

  var NYESTE = 3;

  function tal(v) { return (typeof v === 'number' && isFinite(v)) ? v : 0; }

  /* ------------------------------------------------------------------------
     v1: ejerudgiften skiftede betydning, og kontingentet skiftede periode.

     `skatter` er resultatet af BOLIG.ejendomsskatter() for den gemte bolig.
     Uden det kan ejerudgiften ikke regnes om, og feltet lades i fred.
     --------------------------------------------------------------------- */
  function fraV1(felter, skatter) {
    if (felter.ejerudgiftEkskl !== undefined && felter.ejerudgiftRaa === undefined && skatter) {
      felter.ejerudgiftRaa = Math.round(tal(felter.ejerudgiftEkskl) +
        skatter.ejendomsvaerdiskat.maanedlig + skatter.grundskyld.maanedlig);
    }
    if (felter.fagforeningAkasse !== undefined && felter.fagforeningAkasseMd === undefined) {
      felter.fagforeningAkasseMd = Math.round(tal(felter.fagforeningAkasse) / 12);
    }
    return felter;
  }

  /* ------------------------------------------------------------------------
     v2: den ene gældsydelse bliver til en liste med én række.

     Restgælden sættes til 0, fordi den aldrig blev oplyst. Det betyder
     "løbetid ukendt, ydelsen løber hele tidslinjen", og det er nøjagtigt den
     adfærd programmet havde før. Uden den regel ville en eksisterende brugers
     rådighedsbeløb ændre sig lydløst ved en opdatering.
     --------------------------------------------------------------------- */
  function fraV2(felter) {
    if (felter.andenGaeldYdelse !== undefined && felter.gaeld === undefined) {
      var ydelse = tal(felter.andenGaeldYdelse);
      felter.gaeld = ydelse > 0
        ? [{ navn: 'Anden gæld', restgaeld: 0, ydelse: ydelse }]
        : [];
    }
    delete felter.andenGaeldYdelse;
    delete felter.erArbejdsindkomst;
    return felter;
  }

  /* ------------------------------------------------------------------------
     Rækkerne kommer fra localStorage eller fra en fil, brugeren selv kan have
     rettet i. Alt der ikke er et brugbart objekt smides væk, så en beskadiget
     fil giver en tom liste i stedet for at vælte beregningen.

     kolonner: hvilke felter der er TAL. Navnet er altid tekst.
     --------------------------------------------------------------------- */
  var LOFT_RAEKKER = 20;

  function normaliserListe(raa, kolonner) {
    if (!raa || Object.prototype.toString.call(raa) !== '[object Array]') return [];

    var ud = [];
    for (var i = 0; i < raa.length && ud.length < LOFT_RAEKKER; i++) {
      var r = raa[i];
      if (!r || typeof r !== 'object') continue;

      var raekke = { navn: String(r.navn === undefined ? '' : r.navn).slice(0, 60).trim() };
      var harTal = false;

      for (var k = 0; k < kolonner.length; k++) {
        var navn = kolonner[k];
        var v = r[navn];
        if (typeof v === 'string') v = FMT.parse(v);
        v = Math.max(0, tal(v));
        raekke[navn] = v;
        if (v > 0) harTal = true;
      }

      /* En helt tom række er ikke data, men den kan godt være en række
         brugeren er i gang med at udfylde. Den beholdes derfor, hvis den har
         et navn.                                                             */
      if (harTal || raekke.navn) ud.push(raekke);
    }
    return ud;
  }

  function normaliserLister(felter) {
    felter.indtaegter     = normaliserListe(felter.indtaegter, ['beloeb']);
    felter.ekstraUdgifter = normaliserListe(felter.ekstraUdgifter, ['beloeb']);
    felter.gaeld          = normaliserListe(felter.gaeld, ['restgaeld', 'ydelse']);
    return felter;
  }

  /* ------------------------------------------------------------------------
     Hele vejen op til nyeste version. `felter` ændres på stedet og returneres.
     --------------------------------------------------------------------- */
  function tilNyeste(felter, skatter) {
    if (!felter || typeof felter !== 'object') return normaliserLister({});
    fraV1(felter, skatter);
    fraV2(felter);
    normaliserLister(felter);
    return felter;
  }

  return {
    NYESTE: NYESTE,
    LOFT_RAEKKER: LOFT_RAEKKER,
    fraV1: fraV1,
    fraV2: fraV2,
    normaliserListe: normaliserListe,
    normaliserLister: normaliserLister,
    tilNyeste: tilNyeste
  };
})();
