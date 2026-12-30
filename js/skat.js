/* ============================================================================
   skat.js — fra bruttoløn til nettoløn, samt værdien af rentefradraget.

   Rene funktioner. Alle beløb er ÅRLIGE kroner, medmindre andet fremgår.

   Kæden er:
     bruttoløn
       − ATP
       − egen pensionsindbetaling (arbejdsgiveradministreret)
     = AM-grundlag
       − AM-bidrag (8 % af AM-grundlaget)
     = personlig indkomst
       − beskæftigelsesfradrag, jobfradrag, befordring, fagforening/A-kasse
     = skattepligtig indkomst
       − personfradrag
     → kommuneskat + kirkeskat + bundskat + topskattetrin, begrænset af
       det skrå skatteloft for hvert trin
     = nettoløn

   Rettet i V2:
     · AM-bidraget beregnes af lønnen EFTER ATP og eget pensionsbidrag. V1 tog
       8 % af hele bruttolønnen og trak derefter hele pensionsbidraget fra, så
       AM-bidraget af pensionen talte med to gange.
     · Beskæftigelses- og jobfradrag beregnes af lønnen FØR AM-bidrag, og
       ATP og eget bidrag til arbejdsgiverordningen tæller med i grundlaget
       (ligningslovens § 9 J og § 9 K, Den juridiske vejledning C.A.4.3.7).
       V1 brugte beløbet efter AM-bidrag og pension.
     · Skatteloftet er 44,57 % af kommuneskat + bundskat + mellemskat. V1
       sammenlignede med 52,07 % og gav derfor intet nedslag i mellemskatten.

   Se ANTAGELSER.md for de forenklinger der er truffet undervejs.
   ========================================================================= */

