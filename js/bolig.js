/* ============================================================================
   bolig.js — ejendomsskatter, købsomkostninger og skøn over boligens tal.

   Rene funktioner. Årlige beløb medmindre navnet siger andet.

   Boligskattereformen fra 2024 ligger til grund:
     • Beregningsgrundlaget er 80 % af vurderingen (forsigtighedsprincippet).
     • Ejendomsværdiskatten er progressiv.
     • Grundskylden beregnes med en kommunal promille.

   Der regnes UDEN skatterabat og UDEN stigningsbegrænsning. Rabatordningen
   gælder kun ejere fra før 1. januar 2024 og følger ikke med ved salg — en ny
   køber får den ikke. Det er både korrekt for en køber og det dyreste skøn.
   ========================================================================= */

var BOLIG = (function () {

  /* ------------------------------------------------------------------------
     Ejendomsværdiskat: lav sats op til progressionsgrænsen, høj sats over.
     --------------------------------------------------------------------- */
  function ejendomsvaerdiskat(ejendomsvurdering, satser) {
    var s = satser || SATSER.ejendomsvaerdiskat;
    var vurdering = Math.max(0, ejendomsvurdering || 0);
    var grundlag = vurdering * s.grundlagPct;

    var under = Math.min(grundlag, s.progressionsgraense);
    var over = Math.max(0, grundlag - s.progressionsgraense);

    var aarlig = under * s.sats + over * s.satsOverGraense;

    return {
      vurdering: vurdering,
      grundlag: grundlag,
      beloebUnderGraense: under,
      beloebOverGraense: over,
      aarlig: aarlig,
      maanedlig: aarlig / 12
    };
  }

  /* ------------------------------------------------------------------------
     Grundskyld: promille af 80 % af grundværdien.
     --------------------------------------------------------------------- */
  function grundskyld(grundvaerdi, promille, satser) {
    var s = satser || SATSER.grundskyld;
    var vaerdi = Math.max(0, grundvaerdi || 0);
    var p = (promille !== undefined && promille !== null && isFinite(promille))
      ? promille : s.standardPromille;

    var grundlag = vaerdi * s.grundlagPct;
    var aarlig = grundlag * p / 1000;

    return {
      grundvaerdi: vaerdi,
      promille: p,
      grundlag: grundlag,
      aarlig: aarlig,
      maanedlig: aarlig / 12
    };
  }

  /* Begge ejendomsskatter samlet. */
  function ejendomsskatter(opt) {
    var evs = ejendomsvaerdiskat(opt.ejendomsvurdering);
    var gs = grundskyld(opt.grundvaerdi, opt.grundskyldspromille);
    return {
      ejendomsvaerdiskat: evs,
      grundskyld: gs,
      aarlig: evs.aarlig + gs.aarlig,
      maanedlig: (evs.aarlig + gs.aarlig) / 12
    };
  }

  /* ------------------------------------------------------------------------
     Tinglysningsafgiftens variable del afrundes opad til nærmeste 100 kr.
     --------------------------------------------------------------------- */
  function afrundOp100(v) {
    return Math.ceil(Math.max(0, v) / 100) * 100;
  }

  /* ------------------------------------------------------------------------
     Købsomkostninger — engangsudgifterne ved selve købet.

     opt: koebspris, realkreditHovedstol, bankHovedstol, satser (valgfri)

     Der betales tinglysningsafgift to steder: på ejerskiftet (skødet) og på
     hvert pantebrev. Både realkreditlånet og et eventuelt banklån med pant i
     boligen udløser afgift.
     --------------------------------------------------------------------- */
  function koebsomkostninger(opt) {
    var s = opt.satser || SATSER.koebsomkostninger;
    var pris = Math.max(0, opt.koebspris || 0);
    var rk = Math.max(0, opt.realkreditHovedstol || 0);
    var bank = Math.max(0, opt.bankHovedstol || 0);

    var poster = [];

    /* Skødet */
    poster.push({
      navn: 'Tinglysningsafgift, ejerskifte',
      beloeb: s.tinglysningFastEjerskifte + afrundOp100(pris * s.tinglysningPctEjerskifte),
      forklaring: 'Fast afgift plus ' + FMT.pct(s.tinglysningPctEjerskifte, 1) + ' af købesummen'
    });

    /* Pantebreve */
    if (rk > 0) {
      poster.push({
        navn: 'Tinglysningsafgift, realkreditpant',
        beloeb: s.tinglysningFastPant + afrundOp100(rk * s.tinglysningPctPant),
        forklaring: 'Fast afgift plus ' + FMT.pct(s.tinglysningPctPant, 2) + ' af hovedstolen'
      });
    }
    if (bank > 0) {
      poster.push({
        navn: 'Tinglysningsafgift, bankpant',
        beloeb: s.tinglysningFastPant + afrundOp100(bank * s.tinglysningPctPant),
        forklaring: 'Fast afgift plus ' + FMT.pct(s.tinglysningPctPant, 2) + ' af banklånet'
      });
    }

    if (s.laanesagsgebyr > 0 && (rk > 0 || bank > 0)) {
      poster.push({
        navn: 'Lånesagsgebyr',
        beloeb: s.laanesagsgebyr,
        forklaring: 'Institutternes gebyr for at oprette lånet'
      });
    }

    if (s.kurtagePct > 0 && rk > 0) {
      poster.push({
        navn: 'Kurtage',
        beloeb: rk * s.kurtagePct,
        forklaring: FMT.pct(s.kurtagePct, 2) + ' af hovedstolen ved salg af obligationerne'
      });
    }

    if (s.boligadvokat > 0) {
      poster.push({
        navn: 'Boligadvokat/rådgiver',
        beloeb: s.boligadvokat,
        forklaring: 'Gennemgang af handlen og berigtigelse'
      });
    }

    if (s.tilstandsrapportMv > 0) {
      poster.push({
        navn: 'Tilstandsrapport m.v.',
        beloeb: s.tilstandsrapportMv,
        forklaring: 'Betales normalt af sælger'
      });
    }

    var total = 0;
    for (var i = 0; i < poster.length; i++) total += poster[i].beloeb;

    return { poster: poster, total: total };
  }

  /* ------------------------------------------------------------------------
     Skøn brugt til at forudfylde felterne. Alle kan rettes af brugeren.
     --------------------------------------------------------------------- */

  /* Grundværdien som andel af den samlede vurdering, efter boligtype. */
  function skoennetGrundvaerdi(vurdering, boligtype) {
    var t = SATSER.boligtyper[boligtype] || SATSER.boligtyper.villa;
    return Math.round((vurdering || 0) * t.grundvaerdiAndel / 1000) * 1000;
  }

  /* Månedligt forbrug til varme, vand og el ud fra areal og boligtype. */
  function skoennetForbrug(areal, boligtype) {
    var t = SATSER.boligtyper[boligtype] || SATSER.boligtyper.villa;
    return Math.round(Math.max(0, areal || 0) * t.forbrugPrM2 / 12 / 50) * 50;
  }

  return {
    ejendomsvaerdiskat: ejendomsvaerdiskat,
    grundskyld: grundskyld,
    ejendomsskatter: ejendomsskatter,
    koebsomkostninger: koebsomkostninger,
    skoennetGrundvaerdi: skoennetGrundvaerdi,
    skoennetForbrug: skoennetForbrug,
    afrundOp100: afrundOp100
  };
})();
