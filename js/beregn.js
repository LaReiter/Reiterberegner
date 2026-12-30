/* ============================================================================
   beregn.js — scenariemotoren.

   Binder laan.js, skat.js og bolig.js sammen til det brugeren skal se:
   månedlige udgifter og rådighedsbeløb for hver låntype.

   Rene funktioner. Alt hvad UI'et skal vise, kommer ud af beregnAlle().
   ========================================================================= */

var BEREGN = (function () {

  function tal(v) { return (typeof v === 'number' && isFinite(v)) ? v : 0; }

  /* ------------------------------------------------------------------------
     Husstandens indkomst efter skat, pr. måned.

     indkomstFaktor skalerer bruttolønnen (1,0 = uændret) — det er
     indkomst-slideren. Fordi skatten beregnes forfra hver gang, falder
     topskatten væk af sig selv når indkomsten sættes ned.

     Har brugeren indtastet sin egen nettoløn under "Avanceret", bruges den
     som udgangspunkt og skaleres med det forhold modellen selv finder mellem
     den nye og den oprindelige indkomst. Så virker slideren stadig.
     --------------------------------------------------------------------- */
  function nettoIndkomst(inp) {
    var faktor = inp.indkomstFaktor !== undefined ? inp.indkomstFaktor : 1;
    var antal = inp.antalKoebere >= 2 ? 2 : 1;
    var kirke = inp.kirkeskat ? tal(inp.kirkeskatPct) : 0;

    function forPerson(bruttoMaanedlig, f) {
      return SKAT.nettoloen({
        bruttoAarlig: tal(bruttoMaanedlig) * 12 * f,
        kommuneskat: tal(inp.kommuneskat),
        kirkeskat: kirke,
        pensionPct: tal(inp.pensionPct),
        /* Befordring og kontingent er oplyst for HELE husstanden. Fradraget
           deles ligeligt mellem køberne, så det kun tæller med én gang.
           (I V1 fik hver køber det fulde beløb, og fradraget talte dobbelt.) */
        befordringsfradrag: tal(inp.befordringsfradrag) / antal,
        /* Kontingentet oplyses månedligt, fordi det også er en udgift.
           Skattemodellen regner i årlige fradrag, så det ganges op her. */
        fagforeningAkasse: tal(inp.fagforeningAkasseMd) * 12 / antal,
        enligForsoerger: antal === 1 && tal(inp.antalBoern) > 0
      });
    }

    function summer(f) {
      var p1 = forPerson(inp.bruttoloen1, f);
      var p2 = antal === 2 ? forPerson(inp.bruttoloen2, f) : null;
      return {
        personer: p2 ? [p1, p2] : [p1],
        nettoMaanedlig: p1.nettoMaanedlig + (p2 ? p2.nettoMaanedlig : 0),
        bruttoMaanedlig: (p1.bruttoAarlig + (p2 ? p2.bruttoAarlig : 0)) / 12,
        samletSkat: p1.samletSkat + (p2 ? p2.samletSkat : 0)
      };
    }

    var nu = summer(faktor);
    var netto = nu.nettoMaanedlig;
    var overstyret = false;

    var overstyring = tal(inp.nettoloenOverstyring);
    if (overstyring > 0) {
      var udgangspunkt = summer(1);
      var forhold = udgangspunkt.nettoMaanedlig > 0
        ? nu.nettoMaanedlig / udgangspunkt.nettoMaanedlig : 1;
      netto = overstyring * forhold;
      overstyret = true;
    }

    /* Børne- og ungeydelse er skattefri og lægges til. */
    var boerneYdelse = tal(inp.antalBoern) * tal(inp.boerneYdelse);

    /* Brugerens egne indtægter: boligstøtte, SU, friplads og hvad der ellers
       kommer ind uden at være løn. De er skattefrie i modellen, fordi de
       indtastes som det beløb der faktisk går ind på kontoen.
       Indkomst-slideren rører dem ikke: den skalerer lønnen, ikke ydelserne. */
    var egne = inp.indtaegter || [];
    var egnePoster = [];
    var egneSum = 0;
    for (var i = 0; i < egne.length; i++) {
      var b = tal(egne[i] && egne[i].beloeb);
      if (b <= 0) continue;
      egnePoster.push({ navn: (egne[i].navn || 'Anden indtægt'), beloeb: b, egen: true });
      egneSum += b;
    }

    return {
      personer: nu.personer,
      bruttoMaanedlig: nu.bruttoMaanedlig,
      nettoLoenMaanedlig: netto,
      boerneYdelseMaanedlig: boerneYdelse,
      indtaegtPoster: egnePoster,
      indtaegterMaanedlig: egneSum,
      samletMaanedlig: netto + boerneYdelse + egneSum,
      overstyret: overstyret,
      faktor: faktor
    };
  }

  /* ------------------------------------------------------------------------
     Faste udgifter der ikke afhænger af låntypen, pr. måned.

     Ejerudgiften indtastes som den står i salgsopstillingen. "Ejerudgift" er
     et lovbestemt begreb fra ejendomsmæglerloven (2015), og den samlede
     ejerudgift pr. måned indeholder ALTID ejendomsværdiskat og grundskyld,
     foruden forsikring, ejerforening og renovation.

     Programmet beregner selv de to skatter — det er nødvendigt, fordi de
     afhænger af køberen og ikke af sælgeren — så de trækkes ud af det
     indtastede beløb igen. Ellers ville de tælle med to gange.

     `skatter` er resultatet af BOLIG.ejendomsskatter(). Udelades det, sker
     der intet fradrag.
     --------------------------------------------------------------------- */

  /* ------------------------------------------------------------------------
     Husstandens eksisterende gæld: billån, forbrugslån, studiegæld.

     Brugeren kender restgælden og ydelsen, sjældent løbetiden, så den udledes
     med LAAN.restloebetid(). Det gør det muligt at lade gælden falde bort af
     tidslinjen, når den er betalt ud, i stedet for at lade den løbe i 30 år.

     Er restgælden ikke oplyst (0), løber ydelsen hele horisonten. Det er den
     forsigtige antagelse, og det er samtidig præcis den adfærd programmet
     havde, dengang der kun kunne oplyses én samlet ydelse.
     --------------------------------------------------------------------- */
  function samlGaeld(liste) {
    var raekker = liste || [];
    var poster = [];
    var ydelseSum = 0;

    for (var i = 0; i < raekker.length; i++) {
      var r = raekker[i] || {};
      var ydelse = tal(r.ydelse);
      if (ydelse <= 0) continue;

      var restgaeld = tal(r.restgaeld);

      poster.push({
        navn: r.navn || 'Anden gæld',
        restgaeld: restgaeld,
        ydelse: ydelse,
        maaneder: LAAN.restloebetid(restgaeld, ydelse),
        /* Uoplyst restgæld kan ikke give en rigtig løbetid. */
        loebetidKendt: restgaeld > 0
      });
      ydelseSum += ydelse;
    }

    /* Ydelsen i et givet år, 1-baseret. Slutter en gæld midt i året, tæller
       den kun med for de måneder den løber, så kurven knækker én gang og
       ikke to.                                                              */
    function ydelseIAar(aar) {
      var fra = (Math.max(1, aar) - 1) * 12;
      var sum = 0;
      for (var j = 0; j < poster.length; j++) {
        var tilbage = Math.max(0, Math.min(12, poster[j].maaneder - fra));
        sum += poster[j].ydelse * tilbage / 12;
      }
      return sum;
    }

    return { poster: poster, ydelseSum: ydelseSum, ydelseIAar: ydelseIAar };
  }

  function fasteUdgifter(inp, skatter) {
    var raa = tal(inp.ejerudgiftRaa);

    var fratrukketEVS = skatter ? skatter.ejendomsvaerdiskat.maanedlig : 0;
    var fratrukketGrundskyld = skatter ? skatter.grundskyld.maanedlig : 0;

    /* Fradraget kan ikke overstige beløbet selv. Salgsopstillingens skatter er
       beregnet på en standardforudsætning om køberen og kan afvige fra de tal
       programmet regner sig frem til.                                        */
    var fradrag = fratrukketEVS + fratrukketGrundskyld;
    if (fradrag > raa) {
      fratrukketEVS = Math.min(fratrukketEVS, raa);
      fratrukketGrundskyld = raa - fratrukketEVS;
      fradrag = raa;
    }

    var ejerudgift = raa - fradrag;
    var forbrug = tal(inp.forbrug);
    var gaeld = samlGaeld(inp.gaeld);

    /* Posterne hver for sig, så specifikationen kan vise dem enkeltvis. */
    var poster = [
      { navn: 'Internet, tv og mobil', beloeb: tal(inp.internetTvMobil) },
      { navn: 'Forsikringer', beloeb: tal(inp.forsikringer) },
      { navn: 'Transport', beloeb: tal(inp.transport) },
      { navn: 'Pasning og skole', beloeb: tal(inp.pasning) },
      { navn: 'Fagforening og A-kasse', beloeb: tal(inp.fagforeningAkasseMd) },
      { navn: 'Abonnementer og øvrigt', beloeb: tal(inp.abonnementerOevrigt) },
      { navn: 'Andet fast', beloeb: tal(inp.andetFast) }
    ];

    /* Brugerens egne udgiftsrækker lægges i samme liste som de faste, så alt
       nedenstrøms (summen, fordelingsgrafen, specifikationen) får dem med
       uden at skulle vide at de er anderledes.                              */
    var ekstra = inp.ekstraUdgifter || [];
    for (var e = 0; e < ekstra.length; e++) {
      var beloeb = tal(ekstra[e] && ekstra[e].beloeb);
      if (beloeb <= 0) continue;
      poster.push({
        navn: (ekstra[e].navn || 'Andet fast'),
        beloeb: beloeb,
        egen: true
      });
    }

    var oevrige = 0;
    for (var i = 0; i < poster.length; i++) oevrige += poster[i].beloeb;

    return {
      ejerudgift: ejerudgift,
      ejerudgiftDetalje: {
        raa: raa,
        fratrukketGrundskyld: fratrukketGrundskyld,
        fratrukketEVS: fratrukketEVS,
        netto: ejerudgift
      },
      forbrug: forbrug,
      poster: poster,
      oevrige: oevrige,
      gaeld: gaeld,
      /* Navnet bevares: fordelingsgrafen og specifikationen læser det. */
      andenGaeld: gaeld.ydelseSum,
      total: ejerudgift + forbrug + oevrige + gaeld.ydelseSum
    };
  }

  /* ------------------------------------------------------------------------
     Vejledende rådighedsbeløb — bankernes tommelfingerregel for hvad der
     skal være tilbage til mad, tøj og fritid.
     --------------------------------------------------------------------- */
  function raadighedsnorm(antalKoebere, antalBoern) {
    var r = SATSER.raadighed;
    var basis = (antalKoebere >= 2) ? r.parSamlet : r.enligVoksen;
    return basis + Math.max(0, tal(antalBoern)) * r.prBarn;
  }

  function raadighedsstatus(raadighed, norm) {
    if (raadighed < norm) return 'kritisk';
    if (raadighed < norm * SATSER.raadighed.gulGraenseFaktor) return 'stram';
    return 'god';
  }

  /* ------------------------------------------------------------------------
     Byg de to lån (realkredit + bank) for én låntype.
     --------------------------------------------------------------------- */
  function byggLaan(inp, laantype, fordeling) {
    var afdragsfriMd = tal(laantype.afdragsfriAar) * 12;
    var rkMaaneder = tal(laantype.loebetidAar) * 12;

    var rkBidrag = LAAN.bidragssats(fordeling.ltv, afdragsfriMd > 0, laantype.fastRente === false);

    var rkPlan = LAAN.amortiseringsplan({
      hovedstol: fordeling.realkreditHovedstol,
      renteForMaaned: LAAN.renteFunktion(laantype, tal(inp.rentestressPct)),
      antalMaaneder: rkMaaneder,
      afdragsfriMaaneder: afdragsfriMd,
      bidragssats: rkBidrag
    });

    var bankMaaneder = tal(inp.bankLoebetidAar || SATSER.laan.bank.loebetidAar) * 12;
    var bankRente = inp.bankRente !== undefined ? tal(inp.bankRente) : SATSER.laan.bank.rente;

    var bankPlan = fordeling.bankHovedstol > 0
      ? LAAN.amortiseringsplan({
          hovedstol: fordeling.bankHovedstol,
          renteForMaaned: function () { return bankRente; },
          antalMaaneder: bankMaaneder,
          afdragsfriMaaneder: 0,
          bidragssats: 0
        })
      : [];

    return {
      bidragssats: rkBidrag,
      afdragsfriMaaneder: afdragsfriMd,
      realkreditPlan: rkPlan,
      bankPlan: bankPlan
    };
  }

  /* Summér de to låneplaner for ét år og giv månedsgennemsnittet. */
  function laanAar(laan, aar) {
    var rk = LAAN.aarSum(laan.realkreditPlan, aar);
    var bank = laan.bankPlan.length ? LAAN.aarSum(laan.bankPlan, aar)
                                    : { rente: 0, bidrag: 0, afdrag: 0, ydelse: 0, maaneder: 0, restgaeldUltimo: 0 };
    var md = Math.max(rk.maaneder, bank.maaneder, 1);

    return {
      aar: aar,
      renteAarlig: rk.rente + bank.rente,
      bidragAarlig: rk.bidrag,
      afdragAarlig: rk.afdrag + bank.afdrag,
      ydelseAarlig: rk.ydelse + bank.ydelse,
      ydelseMaanedlig: (rk.ydelse + bank.ydelse) / md,
      renteMaanedlig: (rk.rente + bank.rente) / md,
      bidragMaanedlig: rk.bidrag / md,
      afdragMaanedlig: (rk.afdrag + bank.afdrag) / md,
      restgaeld: rk.restgaeldUltimo + bank.restgaeldUltimo,
      /* Renter OG bidrag er fradragsberettigede. */
      fradragsberettigetAarlig: rk.rente + rk.bidrag + bank.rente,

      /* De to lån hver for sig. Realkreditlånet og banklånet har forskellig
         rente, forskellig løbetid, og kun realkreditlånet betaler bidrag og
         kan være afdragsfrit — så de skal kunne vises adskilt.              */
      realkredit: {
        renteMaanedlig: rk.rente / md,
        bidragMaanedlig: rk.bidrag / md,
        afdragMaanedlig: rk.afdrag / md,
        ydelseMaanedlig: rk.ydelse / md,
        restgaeld: rk.restgaeldUltimo
      },
      bank: {
        renteMaanedlig: bank.rente / md,
        afdragMaanedlig: bank.afdrag / md,
        ydelseMaanedlig: bank.ydelse / md,
        restgaeld: bank.restgaeldUltimo
      }
    };
  }

  /* ------------------------------------------------------------------------
     Ét scenarie: én låntype, med de aktuelle slider-værdier.
     --------------------------------------------------------------------- */
  function beregnScenarie(inp, laantype, faelles) {
    var f = faelles || forbered(inp);

    var fordeling = LAAN.fordelFinansiering({
      koebspris: tal(inp.koebspris),
      udbetaling: f.udbetaling,
      realkreditKurs: tal(laantype.kurs) || 100,
      bankKurs: SATSER.laan.bank.kurs
    });

    var laan = byggLaan(inp, laantype, fordeling);
    var aar1 = laanAar(laan, 1);

    var antal = inp.antalKoebere >= 2 ? 2 : 1;
    var kirke = inp.kirkeskat ? tal(inp.kirkeskatPct) : 0;

    var fradrag = SKAT.rentefradrag(
      aar1.fradragsberettigetAarlig, tal(inp.kommuneskat), kirke, antal);

    var udgifter = {
      laan: aar1.ydelseMaanedlig,
      ejendomsskatter: f.skatter.maanedlig,
      ejerudgift: f.faste.ejerudgift,
      forbrug: f.faste.forbrug,
      oevrigeFaste: f.faste.oevrige,
      andenGaeld: f.faste.andenGaeld
    };
    udgifter.total = udgifter.laan + udgifter.ejendomsskatter + udgifter.ejerudgift
                   + udgifter.forbrug + udgifter.oevrigeFaste + udgifter.andenGaeld;

    /* Netto boligudgift: kun det boligen koster, efter rentefradrag. */
    var bruttoBoligudgift = udgifter.laan + udgifter.ejendomsskatter
                          + udgifter.ejerudgift + udgifter.forbrug;
    var nettoBoligudgift = bruttoBoligudgift - fradrag.vaerdiMaanedlig;

    var raadighed = f.indkomst.samletMaanedlig + fradrag.vaerdiMaanedlig - udgifter.total;

    /* Ydelsesspringet når afdragsfriheden udløber. */
    var spring = null;
    if (laan.afdragsfriMaaneder > 0) {
      var foer = laan.realkreditPlan[laan.afdragsfriMaaneder - 1];
      var efter = laan.realkreditPlan[laan.afdragsfriMaaneder];
      if (foer && efter) {
        /* Banklånets ydelse skal med i BEGGE tal, ellers ser springet
           større ud end det er.                                            */
        var bp = laan.bankPlan;
        var bankFoer = bp.length >= laan.afdragsfriMaaneder
          ? bp[laan.afdragsfriMaaneder - 1].ydelse : 0;
        var bankEfter = bp.length > laan.afdragsfriMaaneder
          ? bp[laan.afdragsfriMaaneder].ydelse : 0;

        spring = {
          maaned: laan.afdragsfriMaaneder + 1,
          aar: Math.floor(laan.afdragsfriMaaneder / 12) + 1,
          ydelseFoer: foer.ydelse + bankFoer,
          ydelseEfter: efter.ydelse + bankEfter,
          stigning: (efter.ydelse + bankEfter) - (foer.ydelse + bankFoer)
        };
      }
    }

    var samlet = LAAN.samletBetaling(laan.realkreditPlan);
    var samletBank = laan.bankPlan.length ? LAAN.samletBetaling(laan.bankPlan)
                                          : { rente: 0, bidrag: 0, afdrag: 0, ydelse: 0 };

    var norm = raadighedsnorm(antal, inp.antalBoern);

    return {
      laantype: laantype,
      fordeling: fordeling,
      bidragssats: laan.bidragssats,
      aar1: aar1,
      rentefradrag: fradrag,
      udgifter: udgifter,
      bruttoBoligudgift: bruttoBoligudgift,
      nettoBoligudgift: nettoBoligudgift,
      raadighed: raadighed,
      raadighedsnorm: norm,
      status: raadighedsstatus(raadighed, norm),
      ydelsesspring: spring,
      samletOverLoebetid: {
        rente: samlet.rente + samletBank.rente,
        bidrag: samlet.bidrag,
        afdrag: samlet.afdrag + samletBank.afdrag,
        ydelse: samlet.ydelse + samletBank.ydelse,
        prisForAtLaane: samlet.rente + samlet.bidrag + samletBank.rente
      },
      /* Bruges af tidslinjegrafen. */
      planer: laan,
      tidslinje: byggTidslinje(inp, laan, f, antal, kirke)
    };
  }

  /* ------------------------------------------------------------------------
     Tidslinje år for år: ydelse, rentefradrag og rådighedsbeløb.
     Indkomst og øvrige udgifter holdes i faste kroner — der regnes ikke med
     inflation eller lønudvikling. Se ANTAGELSER.md.
     --------------------------------------------------------------------- */
  function byggTidslinje(inp, laan, f, antalKoebere, kirkePct) {
    var aarIAlt = Math.ceil(laan.realkreditPlan.length / 12);
    var raekker = [];

    /* Anden gæld holdes uden for de faste udgifter, fordi den er den ene post
       der ikke løber hele vejen. Den lægges til år for år i stedet.          */
    var fasteUdenGaeld = f.faste.total - f.faste.gaeld.ydelseSum;

    for (var aar = 1; aar <= aarIAlt; aar++) {
      var a = laanAar(laan, aar);
      var fr = SKAT.rentefradrag(a.fradragsberettigetAarlig,
        tal(inp.kommuneskat), kirkePct, antalKoebere);

      var gaeldMd = f.faste.gaeld.ydelseIAar(aar);
      var udgifterMd = a.ydelseMaanedlig + f.skatter.maanedlig + fasteUdenGaeld + gaeldMd;
      var raadighed = f.indkomst.samletMaanedlig + fr.vaerdiMaanedlig - udgifterMd;

      raekker.push({
        aar: aar,
        ydelseMaanedlig: a.ydelseMaanedlig,
        renteMaanedlig: a.renteMaanedlig,
        bidragMaanedlig: a.bidragMaanedlig,
        afdragMaanedlig: a.afdragMaanedlig,
        rentefradragMaanedlig: fr.vaerdiMaanedlig,
        gaeldYdelseMaanedlig: gaeldMd,
        /* Boligudgiften rummer ikke anden gæld, så den er upåvirket. */
        boligudgiftMaanedlig: a.ydelseMaanedlig + f.skatter.maanedlig
                            + f.faste.ejerudgift + f.faste.forbrug - fr.vaerdiMaanedlig,
        raadighedMaanedlig: raadighed,
        restgaeld: a.restgaeld
      });
    }
    return raekker;
  }

  /* ------------------------------------------------------------------------
     Det der er fælles for alle scenarier — beregnes én gang.
     --------------------------------------------------------------------- */
  function forbered(inp) {
    var pris = tal(inp.koebspris);
    var minUdbetaling = pris * SATSER.laan.minUdbetalingPct;

    var udbetaling = inp.udbetaling !== undefined ? tal(inp.udbetaling) : minUdbetaling;
    udbetaling = Math.min(Math.max(udbetaling, minUdbetaling), pris);

    /* Ejendomsskatterne skal beregnes FØR de faste udgifter, fordi
       ejerudgiften får dem trukket fra. */
    var skatter = BOLIG.ejendomsskatter({
      ejendomsvurdering: tal(inp.ejendomsvurdering),
      grundvaerdi: tal(inp.grundvaerdi),
      grundskyldspromille: tal(inp.grundskyldspromille)
    });

    return {
      udbetaling: udbetaling,
      minUdbetaling: minUdbetaling,
      indkomst: nettoIndkomst(inp),
      faste: fasteUdgifter(inp, skatter),
      skatter: skatter
    };
  }

  /* ------------------------------------------------------------------------
     Alle scenarier plus det fælles grundlag. Det er denne funktion UI'et
     kalder ved hver ændring.
     --------------------------------------------------------------------- */
  function beregnAlle(inp) {
    var f = forbered(inp);
    var typer = inp.laantyper || SATSER.laantyper;

    var scenarier = [];
    for (var i = 0; i < typer.length; i++) {
      scenarier.push(beregnScenarie(inp, typer[i], f));
    }

    /* Købsomkostninger regnes af det scenarie med den største hovedstol,
       så tallet er det forsigtige (dyreste) skøn.                          */
    var stoerste = scenarier[0];
    for (var j = 1; j < scenarier.length; j++) {
      if (scenarier[j].fordeling.realkreditHovedstol > stoerste.fordeling.realkreditHovedstol) {
        stoerste = scenarier[j];
      }
    }

    var omkostninger = BOLIG.koebsomkostninger({
      koebspris: tal(inp.koebspris),
      realkreditHovedstol: stoerste.fordeling.realkreditHovedstol,
      bankHovedstol: stoerste.fordeling.bankHovedstol
    });

    var behovKontant = f.udbetaling + omkostninger.total;

    return {
      faelles: f,
      scenarier: scenarier,
      koebsomkostninger: omkostninger,
      kontant: {
        opsparing: tal(inp.opsparing),
        udbetaling: f.udbetaling,
        omkostninger: omkostninger.total,
        behov: behovKontant,
        rest: tal(inp.opsparing) - behovKontant,
        raekker: tal(inp.opsparing) >= behovKontant
      }
    };
  }

  return {
    beregnAlle: beregnAlle,
    beregnScenarie: beregnScenarie,
    forbered: forbered,
    nettoIndkomst: nettoIndkomst,
    fasteUdgifter: fasteUdgifter,
    samlGaeld: samlGaeld,
    raadighedsnorm: raadighedsnorm,
    raadighedsstatus: raadighedsstatus,
    laanAar: laanAar
  };
})();