var SKAT = (function () {

  /* ------------------------------------------------------------------------
     Marginale trin (mellemskat / topskat / top-topskat) af personlig indkomst.
     Returnerer både den samlede skat og beløbet i hvert trin, så
     skatteloftet kan beregnes trin for trin.
     --------------------------------------------------------------------- */
  function topskattetrin(personligIndkomst, s) {
    var trin = s.topskattetrin;
    var resultat = { skat: 0, dele: [] };

    for (var i = 0; i < trin.length; i++) {
      var fra = trin[i].fra;
      var til = (i + 1 < trin.length) ? trin[i + 1].fra : Infinity;
      var beloeb = Math.max(0, Math.min(personligIndkomst, til) - fra);
      if (beloeb > 0) {
        resultat.skat += beloeb * trin[i].sats;
        resultat.dele.push({ sats: trin[i].sats, beloeb: beloeb });
      }
    }
    return resultat;
  }

  /* ------------------------------------------------------------------------
     Nettoløn for ÉN person.

     opt:
       bruttoAarlig       årlig bruttoløn i kroner
       kommuneskat        procent, fx 24.5
       kirkeskat          procent, fx 0.74 (sæt 0 hvis ikke medlem)
       pensionPct         egen pensionsindbetaling i procent af bruttoløn
       befordringsfradrag årligt kørselsfradrag (valgfrit)
       fagforeningAkasse  årligt fradrag for fagforening og A-kasse (valgfrit)
       satser             valgfri overstyring af SATSER.skat

     Indkomsten behandles som lønindkomst. Vil man se effekten af en lavere
     indkomst, sættes bruttolønnen ned, og skatten beregnes forfra.
     --------------------------------------------------------------------- */
  function nettoloen(opt) {
    var s = opt.satser || SATSER.skat;
    var brutto = Math.max(0, opt.bruttoAarlig || 0);

    var kommuneSats = (opt.kommuneskat || 0) / 100;
    var kirkeSats = (opt.kirkeskat || 0) / 100;

    /* 1. ATP betales af lønmodtagere og trækkes før AM-bidraget. */
    var atp = Math.min(s.atpPrAar, brutto);

    /* 2. Egen pensionsindbetaling til en arbejdsgiveradministreret ordning
          er bortseelsesberettiget: den indgår hverken i AM-grundlaget eller
          i den personlige indkomst, men er heller ikke til rådighed nu.
          (Pensionsselskabet afregner selv AM-bidraget af indbetalingen.)   */
    var pension = Math.min(brutto - atp,
      brutto * Math.max(0, (opt.pensionPct || 0) / 100));

    /* 3. AM-bidraget er 8 % af lønnen efter ATP og eget pensionsbidrag.   */
    var amGrundlag = Math.max(0, brutto - atp - pension);
    var amBidrag = amGrundlag * s.amBidrag;

    var personligIndkomst = amGrundlag - amBidrag;

    /* 4. Ligningsmæssige fradrag.
          Grundlaget for beskæftigelses- og jobfradrag er lønnen FØR
          AM-bidrag. ATP og eget bidrag til arbejdsgiverordningen tæller
          med, så grundlaget er hele bruttolønnen (ligningslovens § 9 J og
          § 9 K). Arbejdsgiverens egen pensionsandel tæller også med efter
          loven, men kendes ikke her. Det betyder kun noget for lønninger
          under fradragets loft.                                            */
    var arbejdsindkomst = brutto;

    var beskaeftigelsesfradrag = Math.min(
      arbejdsindkomst * s.beskaeftigelsesfradragPct,
      s.beskaeftigelsesfradragMax
    );

    var enligFradrag = 0;
    if (opt.enligForsoerger) {
      enligFradrag = Math.min(
        arbejdsindkomst * s.enligForsoergerfradragPct,
        s.enligForsoergerfradragMax
      );
    }

    var jobfradrag = Math.min(
      Math.max(0, arbejdsindkomst - s.jobfradragBundgraense) * s.jobfradragPct,
      s.jobfradragMax
    );

    var oevrigeFradrag = Math.max(0, opt.befordringsfradrag || 0)
                       + Math.max(0, opt.fagforeningAkasse || 0);

    var ligningsmaessigeFradrag = beskaeftigelsesfradrag + enligFradrag
                                + jobfradrag + oevrigeFradrag;

    var skattepligtigIndkomst = Math.max(0, personligIndkomst - ligningsmaessigeFradrag);

    /* 5. Skatterne. Personfradraget giver nedslag i både kommune-/kirkeskat
          og bundskat, hver med sin egen sats.                              */
    var kommuneGrundlag = Math.max(0, skattepligtigIndkomst - s.personfradrag);
    var kommuneskat = kommuneGrundlag * kommuneSats;
    var kirkeskat = kommuneGrundlag * kirkeSats;

    var bundskatGrundlag = Math.max(0, personligIndkomst - s.personfradrag);
    var bundskat = bundskatGrundlag * s.bundskat;

    var top = topskattetrin(personligIndkomst, s);

    /* 6. Det skrå skatteloft: overstiger kommuneskat + bundskat +
          mellemskat loftet, sættes mellemskatten ned med forskellen.
          Mellemskatten betales af al personlig indkomst over
          mellemskattegrænsen, så nedslaget gælder hele det beløb.
          Kirkeskatten tæller ikke med.                                     */
    var nedslag = 0;
    var mellem = s.topskattetrin[0];
    if (mellem && s.skatteloft > 0) {
      var over = kommuneSats + s.bundskat + mellem.sats - s.skatteloft;
      if (over > 0) {
        nedslag = Math.min(over, mellem.sats) * Math.max(0, personligIndkomst - mellem.fra);
      }
    }

    var samletSkat = kommuneskat + kirkeskat + bundskat + top.skat - nedslag;
    if (samletSkat < 0) samletSkat = 0;

    var nettoAarlig = brutto - amBidrag - atp - pension - samletSkat;

    return {
      bruttoAarlig: brutto,
      amGrundlag: amGrundlag,
      amBidrag: amBidrag,
      atp: atp,
      pension: pension,
      personligIndkomst: personligIndkomst,
      beskaeftigelsesfradrag: beskaeftigelsesfradrag,
      enligForsoergerfradrag: enligFradrag,
      jobfradrag: jobfradrag,
      oevrigeFradrag: oevrigeFradrag,
      ligningsmaessigeFradrag: ligningsmaessigeFradrag,
      skattepligtigIndkomst: skattepligtigIndkomst,
      kommuneskat: kommuneskat,
      kirkeskat: kirkeskat,
      bundskat: bundskat,
      topskat: top.skat,
      skatteloftsnedslag: nedslag,
      samletSkat: samletSkat,
      nettoAarlig: nettoAarlig,
      nettoMaanedlig: nettoAarlig / 12,
      /* Den EFFEKTIVE skatteprocent: den samlede skat i forhold til den
         personlige indkomst (lønnen efter ATP, pension og AM-bidrag).
         Bemærk at den ikke er den samme som trækprocenten på
         forskudsopgørelsen — trækprocenten er højere, fordi den anvendes
         efter at månedsfradraget er trukket fra.                           */
      effektivSkatteprocent: personligIndkomst > 0
        ? samletSkat / personligIndkomst * 100 : 0
    };
  }

  /* ------------------------------------------------------------------------
     Marginalskatten: hvad der forsvinder i skat af de næste 1.000 kroner.
     Beregnes ved at køre modellen igen, så tallet altid er konsistent med
     resten af beregningen.
     --------------------------------------------------------------------- */
  function marginalskat(opt) {
    var skridt = 1000;
    var a = nettoloen(opt);
    var b = nettoloen(Object.assign({}, opt, { bruttoAarlig: (opt.bruttoAarlig || 0) + skridt }));
    return 1 - (b.nettoAarlig - a.nettoAarlig) / skridt;
  }

  /* ------------------------------------------------------------------------
     Værdien af rentefradraget (negativ nettokapitalindkomst).

     Renteudgifter — inklusive bidrag til realkreditinstituttet, som også er
     fradragsberettiget — giver en skattebesparelse på:

        (kommuneskat + kirkeskat + 8 procentpoint)  af de første 50.000 kr.
        (kommuneskat + kirkeskat)                   af resten

     Grænsen fordobles for ægtefæller og samlevende, der hæfter i fællesskab.

     renteudgifterAarlige  kroner pr. år
     antalPersoner         1 eller 2
     --------------------------------------------------------------------- */
  function rentefradrag(renteudgifterAarlige, kommuneskat, kirkeskat, antalPersoner, satser) {
    var s = satser || SATSER.skat;
    var renter = Math.max(0, renteudgifterAarlige || 0);
    var graense = s.rentefradragGraense * Math.max(1, antalPersoner || 1);

    var kommuneSats = (kommuneskat || 0) / 100;
    var kirkeSats = (kirkeskat || 0) / 100;
    var grundsats = kommuneSats + kirkeSats;

    var under = Math.min(renter, graense);
    var over = Math.max(0, renter - graense);

    var vaerdiUnder = under * (grundsats + s.rentefradragTillaegPct);
    var vaerdiOver = over * grundsats;

    return {
      renteudgifter: renter,
      graense: graense,
      beloebUnderGraense: under,
      beloebOverGraense: over,
      satsUnderGraense: grundsats + s.rentefradragTillaegPct,
      satsOverGraense: grundsats,
      vaerdiAarlig: vaerdiUnder + vaerdiOver,
      vaerdiMaanedlig: (vaerdiUnder + vaerdiOver) / 12
    };
  }

  return {
    nettoloen: nettoloen,
    marginalskat: marginalskat,
    rentefradrag: rentefradrag,
    topskattetrin: topskattetrin
  };
})();
