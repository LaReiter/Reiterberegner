/* ============================================================================
   formue.js — hvad ejerboligen bygger op af formue over en årrække.

   Rene funktioner. Ingen DOM, ingen globale sideeffekter.

   Boligudgiften fortæller kun den halve historie. En del af ydelsen er afdrag,
   altså opsparing i boligen, og oven i det kommer en eventuel værdistigning.
   Modstykket er, at der skal betales salgsomkostninger for at få pengene ud
   igen, og at udbetalingen og købsomkostningerne var penge man selv lagde.

   Regnestykket bliver:

       friværdi         = boligværdi efter n år − restgæld efter n år
       nettoformue      = friværdi − indskud − salgsomkostninger
       pr. måned        = nettoformue / (n · 12)

   hvor indskud er udbetaling plus købsomkostninger.

   ⚠️  NOMINELLE KRONER
   Resten af programmet regner i faste kroner uden inflation, se ANTAGELSER.md.
   Det gør denne fil ikke: væksten er nominel, så både boligværdien og
   restgælden er i fremtidens kroner. De to er indbyrdes konsistente, men
   beløbet kan ikke sammenlignes direkte med et rådighedsbeløb i dagens kroner.
   Derfor mærkes tallet i UI'et med hvilket årstals kroner det er.
   ========================================================================= */

var FORMUE = (function () {

  function tal(v) { return (typeof v === 'number' && isFinite(v)) ? v : 0; }

  /* ------------------------------------------------------------------------
     Boligens værdi år for år. aarligVaekst angives som ANDEL (0,03 = 3 %).
     Punkt 0 er i dag, så en bane over n år har n+1 punkter.
     --------------------------------------------------------------------- */
  function prisbane(startvaerdi, aarligVaekst, antalAar) {
    var start = Math.max(0, tal(startvaerdi));
    var v = tal(aarligVaekst);
    var n = Math.max(0, Math.round(tal(antalAar)));

    var ud = [];
    for (var aar = 0; aar <= n; aar++) {
      ud.push({ aar: aar, vaerdi: start * Math.pow(1 + v, aar) });
    }
    return ud;
  }

  /* ------------------------------------------------------------------------
     Omkostningerne ved at sælge igen. Køber betaler tinglysningen af
     ejerskiftet, så det er kun sælgers egne poster der står her.
     --------------------------------------------------------------------- */
  function salgsomkostninger(salgspris, satser) {
    var s = satser || SATSER.salgsomkostninger;
    var pris = Math.max(0, tal(salgspris));

    var salaer = Math.max(pris * tal(s.maeglerPct), tal(s.maeglerMin));

    var poster = [
      {
        navn: 'Mæglersalær',
        beloeb: salaer,
        forklaring: FMT.pct(s.maeglerPct, 1) + ' af salgsprisen, mindst ' +
                    FMT.krKort(s.maeglerMin)
      },
      {
        navn: 'Markedsføring',
        beloeb: tal(s.markedsfoering),
        forklaring: 'Fotos, annoncer og skiltning'
      },
      {
        navn: 'Energimærke',
        beloeb: tal(s.energimaerke),
        forklaring: 'Lovpligtigt ved salg'
      },
      {
        navn: 'Indfrielse af lån',
        beloeb: tal(s.indfrielsesgebyr),
        forklaring: 'Gebyr for at indfri realkredit og banklån'
      }
    ];

    var total = 0;
    for (var i = 0; i < poster.length; i++) total += poster[i].beloeb;

    return { poster: poster, total: total };
  }

  /* ------------------------------------------------------------------------
     Formueopbygningen efter n år.

     opt:
       koebspris           boligens pris i dag
       vaekst              årlig vækst som ANDEL (0,03 = 3 %)
       aar                 antal år der fremskrives
       restgaeld           restgæld efter n år, fra scenariets tidslinje
       udbetaling          kontant udbetaling ved købet
       koebsomkostninger   engangsudgifterne ved købet

     Bemærk at en større udbetaling SÆNKER nettoformuen: pengene er allerede
     dine, så de indgår i indskuddet og ikke i gevinsten. Til gengæld sænker
     de restgælden lige så meget, så friværdien er uændret. Det er ikke en
     fejl, men netop pointen i at skelne mellem friværdi og gevinst.
     --------------------------------------------------------------------- */
  function opbygning(opt) {
    var aar = Math.max(1, Math.round(tal(opt.aar)));
    var start = Math.max(0, tal(opt.koebspris));

    var bane = prisbane(start, tal(opt.vaekst), aar);
    var slutVaerdi = bane[bane.length - 1].vaerdi;

    var restgaeld = Math.max(0, tal(opt.restgaeld));
    var friVaerdi = slutVaerdi - restgaeld;

    var salg = salgsomkostninger(slutVaerdi, opt.salgssatser);
    var indskud = Math.max(0, tal(opt.udbetaling)) +
                  Math.max(0, tal(opt.koebsomkostninger));

    var nettoFormue = friVaerdi - indskud - salg.total;

    return {
      aar: aar,
      bane: bane,
      startVaerdi: start,
      slutVaerdi: slutVaerdi,
      vaerdistigning: slutVaerdi - start,
      restgaeld: restgaeld,
      friVaerdi: friVaerdi,
      indskud: indskud,
      salgsomkostninger: salg,
      nettoFormue: nettoFormue,
      prMaaned: nettoFormue / (aar * 12)
    };
  }

  return {
    prisbane: prisbane,
    salgsomkostninger: salgsomkostninger,
    opbygning: opbygning
  };
})();
