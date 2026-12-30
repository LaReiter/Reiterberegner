/* ============================================================================
   laan.js — låneberegning: annuitet, amortiseringsplan, bidrag, kurstab,
             afdragsfrihed og restløbetid på eksisterende gæld.

   Rene funktioner. Ingen DOM, ingen globale sideeffekter.

   Alle renter angives som ÅRLIG nominel rente som andel (0,045 = 4,5 %).
   Alle bidragssatser angives som ÅRLIG andel af restgælden.
   Perioden er måneder — se ANTAGELSER.md om månedlige vs. kvartårlige terminer.
   ========================================================================= */

var LAAN = (function () {

  /* ------------------------------------------------------------------------
     Annuitetsydelse: den faste ydelse (rente + afdrag, UDEN bidrag) der
     nedbringer hovedstolen til nul over antalMaaneder.

         y = H · r / (1 − (1 + r)^−n)

     maanedsrente er den månedlige rente (årlig rente / 12).
     --------------------------------------------------------------------- */
  function annuitetsydelse(hovedstol, maanedsrente, antalMaaneder) {
    if (antalMaaneder <= 0) return 0;
    if (hovedstol <= 0) return 0;
    if (maanedsrente <= 0) return hovedstol / antalMaaneder;
    return hovedstol * maanedsrente / (1 - Math.pow(1 + maanedsrente, -antalMaaneder));
  }

  /* ------------------------------------------------------------------------
     Bidragssats ud fra belåningsgrad (LTV), afdragsfrihed og rentetype.

     Satsen er marginal: de første 40 % af boligens værdi betaler én sats,
     de næste 20 % en højere, og resten den højeste. Lånets sats er det
     vægtede gennemsnit. Ligger hovedstolen over det sidste bånd (det kan
     den ved kurs under 100), betaler den overskydende del sidste bånds sats.

     V1 gav hele lånet satsen for det bånd, belåningsgraden endte i.
     --------------------------------------------------------------------- */
  function bidragssats(ltv, afdragsfri, variabel, satser) {
    var s = (satser || SATSER.laan).bidrag;
    var grund = variabel ? s.variabel : s.fast;
    var tillaeg = variabel ? s.tillaegAfdragsfriVariabel : s.tillaegAfdragsfriFast;

    if (!(ltv > 0)) return grund[0] + (afdragsfri ? tillaeg[0] : 0);

    var sum = 0, nedre = 0, sidste = grund.length - 1;
    for (var i = 0; i <= sidste; i++) {
      var oevre = (i === sidste) ? Math.max(ltv, s.tilOgMedLtv[i]) : s.tilOgMedLtv[i];
      var del = Math.max(0, Math.min(ltv, oevre) - nedre);
      sum += del * (grund[i] + (afdragsfri ? tillaeg[i] : 0));
      nedre = oevre;
    }
    return sum / ltv;
  }

  /* ------------------------------------------------------------------------
     Fordel finansieringen mellem udbetaling, realkreditlån og banklån.

       • Realkredit kan højst udgøre 80 % af købesummen (lovkrav).
       • Udbetalingen skal være mindst 5 % af købesummen (lovkrav).
       • Banklånet dækker det der mangler mellem udbetaling og de 80 %.
       • Kurstab: hovedstolen er større end det man får udbetalt, fordi
         obligationerne sælges til en kurs under 100.

     Returnerer beløb i kroner samt belåningsgraden for realkreditlånet.
     --------------------------------------------------------------------- */
  function fordelFinansiering(opt) {
    var pris = Math.max(0, opt.koebspris);
    var maksLtv = opt.maksRealkreditLtv !== undefined
      ? opt.maksRealkreditLtv : SATSER.laan.maksRealkreditLtv;

    var udbetaling = Math.min(Math.max(0, opt.udbetaling), pris);

    var realkreditBehov = Math.max(0, Math.min(maksLtv * pris, pris - udbetaling));
    var bankBehov = Math.max(0, pris - udbetaling - realkreditBehov);

    var rkKurs = opt.realkreditKurs || 100;
    var bankKurs = opt.bankKurs || 100;

    var realkreditHovedstol = realkreditBehov / (rkKurs / 100);
    var bankHovedstol = bankBehov / (bankKurs / 100);

    return {
      koebspris: pris,
      udbetaling: udbetaling,
      udbetalingPct: pris > 0 ? udbetaling / pris : 0,
      realkreditBehov: realkreditBehov,
      realkreditHovedstol: realkreditHovedstol,
      realkreditKurstab: realkreditHovedstol - realkreditBehov,
      bankBehov: bankBehov,
      bankHovedstol: bankHovedstol,
      bankKurstab: bankHovedstol - bankBehov,
      // Belåningsgrad målt på hovedstolen — det er den bidragssatsen følger.
      ltv: pris > 0 ? realkreditHovedstol / pris : 0
    };
  }

  /* ------------------------------------------------------------------------
     Rentefunktion for en låntype.

     Fastforrentede lån har samme rente i hele løbetiden. Variable lån
     (F3/F5) får renten fastsat igen ved hver rentetilpasning; med
     stressPctPoint > 0 lægges der et procentpoint til ved HVER tilpasning,
     så man kan se hvad en stigende rente betyder.

     Returnerer en funktion md → årlig nominel rente.
     --------------------------------------------------------------------- */
  function renteFunktion(laantype, stressPctPoint) {
    var grundrente = laantype.rente;
    var stress = (stressPctPoint || 0) / 100;

    if (laantype.fastRente || stress === 0) {
      return function () { return grundrente; };
    }

    // Antal måneder mellem rentetilpasninger udledes af låntypens id (F5 → 5 år).
    var aarMellemTilpasning = laantype.tilpasningAar || 5;
    var periode = aarMellemTilpasning * 12;

    return function (md) {
      var antalTilpasninger = Math.floor((md - 1) / periode);
      return Math.max(0, grundrente + antalTilpasninger * stress);
    };
  }

  /* ------------------------------------------------------------------------
     Amortiseringsplan måned for måned.

     opt:
       hovedstol           kroner
       renteForMaaned      funktion md → årlig nominel rente
       antalMaaneder       samlet løbetid, fx 360
       afdragsfriMaaneder  antal måneder uden afdrag, fx 120
       bidragssats         årlig andel af restgælden

     Hver række: { md, rente, bidrag, afdrag, ydelse, restgaeldStart, restgaeld }
     hvor ydelse = rente + bidrag + afdrag (det man faktisk betaler).

     Ydelsen genberegnes når renten ændrer sig, og når afdragsfriheden
     udløber — netop det ydelsesspring vi vil vise brugeren.
     --------------------------------------------------------------------- */
  function amortiseringsplan(opt) {
    var n = opt.antalMaaneder;
    var afdragsfri = opt.afdragsfriMaaneder || 0;
    var bidragAndel = opt.bidragssats || 0;
    var renteForMaaned = opt.renteForMaaned;

    var plan = [];
    var restgaeld = opt.hovedstol;
    var ydelseCache = null;
    var sidsteRente = null;

    for (var md = 1; md <= n; md++) {
      var aarligRente = renteForMaaned(md);
      var r = aarligRente / 12;

      var rente = restgaeld * r;
      var bidrag = restgaeld * bidragAndel / 12;
      var afdrag = 0;

      if (md > afdragsfri && restgaeld > 0) {
        // Genberegn annuiteten ved start af afdragsperioden og ved rentehop.
        if (ydelseCache === null || aarligRente !== sidsteRente) {
          ydelseCache = annuitetsydelse(restgaeld, r, n - md + 1);
        }
        afdrag = ydelseCache - rente;
        if (afdrag < 0) afdrag = 0;
        // Sidste termin lukker gælden helt, så afrundinger ikke efterlader en rest.
        if (md === n || afdrag > restgaeld) afdrag = restgaeld;
      } else {
        // I den afdragsfrie periode er der ingen annuitet at holde fast i.
        ydelseCache = null;
      }

      sidsteRente = aarligRente;

      plan.push({
        md: md,
        aarligRente: aarligRente,
        rente: rente,
        bidrag: bidrag,
        afdrag: afdrag,
        ydelse: rente + bidrag + afdrag,
        restgaeldStart: restgaeld,
        restgaeld: restgaeld - afdrag
      });

      restgaeld -= afdrag;
    }

    return plan;
  }

  /* ------------------------------------------------------------------------
     Summer en amortiseringsplan for ét kalenderår (1-baseret).
     --------------------------------------------------------------------- */
  function aarSum(plan, aar) {
    var fra = (aar - 1) * 12;
    var til = Math.min(fra + 12, plan.length);
    var sum = { rente: 0, bidrag: 0, afdrag: 0, ydelse: 0, maaneder: 0 };
    for (var i = fra; i < til; i++) {
      sum.rente += plan[i].rente;
      sum.bidrag += plan[i].bidrag;
      sum.afdrag += plan[i].afdrag;
      sum.ydelse += plan[i].ydelse;
      sum.maaneder++;
    }
    sum.restgaeldUltimo = til > 0 ? plan[til - 1].restgaeld : 0;
    return sum;
  }

  /* Månedsgennemsnit for et år — det tal der vises som "månedlig udgift". */
  function maanedsgennemsnit(plan, aar) {
    var s = aarSum(plan, aar || 1);
    if (s.maaneder === 0) return { rente: 0, bidrag: 0, afdrag: 0, ydelse: 0 };
    return {
      rente: s.rente / s.maaneder,
      bidrag: s.bidrag / s.maaneder,
      afdrag: s.afdrag / s.maaneder,
      ydelse: s.ydelse / s.maaneder
    };
  }

  /* Ydelsen i første måned EFTER afdragsfriheden — ydelsesspringet.
     Returnerer null for lån med afdrag fra start.                          */
  function ydelseEfterAfdragsfrihed(plan, afdragsfriMaaneder) {
    if (!afdragsfriMaaneder || afdragsfriMaaneder >= plan.length) return null;
    return plan[afdragsfriMaaneder].ydelse;
  }

  /* ------------------------------------------------------------------------
     Restløbetid i måneder for eksisterende gæld.

         n = restgæld / ydelse

     Restgælden forstås her som det BELØB DER RESTERER AT BETALE, altså afdrag
     og renter under ét, sådan som det står på kontoudtoget. Derfor er der
     ingen rente at regne med: den er allerede indeholdt i ydelsen, og
     løbetiden er ganske enkelt beløbet divideret med det man betaler.

     Brugeren kender sjældent løbetiden på sit forbrugslån, men kender altid
     restgælden og ydelsen. Derfor udledes løbetiden her, så gælden kan falde
     bort af tidslinjen når den er betalt ud.

     Grænsetilfældene har begge et defineret svar, så en halvt udfyldt række
     aldrig giver NaN videre i modellen:
       ydelse ≤ 0        → 0 måneder (ingen udgift)
       restgæld ≤ 0      → LOFT (beløbet er ukendt, udgiften løber videre)
     --------------------------------------------------------------------- */
  var LOEBETID_LOFT = 360;          /* 30 år, samme horisont som tidslinjen */

  function restloebetid(restgaeld, ydelse) {
    var H = Number(restgaeld) || 0;
    var y = Number(ydelse) || 0;

    if (y <= 0) return 0;
    if (H <= 0) return LOEBETID_LOFT;

    return Math.max(0, Math.min(LOEBETID_LOFT, Math.ceil(H / y)));
  }

  /* Samlet betaling over hele løbetiden — renter og bidrag er "prisen". */
  function samletBetaling(plan) {
    var t = { rente: 0, bidrag: 0, afdrag: 0, ydelse: 0 };
    for (var i = 0; i < plan.length; i++) {
      t.rente += plan[i].rente;
      t.bidrag += plan[i].bidrag;
      t.afdrag += plan[i].afdrag;
      t.ydelse += plan[i].ydelse;
    }
    return t;
  }

  return {
    annuitetsydelse: annuitetsydelse,
    bidragssats: bidragssats,
    fordelFinansiering: fordelFinansiering,
    renteFunktion: renteFunktion,
    amortiseringsplan: amortiseringsplan,
    aarSum: aarSum,
    restloebetid: restloebetid,
    LOEBETID_LOFT: LOEBETID_LOFT,
    maanedsgennemsnit: maanedsgennemsnit,
    ydelseEfterAfdragsfrihed: ydelseEfterAfdragsfrihed,
    samletBetaling: samletBetaling
  };
})();
