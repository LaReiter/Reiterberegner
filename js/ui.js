/* ============================================================================
   ui.js — de tre sider, resultatet og bindingen til beregningen.

   Al DOM-håndtering ligger her; beregn.js og resten af kernen ved intet om
   UI'et. Flowet er:

       felt / slider  →  laesFelt()  →  BEREGN.beregnAlle()  →  tegn()

   Programmet har tre visninger, styret af body[data-visning]:
     "koeber"   — købernes økonomi: indtægter, udgifter, gæld
     "bolig"    — boligen: pris, type, kommune, ejerudgift
     "resultat" — svaret først, detaljerne bag et klik

   Tilstanden gemmes løbende i localStorage, så intet mistes ved genindlæsning,
   og man lander direkte på resultatet næste gang.
   ========================================================================= */

(function () {
  'use strict';

  var LAGERNOEGLE = 'boligberegner.v3';

  var FORFRA_NOEGLE = 'boligberegner.forfra';   /* sessionStorage: sat af "Start forfra" */
  var GAMMEL_NOEGLE = 'boligberegner.v2';

  var SIDER = ['koeber', 'bolig', 'resultat'];

  /* Hvordan hvert felt vises når det mister fokus, og hvordan det læses.
     'dec1'/'dec2' læses med FMT.parseDecimal, så "5.5" bliver 5,5.          */
  var FELTFORMAT = {
    koebspris: 'kr', ejendomsvurdering: 'kr', grundvaerdi: 'kr', ejerudgiftRaa: 'kr',
    bruttoloen1: 'kr', bruttoloen2: 'kr', opsparing: 'kr',
    forbrug: 'kr', internetTvMobil: 'kr', forsikringer: 'kr', transport: 'kr',
    abonnementerOevrigt: 'kr', befordringsfradrag: 'kr', fagforeningAkasseMd: 'kr',
    pasning: 'kr', andetFast: 'kr',
    nettoloenOverstyring: 'kr', boerneYdelse: 'kr',
    areal: 'heltal', antalBoern: 'heltal', bankLoebetidAar: 'heltal',
    kommuneskat: 'dec2', kirkeskatPct: 'dec2', grundskyldspromille: 'dec1',
    pensionPct: 'dec1', bankRente: 'dec2', rentestressPct: 'dec1',
    prisvaekstPct: 'dec1',
    'skat.personfradrag': 'kr', 'ejendomsvaerdiskat.sats': 'dec2',
    'koebsomkostninger.boligadvokat': 'kr', 'koebsomkostninger.laanesagsgebyr': 'kr',
    'salgsomkostninger.maeglerPct': 'dec2', 'salgsomkostninger.markedsfoering': 'kr'
  };

  /* Felter der udfyldes automatisk, indtil brugeren selv retter dem. */
  var AFLEDTE = ['ejendomsvurdering', 'grundvaerdi', 'forbrug', 'pasning',
                 'kommuneskat', 'kirkeskatPct', 'grundskyldspromille', 'prisvaekstPct'];

  var STATUSTEKST = {
    god:     { tekst: 'God plads', ikon: '✓' },
    stram:   { tekst: 'Stramt',    ikon: '!' },
    kritisk: { tekst: 'Går ikke',  ikon: '✕' }
  };

  /* De tre lister brugeren selv kan udvide. En liste beskrives ét sted, og
     både felterne, overskrifterne og mobilvisningen bygges ud fra den.      */
  var LISTER = {
    indtaegter: {
      tilfoej: 'Tilføj indtægt',
      pladsholder: 'Fx boligstøtte',
      tom: 'Ingen andre indtægter.',
      kolonner: [{ navn: 'beloeb', etiket: 'Kr. pr. md.', format: 'kr' }]
    },
    ekstraUdgifter: {
      tilfoej: 'Tilføj udgift',
      pladsholder: 'Fx frisør',
      tom: 'Ingen egne poster.',
      kolonner: [{ navn: 'beloeb', etiket: 'Kr. pr. md.', format: 'kr' }]
    },
    gaeld: {
      tilfoej: 'Tilføj gæld',
      pladsholder: 'Fx billån',
      tom: 'Ingen gæld.',
      kolonner: [
        { navn: 'restgaeld', etiket: 'Restgæld', format: 'kr' },
        { navn: 'ydelse', etiket: 'Ydelse pr. md.', format: 'kr' }
      ]
    }
  };

  /* Tællerne med minus og plus: mindste og største værdi. */
  var TRINGRAENSER = { antalKoebere: [1, 2], antalBoern: [0, 4] };

  var tilstand = {
    felter: {},
    satser: {},          /* overstyringer af SATSER, efter sti */
    beroert: {},         /* felter brugeren selv har rettet */
    valgt: null,         /* id på det valgte scenarie */
    indkomstPct: 100,
    udbetaling: null,
    side: 'koeber',
    harSetResultat: false,
    visTidslinjeTabel: false
  };

  var sidsteResultat = null;

  var $ = function (v) { return document.querySelector(v); };
  var $$ = function (v) { return Array.prototype.slice.call(document.querySelectorAll(v)); };

  function tal(v) { return (typeof v === 'number' && isFinite(v)) ? v : 0; }

  /* Nærmeste forfader med et bestemt attribut. Bruges af de delegerede
     klikhåndteringer, hvor målet kan være et ikon inde i knappen.           */
  function naermeste(el, attribut) {
    while (el && el !== document.body) {
      if (el.getAttribute && el.getAttribute(attribut) !== null) return el;
      el = el.parentNode;
    }
    return null;
  }

  function esc(s) {
    return String(s === undefined || s === null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* ====================================================================== */
  /*  Satser: læs og skriv via punktsti, fx "skat.personfradrag"            */
  /* ====================================================================== */

  function hentSats(sti) {
    var dele = sti.split('.'), v = SATSER;
    for (var i = 0; i < dele.length; i++) {
      if (v === undefined || v === null) return undefined;
      v = v[dele[i]];
    }
    return v;
  }

  function saetSats(sti, vaerdi) {
    var dele = sti.split('.'), v = SATSER;
    for (var i = 0; i < dele.length - 1; i++) {
      if (v === undefined || v === null) return;
      v = v[dele[i]];
    }
    if (v) v[dele[dele.length - 1]] = vaerdi;
  }

  /* En gemt overstyring kan pege på en sats der ikke findes længere, fx fra
     en ældre version. Den springes over i stedet for at blive skrevet ind. */
  function anvendSatsoverstyringer() {
    for (var sti in tilstand.satser) {
      if (!tilstand.satser.hasOwnProperty(sti)) continue;
      if (hentSats(sti) === undefined) { delete tilstand.satser[sti]; continue; }
      saetSats(sti, tilstand.satser[sti]);
    }
  }

  /* ====================================================================== */
  /*  Felter: formatering, læsning og skrivning                             */
  /* ====================================================================== */

  function formatNavn(el) {
    if (el.getAttribute('data-format')) return el.getAttribute('data-format');
    var noegle = el.getAttribute('data-felt') || el.getAttribute('data-sats');
    return FELTFORMAT[noegle] || 'kr';
  }

  function visIFelt(el, vaerdi) {
    var f = formatNavn(el);
    if (f === 'tekst') el.value = vaerdi === undefined || vaerdi === null ? '' : String(vaerdi);
    else if (f === 'kr') el.value = FMT.krRent(vaerdi);
    else if (f === 'heltal') el.value = FMT.tal(vaerdi, 0);
    else if (f === 'dec1') el.value = FMT.tal(vaerdi, 1);
    else el.value = FMT.tal(vaerdi, 2);
  }

  /* Beløbsfelter læses med parse (punktum = tusindskilletegn), decimalfelter
     med parseDecimal (punktum kan være decimaltegn).                        */
  function laesTal(el) {
    var f = formatNavn(el);
    return (f === 'dec1' || f === 'dec2') ? FMT.parseDecimal(el.value) : FMT.parse(el.value);
  }

  /* Skriv tilstanden ud i ét element. */
  function skrivFelt(el) {
    var navn = el.getAttribute('data-felt');
    var type = el.getAttribute('data-type');
    var v = tilstand.felter[navn];

    if (el.type === 'checkbox') {
      el.checked = type === 'bool-omvendt' ? !v : !!v;
    } else if (el.tagName === 'SELECT') {
      el.value = v;
    } else {
      visIFelt(el, el.getAttribute('data-skala') === '100' ? v * 100 : v);
    }
  }

  /* Samme felt kan optræde flere steder (fx købsprisen både på boligsiden og
     på resultatsiden). Efter en ændring skrives tilstanden ud i alle kopier
     undtagen den man skriver i.                                            */
  function synkroniserFelter(undtagen) {
    $$('[data-felt]').forEach(function (el) {
      if (el !== undtagen) skrivFelt(el);
    });
    $$('[data-sats]').forEach(function (el) {
      if (el === undtagen) return;
      var v = hentSats(el.getAttribute('data-sats'));
      visIFelt(el, el.getAttribute('data-skala') === '100' ? v * 100 : v);
    });
    opdaterValgknapper();

    /* Værdierne i listerne skrives ud, men rækkerne bygges IKKE om.
       Ombygning her ville slette markøren ved hvert tastetryk.             */
    for (var navn in LISTER) {
      if (LISTER.hasOwnProperty(navn)) skrivListeVaerdier(navn, undtagen);
    }
  }

  function laesFelt(el) {
    var navn = el.getAttribute('data-felt');
    var type = el.getAttribute('data-type');
    var f = tilstand.felter;

    if (el.type === 'checkbox') {
      f[navn] = type === 'bool-omvendt' ? !el.checked : el.checked;
    } else if (el.tagName === 'SELECT') {
      f[navn] = el.value;
    } else {
      var v = laesTal(el);
      f[navn] = el.getAttribute('data-skala') === '100' ? v / 100 : v;
    }
    return navn;
  }

  function laesSats(el) {
    var sti = el.getAttribute('data-sats');
    var v = laesTal(el);
    if (el.getAttribute('data-skala') === '100') v = v / 100;
    tilstand.satser[sti] = v;
    saetSats(sti, v);
  }

  /* Valgknapperne (boligtype, antal købere, antal børn) er knapper og ikke
     inputfelter, så deres markering sættes her.                            */
  function opdaterValgknapper() {
    $$('[data-vaelg]').forEach(function (k) {
      var navn = k.getAttribute('data-vaelg');
      var valgt = String(tilstand.felter[navn]) === k.getAttribute('data-vaerdi');
      k.setAttribute('aria-pressed', String(valgt));
    });

    /* Tællerne og tegningen af husstanden følger de samme to felter. */
    $$('[data-taeller]').forEach(function (o) {
      o.textContent = String(tal(tilstand.felter[o.getAttribute('data-taeller')]));
    });
    $$('[data-trin]').forEach(function (k) {
      var navn = k.getAttribute('data-trin');
      var g = TRINGRAENSER[navn];
      var ny = tal(tilstand.felter[navn]) + Number(k.getAttribute('data-d'));
      k.disabled = !g || ny < g[0] || ny > g[1];
    });
    var billede = $('#husstand-billede');
    if (billede) {
      GRAF.husstand(billede, tilstand.felter.antalKoebere >= 2 ? 2 : 1,
        Math.max(0, Math.min(4, tal(tilstand.felter.antalBoern))));
    }
  }

  /* ====================================================================== */
  /*  Standardværdier og afledte felter                                     */
  /* ====================================================================== */

  function standardtilstand() {
    var s = SATSER.standard;
    var kom = KOMMUNER.find(s.kommune) || KOMMUNER.liste[0];

    return {
      felter: {
        koebspris: s.koebspris,
        boligtype: s.boligtype,
        areal: s.areal,
        ejendomsvurdering: s.koebspris,
        grundvaerdi: BOLIG.skoennetGrundvaerdi(s.koebspris, s.boligtype),
        ejerudgiftRaa: s.ejerudgiftRaa,
        antalKoebere: s.antalKoebere,
        bruttoloen1: s.bruttoloen1,
        bruttoloen2: s.bruttoloen2,
        kommune: kom.navn,
        kirkeskat: s.kirkeskat,
        kommuneskat: kom.kommuneskat,
        kirkeskatPct: kom.kirkeskat,
        grundskyldspromille: kom.promilleSkoen,
        prisvaekstPct: PRISUDVIKLING.vaekst(kom.navn, s.boligtype).pct,
        pensionPct: s.pensionPct,
        antalBoern: s.antalBoern,
        opsparing: s.opsparing,
        forbrug: BOLIG.skoennetForbrug(s.areal, s.boligtype),
        internetTvMobil: s.internetTvMobil,
        forsikringer: s.forsikringer,
        transport: s.transport,
        abonnementerOevrigt: s.abonnementerOevrigt,
        pasning: s.antalBoern * s.pasningPrBarn,
        fagforeningAkasseMd: s.fagforeningAkasseMd,
        andetFast: s.andetFast,
        befordringsfradrag: s.befordringsfradrag,
        nettoloenOverstyring: 0,
        boerneYdelse: SATSER.ydelser.boerneYdelsePrMaaned,
        rentestressPct: SATSER.rentestressPct,
        bankRente: SATSER.laan.bank.rente,
        bankLoebetidAar: SATSER.laan.bank.loebetidAar,

        /* Brugerens egne rækker. Skal stå her, ellers filtrerer
           anvendGemt() dem fra ved indlæsning.                             */
        indtaegter: [],
        ekstraUdgifter: [],
        gaeld: []
      },
      valgt: SATSER.laantyper[0].id,
      udbetaling: Math.round(s.koebspris * 0.10)
    };
  }

  /* Opdater de felter brugeren ikke selv har rettet.

     Hvert skøn er bundet til de felter det faktisk afhænger af. Uden den
     binding ville fx grundværdien hoppe, hver gang man skrev et ciffer i et
     helt andet felt på samme side.                                          */
  function iListe(v, liste) { return liste.indexOf(v) >= 0; }

  function opdaterAfledte(udloeser) {
    var f = tilstand.felter;
    var foerste = udloeser === undefined;

    if (!tilstand.beroert.ejendomsvurdering && (foerste || udloeser === 'koebspris')) {
      f.ejendomsvurdering = f.koebspris;
    }
    if (!tilstand.beroert.grundvaerdi &&
        (foerste || iListe(udloeser, ['koebspris', 'ejendomsvurdering', 'boligtype']))) {
      f.grundvaerdi = BOLIG.skoennetGrundvaerdi(f.ejendomsvurdering, f.boligtype);
    }
    if (!tilstand.beroert.forbrug &&
        (foerste || iListe(udloeser, ['areal', 'boligtype']))) {
      f.forbrug = BOLIG.skoennetForbrug(f.areal, f.boligtype);
    }
    if (!tilstand.beroert.pasning && (foerste || udloeser === 'antalBoern')) {
      f.pasning = Math.max(0, f.antalBoern || 0) * SATSER.standard.pasningPrBarn;
    }
    if (foerste || udloeser === 'kommune') {
      var kom = KOMMUNER.find(f.kommune);
      if (kom) {
        if (!tilstand.beroert.kommuneskat) f.kommuneskat = kom.kommuneskat;
        if (!tilstand.beroert.kirkeskatPct) f.kirkeskatPct = kom.kirkeskat;
        if (!tilstand.beroert.grundskyldspromille) f.grundskyldspromille = kom.promilleSkoen;
      }
    }
    if (!tilstand.beroert.prisvaekstPct &&
        (foerste || iListe(udloeser, ['kommune', 'boligtype']))) {
      f.prisvaekstPct = PRISUDVIKLING.vaekst(f.kommune, f.boligtype).pct;
    }

    /* Udbetalingen skal følge opsparingen, indtil brugeren tager fat i
       slideren. Med fri navigation kan opsparingen rettes, længe efter at
       resultatet er set første gang.                                        */
    if (!tilstand.beroert.udbetaling &&
        iListe(udloeser, ['opsparing', 'koebspris'])) {
      tilstand.udbetaling = foreslaaUdbetaling();
    }
  }

  /* Inputobjektet som beregn.js forventer. Listerne kopieres, så kernen
     aldrig kan komme til at skrive i UI'ets tilstand.                       */
  function byggInput() {
    var f = tilstand.felter;
    var inp = {};
    for (var n in f) if (f.hasOwnProperty(n)) inp[n] = f[n];

    inp.indtaegter = (f.indtaegter || []).slice();
    inp.ekstraUdgifter = (f.ekstraUdgifter || []).slice();
    inp.gaeld = (f.gaeld || []).slice();

    inp.udbetaling = tilstand.udbetaling;
    inp.indkomstFaktor = tilstand.indkomstPct / 100;
    inp.laantyper = SATSER.laantyper;
    return inp;
  }

  /* ====================================================================== */
  /*  LISTERNE: egne indtægter, egne udgifter og eksisterende gæld          */
  /* ====================================================================== */

  function listeEl(navn) { return $('[data-liste="' + navn + '"]'); }

  function raekker(navn) {
    if (!tilstand.felter[navn]) tilstand.felter[navn] = [];
    return tilstand.felter[navn];
  }

  function feltHtml(listeNavn, i, kol, vaerdi) {
    var v = kol.format === 'kr' ? FMT.krRent(vaerdi) : FMT.tal(vaerdi, 2);
    return '<label class="celle">' +
      '<span class="celle-etiket">' + esc(kol.etiket) +
        (kol.maerke ? '<span class="etiket-maerke">' + esc(kol.maerke) + '</span>' : '') +
      '</span>' +
      '<input type="text" inputmode="' + (kol.format === 'kr' ? 'numeric' : 'decimal') + '" ' +
        'data-liste="' + listeNavn + '" data-raekke="' + i + '" ' +
        'data-kolonne="' + kol.navn + '" data-format="' + kol.format + '" ' +
        'aria-label="' + esc(kol.etiket) + '" value="' + esc(v) + '">' +
      '</label>';
  }

  /* Løbetiden er ikke noget brugeren indtaster, men noget der udledes af
     restgæld, ydelse og rente. Den vises under rækken, så det er tydeligt
     hvornår gælden falder bort af tidslinjen.                               */
  /* "60 måneder" bliver til "5 år", "32 måneder" til "2 år og 8 måneder".
     Bruges både i listen og i specifikationen, så de to aldrig kan komme til
     at skrive den samme løbetid på hver sin måde.                           */
  function loebetidKort(maaneder) {
    var aar = Math.floor(maaneder / 12), rest = maaneder % 12;
    var tekst = aar > 0 ? aar + ' år' : '';
    if (rest > 0) tekst += (tekst ? ' og ' : '') + rest + (rest === 1 ? ' måned' : ' måneder');
    return tekst || 'under en måned';
  }

  function loebetidTekst(r) {
    var ydelse = tal(r.ydelse);
    if (ydelse <= 0) return '';
    if (tal(r.restgaeld) <= 0) return 'Restgæld ikke oplyst, så ydelsen regnes med hele vejen.';

    var md = LAAN.restloebetid(r.restgaeld, ydelse);
    if (md >= LAAN.LOEBETID_LOFT) return 'Løber ud over de 30 år, tidslinjen dækker.';

    return 'Betalt ud om ' + loebetidKort(md) + '.';
  }

  /* Bygger rækkerne om. Må KUN kaldes ved tilføj, fjern og indlæsning.
     Kaldes den mens brugeren skriver, mister feltet fokus og markøren.     */
  function tegnListe(navn) {
    var vaert = listeEl(navn);
    if (!vaert) return;

    var def = LISTER[navn];
    var liste = raekker(navn);
    var html = '';

    /* Børneydelsen følger antal børn og kan derfor ikke redigeres her.
       Den vises alligevel, så indtægtslisten er den fulde sandhed.          */
    if (navn === 'indtaegter' && tal(tilstand.felter.antalBoern) > 0) {
      var b = tal(tilstand.felter.antalBoern) * tal(tilstand.felter.boerneYdelse);
      html += '<div class="raekke laast">' +
        '<span class="celle navnfelt">Børne- og ungeydelse</span>' +
        '<span class="celle tal">' + esc(FMT.krRent(b)) + '</span>' +
        '<span class="celle-note">Følger antal børn</span>' +
        '</div>';
    }

    for (var i = 0; i < liste.length; i++) {
      var r = liste[i];
      html += '<div class="raekke" data-raekke="' + i + '">' +
        '<label class="celle navnfelt">' +
          '<span class="celle-etiket">Navn</span>' +
          '<input type="text" data-liste="' + navn + '" data-raekke="' + i + '" ' +
            'data-kolonne="navn" data-format="tekst" aria-label="Navn" ' +
            'placeholder="' + esc(def.pladsholder) + '" value="' + esc(r.navn || '') + '">' +
        '</label>';

      for (var k = 0; k < def.kolonner.length; k++) {
        html += feltHtml(navn, i, def.kolonner[k], tal(r[def.kolonner[k].navn]));
      }

      html += '<button type="button" class="fjern" data-handling="fjern-raekke" ' +
          'data-liste="' + navn + '" data-raekke="' + i + '" ' +
          'aria-label="Fjern ' + esc(r.navn || 'række ' + (i + 1)) + '">×</button>';

      if (navn === 'gaeld') {
        html += '<span class="celle-note" data-note="' + i + '">' +
          esc(loebetidTekst(r)) + '</span>';
      }
      html += '</div>';
    }

    if (liste.length === 0) {
      html += '<p class="liste-tom">' + esc(def.tom) + '</p>';
    }

    html += '<button type="button" class="knap stille" data-handling="tilfoej-raekke" ' +
      'data-liste="' + navn + '">' + esc(def.tilfoej) + '</button>';

    vaert.innerHTML = html;
  }

  /* Skriver værdierne ud i de felter der allerede står der. Det felt der
     skrives i, springes over, så markøren bliver stående.                   */
  function skrivListeVaerdier(navn, undtagen) {
    var vaert = listeEl(navn);
    if (!vaert) return;

    var liste = raekker(navn);
    var felter = vaert.querySelectorAll('input[data-kolonne]');

    for (var i = 0; i < felter.length; i++) {
      var el = felter[i];
      if (el === undtagen || el === document.activeElement) continue;
      var r = liste[Number(el.getAttribute('data-raekke'))];
      if (!r) continue;
      var kol = el.getAttribute('data-kolonne');
      if (kol === 'navn') el.value = r.navn || '';
      else visIFelt(el, tal(r[kol]));
    }
    if (navn === 'gaeld') opdaterGaeldNoter();
  }

  function opdaterGaeldNoter() {
    var vaert = listeEl('gaeld');
    if (!vaert) return;
    var liste = raekker('gaeld');
    var noter = vaert.querySelectorAll('[data-note]');
    for (var i = 0; i < noter.length; i++) {
      var r = liste[Number(noter[i].getAttribute('data-note'))];
      noter[i].textContent = r ? loebetidTekst(r) : '';
    }
  }

  function listeLaes(el) {
    var navn = el.getAttribute('data-liste');
    var i = Number(el.getAttribute('data-raekke'));
    var kol = el.getAttribute('data-kolonne');
    var liste = raekker(navn);
    if (!liste[i]) return;

    if (kol === 'navn') liste[i].navn = el.value;
    else liste[i][kol] = Math.max(0, laesTal(el));
  }

  function tilfoejRaekke(navn) {
    var liste = raekker(navn);
    if (liste.length >= MIGRER.LOFT_RAEKKER) return;

    var ny = { navn: '' };
    var kolonner = LISTER[navn].kolonner;
    for (var k = 0; k < kolonner.length; k++) ny[kolonner[k].navn] = 0;
    liste.push(ny);

    tegnListe(navn);
    gem();
    opdaterSideHjaelp();

    /* Fokus til den nye rækkes navnefelt, så man kan skrive med det samme. */
    var vaert = listeEl(navn);
    var felt = vaert && vaert.querySelector('.raekke[data-raekke="' + (liste.length - 1) + '"] input');
    if (felt) felt.focus();
  }

  function fjernRaekke(navn, i) {
    var liste = raekker(navn);
    if (i < 0 || i >= liste.length) return;
    liste.splice(i, 1);

    tegnListe(navn);
    gem();
    opdaterSideHjaelp();
    beregnOgTegn();

    var vaert = listeEl(navn);
    var tilfoej = vaert && vaert.querySelector('[data-handling="tilfoej-raekke"]');
    if (tilfoej) tilfoej.focus();
  }

  /* Bindingen sker på beholderen og ikke på felterne, så rækkerne kan tegnes
     om, uden at der skal bindes forfra.                                     */
  function bindLister() {
    for (var navn in LISTER) {
      if (!LISTER.hasOwnProperty(navn)) continue;
      var vaert = listeEl(navn);
      if (!vaert) continue;

      vaert.addEventListener('input', function (e) {
        if (!e.target.getAttribute || e.target.getAttribute('data-kolonne') === null) return;
        listeLaes(e.target);
        synkroniserFelter(e.target);
        gem();
        opdaterSideHjaelp();
        beregnOgTegn();
      });

      /* blur bobler ikke, så den skal fanges på vej ned. */
      vaert.addEventListener('blur', function (e) {
        var el = e.target;
        if (!el.getAttribute || el.getAttribute('data-kolonne') === null) return;
        var kol = el.getAttribute('data-kolonne');
        if (kol === 'navn') return;
        var liste = raekker(el.getAttribute('data-liste'));
        var r = liste[Number(el.getAttribute('data-raekke'))];
        if (r) visIFelt(el, tal(r[kol]));
      }, true);

      vaert.addEventListener('click', function (e) {
        var knap = naermeste(e.target, 'data-handling');
        if (!knap) return;
        var handling = knap.getAttribute('data-handling');
        var liste = knap.getAttribute('data-liste');
        if (handling === 'tilfoej-raekke') tilfoejRaekke(liste);
        else if (handling === 'fjern-raekke') {
          fjernRaekke(liste, Number(knap.getAttribute('data-raekke')));
        }
      });
    }
  }

  function tegnAlleLister() {
    for (var navn in LISTER) if (LISTER.hasOwnProperty(navn)) tegnListe(navn);
  }

  /* ====================================================================== */
  /*  SIDERNE                                                               */
  /* ====================================================================== */

  function opdaterTrinstrip() {
    $$('[data-handling="gaa-til"]').forEach(function (k) {
      var er = k.getAttribute('data-side') === tilstand.side;
      k.setAttribute('aria-current', er ? 'step' : 'false');
    });
  }

  /* Kun købsprisen kan blokere: uden en pris er der intet at regne på. */
  function sideErGyldig(side) {
    if (side !== 'bolig') return true;
    var ok = tilstand.felter.koebspris > 0;
    var fejl = $('[data-fejl="koebspris"]');
    if (fejl) fejl.hidden = ok;
    return ok;
  }

  function visSide(navn) {
    if (SIDER.indexOf(navn) < 0) navn = 'koeber';

    if (navn === 'resultat') {
      if (!sideErGyldig('bolig')) {
        visSide('bolig');
        var pris = $('#f-koebspris');
        if (pris) pris.focus();
        return;
      }
      visResultat();
      return;
    }

    tilstand.side = navn;
    document.body.setAttribute('data-visning', navn);
    GRAF.skjulTip();
    opdaterTrinstrip();
    opdaterSideHjaelp();
    gem();
    window.scrollTo(0, 0);
  }

  /* Udbetalingen skal starte et sted der passer til den opsparing brugeren
     har oplyst. Der lægges plads til købsomkostningerne, som løber i omegnen
     af 2,7 % af købsprisen. Så snart brugeren selv rører slideren, holdes
     fingrene væk.                                                           */
  function foreslaaUdbetaling() {
    var pris = tilstand.felter.koebspris;
    var min = Math.round(pris * SATSER.laan.minUdbetalingPct);
    var tilRest = tilstand.felter.opsparing - pris * 0.027;
    var forslag = Math.round(tilRest / 5000) * 5000;
    return Math.min(Math.max(forslag, min), Math.round(pris));
  }

  function visResultat() {
    if (!tilstand.beroert.udbetaling) tilstand.udbetaling = foreslaaUdbetaling();
    tilstand.side = 'resultat';
    tilstand.harSetResultat = true;
    document.body.setAttribute('data-visning', 'resultat');
    opdaterTrinstrip();
    gem();
    /* Graferne måler beholderens bredde, så de skal tegnes EFTER at
       resultatsiden er blevet synlig. */
    beregnOgTegn();
    window.scrollTo(0, 0);
  }

  /* ====================================================================== */
  /*  HJÆLPETEKSTER PR. SIDE                                                */
  /* ====================================================================== */

  /* Hver funktion tåler at dens felter ikke findes. Hjælpeteksterne kaldes
     ved hvert tastetryk fra alle tre sider, så et manglende id må aldrig
     kunne vælte resten.                                                     */
  function saet(vaelger, tekst) {
    var el = $(vaelger);
    if (el) el.textContent = tekst;
  }

  function opdaterKoeberHjaelp(faste, indkomst) {
    var f = tilstand.felter;

    saet('[data-vis="loen1-navn"]',
      f.antalKoebere >= 2 ? 'Køber 1, brutto pr. md.' : 'Bruttoløn pr. md.');

    var antalBoern = Math.max(0, f.antalBoern || 0);
    saet('#pasning-hint', antalBoern > 0
      ? 'Skøn for ' + antalBoern + (antalBoern === 1 ? ' barn' : ' børn') + ': ' +
        FMT.kr(antalBoern * SATSER.standard.pasningPrBarn) + ' pr. måned.'
      : '');

    saet('[data-vis="indtaegt-sum"]', FMT.kr(indkomst.samletMaanedlig));
    saet('[data-vis="oevrige-sum"]', FMT.kr(faste.oevrige));
    saet('[data-vis="gaeld-sum"]', FMT.kr(faste.gaeld.ydelseSum));

    /* Bløde advarsler. De blokerer ikke, men de skal siges. */
    var note = '';
    if (indkomst.bruttoMaanedlig <= 0) note = 'Husstanden har ingen indkomst.';
    else {
      for (var i = 0; i < faste.gaeld.poster.length; i++) {
        if (faste.gaeld.poster[i].loebetidKendt &&
            faste.gaeld.poster[i].maaneder >= LAAN.LOEBETID_LOFT) {
          note = 'En gældspost løber længere end de 30 år, beregningen dækker.';
          break;
        }
      }
    }
    saet('[data-vis="koeber-note"]', note);

    var to = f.antalKoebere >= 2;
    $$('[data-vis-hvis="toKoebere"]').forEach(function (el) {
      el.style.display = to ? '' : 'none';
    });
    $$('[data-vis-hvis="harBoern"]').forEach(function (el) {
      el.style.display = antalBoern > 0 ? '' : 'none';
    });
  }

  function opdaterBoligHjaelp(faste) {
    var f = tilstand.felter;

    var t = SATSER.boligtyper[f.boligtype] || SATSER.boligtyper.villa;
    saet('#forbrug-hint', 'Skøn for ' + FMT.tal(f.areal, 0) + ' m² ' +
      t.navn.toLowerCase() + ': ' + FMT.kr(BOLIG.skoennetForbrug(f.areal, f.boligtype)) +
      ' pr. måned.');

    saet('#kommune-hint', 'Kommuneskat ' + FMT.pctTal(f.kommuneskat) +
      ' · kirkeskat ' + FMT.pctTal(f.kirkeskatPct) +
      ' · grundskyld ' + FMT.promille(f.grundskyldspromille));
  }

  /* Regnestykket for ejerudgiften: hvad brugeren har skrevet, hvad programmet
     trækker fra, og hvad der bliver tilbage. Det står under "Se alle tal" på
     resultatsiden, for uden det ville fradraget ske i det skjulte.           */
  function tegnEjerudgiftRegnestykke(faste) {
    var vaert = $('#ejerudgift-regnestykke');
    if (!vaert) return;
    var d = faste.ejerudgiftDetalje;

    var html = '<span class="rl"><span>Samlet ejerudgift</span><b>' +
      FMT.kr(d.raa) + '</b></span>' +
      '<span class="rl"><span>− ejendomsværdiskat</span><b>−' +
      FMT.kr(d.fratrukketEVS) + '</b></span>' +
      '<span class="rl"><span>− grundskyld</span><b>−' +
      FMT.kr(d.fratrukketGrundskyld) + '</b></span>' +
      '<span class="rl sum"><span>= forsikring, ejerforening m.v.</span><b>' +
      FMT.kr(d.netto) + '</b></span>';

    if (d.netto <= 0 && d.raa > 0) {
      html += '<span class="rl note">De to skatter fylder hele beløbet. ' +
        'Kontrollér ejendomsvurderingen og grundværdien.</span>';
    }
    vaert.innerHTML = html;
  }

  /* Ét kald der holder begge indtastningssider ved lige. */
  function opdaterSideHjaelp() {
    var inp = byggInput();
    var skatter = BOLIG.ejendomsskatter({
      ejendomsvurdering: inp.ejendomsvurdering,
      grundvaerdi: inp.grundvaerdi,
      grundskyldspromille: inp.grundskyldspromille
    });
    var faste = BEREGN.fasteUdgifter(inp, skatter);

    opdaterKoeberHjaelp(faste, BEREGN.nettoIndkomst(inp));
    opdaterBoligHjaelp(faste);
  }

  /* ====================================================================== */
  /*  RESULTATSIDEN                                                         */
  /* ====================================================================== */

  function scenarieEfterId(resultat, id) {
    for (var i = 0; i < resultat.scenarier.length; i++) {
      if (resultat.scenarier[i].laantype.id === id) return resultat.scenarier[i];
    }
    return resultat.scenarier[0];
  }

  /* Status bæres af tegnet og ordet. Farven er kun den tredje bærer. */
  function statusIkon(status) {
    return '<span class="statusikon" data-status="' + status + '" aria-hidden="true">' +
      STATUSTEKST[status].ikon + '</span>';
  }

  /* --- 1. Svaret --------------------------------------------------------- */
  function tegnSvar(sc) {
    var hero = $('[data-vis="hero"]');
    hero.textContent = FMT.kr(sc.raadighed);
    hero.className = 'hero' + (sc.raadighed < 0 ? ' er-negativ' : '');

    $('[data-vis="hero-status"]').innerHTML = statusIkon(sc.status) +
      '<span>' + STATUSTEKST[sc.status].tekst + '</span>';
  }

  /* Månedens penge som mønter. Stakkene summer til det, husstanden har til
     rådighed efter skat, inklusive værdien af rentefradraget.               */
  function tegnMoenter(sc) {
    var u = sc.udgifter;
    /* Svaret står først, lige under tallet. Derefter det, pengene går til. */
    var grupper = [
      sc.raadighed >= 0
        ? { navn: 'Rådighedsbeløb', beloeb: sc.raadighed, farve: 1 }
        : { navn: 'Mangler', beloeb: sc.raadighed, farve: 6, mangler: true },
      { navn: 'Lån', beloeb: u.laan, farve: 2 },
      { navn: 'Ejendomsskatter', beloeb: u.ejendomsskatter, farve: 4 },
      { navn: 'Ejerudgift og forbrug', beloeb: u.ejerudgift + u.forbrug, farve: 3 },
      { navn: 'Øvrige faste udgifter', beloeb: u.oevrigeFaste + u.andenGaeld, farve: 5 }
    ];
    GRAF.moenter($('#moenter'), grupper);
  }

  /* --- 2. De tre valg ---------------------------------------------------- */

  /* Sporet er farvet op til knappen. Andelen gives videre som en CSS-variabel. */
  function saetSpor(s) {
    var min = Number(s.min), max = Number(s.max), v = Number(s.value);
    s.style.setProperty('--p', (max > min ? (v - min) / (max - min) * 100 : 0) + '%');
  }

  function opdaterUdbetalingSlider() {
    var pris = tilstand.felter.koebspris;
    var min = Math.round(pris * SATSER.laan.minUdbetalingPct);
    var s = $('#udbetaling-slider');

    s.min = min;
    s.max = Math.max(min, Math.round(pris));
    s.step = 5000;

    if (tilstand.udbetaling === null || tilstand.udbetaling < min) tilstand.udbetaling = min;
    if (tilstand.udbetaling > pris) tilstand.udbetaling = Math.round(pris);

    s.value = tilstand.udbetaling;
    saetSpor(s);

    var pct = pris > 0 ? tilstand.udbetaling / pris * 100 : 0;
    s.setAttribute('aria-valuetext',
      FMT.kr(tilstand.udbetaling) + ', ' + FMT.pctTal(pct) + ' af købsprisen');
    saet('[data-vis="udbetaling"]', FMT.kr(tilstand.udbetaling) + ' · ' + FMT.pctTal(pct));
  }

  function opdaterIndkomstVisning(resultat) {
    var ind = resultat.faelles.indkomst;
    var pct = tilstand.indkomstPct;
    var s = $('#indkomst-slider');

    s.value = pct;
    saetSpor(s);
    s.setAttribute('aria-valuetext',
      FMT.kr(ind.bruttoMaanedlig) + ' før skat pr. måned, ' + pct +
      ' % af udgangspunktet. Efter skat ' + FMT.kr(ind.samletMaanedlig));

    saet('[data-vis="indkomst"]', FMT.kr(ind.bruttoMaanedlig) +
      (pct !== 100 ? ' · ' + (pct > 100 ? '+' : '−') + Math.abs(pct - 100) + ' %' : ''));
    /* Nettoindkomsten er det tal folk kender fra lønsedlen. */
    saet('[data-vis="indkomst-note"]', 'Efter skat ' + FMT.kr(ind.samletMaanedlig));

    var nulstil = $('[data-handling="nulstil-indkomst"]');
    if (nulstil) nulstil.hidden = pct === 100;
  }

  /* De fire låntyper side om side, med hver sit rådighedsbeløb. */
  function tegnKort(resultat) {
    var html = '';
    for (var i = 0; i < resultat.scenarier.length; i++) {
      var sc = resultat.scenarier[i];
      var lt = sc.laantype;
      var valgt = lt.id === tilstand.valgt;

      html +=
        '<button type="button" class="laan" role="radio" data-id="' + lt.id +
            '" aria-checked="' + valgt + '" tabindex="' + (valgt ? '0' : '-1') + '">' +
          '<span class="laan-prik" aria-hidden="true"></span>' +
          '<span class="laan-navn">' + esc(lt.kort) + '</span>' +
          '<span class="laan-tal' + (sc.raadighed < 0 ? ' negativt' : '') + '">' +
            FMT.kr(sc.raadighed) + '</span>' +
          statusIkon(sc.status) +
          '<span class="visuelt-skjult">' + STATUSTEKST[sc.status].tekst + '</span>' +
        '</button>';
    }
    $('#kort-grid').innerHTML = html;
  }

  function vaelgLaan(id, medFokus) {
    tilstand.valgt = id;
    gem();
    tegn(sidsteResultat);
    if (medFokus) {
      var k = $('#kort-grid [aria-checked="true"]');
      if (k) k.focus();
    }
  }

  /* Bindes én gang på beholderen, fordi rækkerne tegnes om ved hver ændring. */
  function bindLaanvalg() {
    var vaert = $('#kort-grid');

    vaert.addEventListener('click', function (e) {
      var k = naermeste(e.target, 'data-id');
      if (k) vaelgLaan(k.getAttribute('data-id'), true);
    });

    vaert.addEventListener('keydown', function (e) {
      var d = (e.key === 'ArrowDown' || e.key === 'ArrowRight') ? 1
            : (e.key === 'ArrowUp' || e.key === 'ArrowLeft') ? -1 : 0;
      if (!d || !sidsteResultat) return;
      e.preventDefault();
      var sc = sidsteResultat.scenarier, nu = 0;
      for (var i = 0; i < sc.length; i++) if (sc[i].laantype.id === tilstand.valgt) nu = i;
      vaelgLaan(sc[(nu + d + sc.length) % sc.length].laantype.id, true);
    });
  }

  /* --- 3. Købet ---------------------------------------------------------- */
  /* Huset viser de tre dele der tilsammen betaler boligen. Beløbene er
     PROVENUET (ikke hovedstolen), så de summer præcist til købsprisen.      */
  function tegnFinansiering(sc) {
    var fd = sc.fordeling;
    var pris = fd.koebspris;

    var segmenter = [
      { navn: 'Udbetaling', beloeb: fd.udbetaling, farve: '--rs-cat-1' },
      { navn: 'Realkreditlån', beloeb: fd.realkreditBehov, farve: '--rs-cat-2' },
      { navn: 'Banklån', beloeb: fd.bankBehov, farve: '--rs-shade-2' }
    ];

    GRAF.hus($('#finansiering-graf'), {
      segmenter: segmenter,
      beskrivelse: 'Købsprisen på ' + FMT.kr(pris) +
        ' fordelt på udbetaling, realkreditlån og banklån'
    });

    var poster = [];
    for (var i = 0; i < segmenter.length; i++) {
      if (segmenter[i].beloeb <= 0) continue;
      poster.push({
        navn: segmenter[i].navn,
        farve: segmenter[i].farve,
        tekst: FMT.kr(segmenter[i].beloeb) + ' · ' +
          FMT.pctTal(pris > 0 ? segmenter[i].beloeb / pris * 100 : 0)
      });
    }
    GRAF.vaerdier($('#finansiering-forklaring'), poster);

    tegnLaan(sc);
  }

  /* De to lån har forskellig rente og løbetid, og kun realkreditlånet betaler
     bidrag og kan være afdragsfrit. Derfor står de hver for sig.             */
  function tegnLaan(sc) {
    var fd = sc.fordeling;
    var lt = sc.laantype;
    var a1 = sc.aar1;

    function post(navn, ydelse, vilkaar) {
      return '<div class="laanpost"><div class="laanpost-top"><span>' + navn + '</span>' +
        '<b>' + FMT.kr(ydelse) + ' pr. md.</b></div>' +
        '<p class="lille">' + vilkaar + '</p></div>';
    }

    var html = '';
    if (fd.realkreditHovedstol > 0) {
      html += post('Realkreditlån', a1.realkredit.ydelseMaanedlig,
        'Hovedstol ' + FMT.kr(fd.realkreditHovedstol) + ' · ' + FMT.pct(lt.rente, 2) +
        (lt.fastRente ? ' fast' : ' variabel') +
        (lt.kurs !== 100 ? ' · kurs ' + FMT.tal(lt.kurs, 1) : '') +
        ' · ' + lt.loebetidAar + ' år · bidrag ' + FMT.pct(sc.bidragssats, 2) +
        (lt.afdragsfriAar > 0 ? ' · afdragsfri i ' + lt.afdragsfriAar + ' år' : ''));
    }
    if (fd.bankBehov > 0) {
      html += post('Banklån', a1.bank.ydelseMaanedlig,
        'Hovedstol ' + FMT.kr(fd.bankHovedstol) + ' · ' +
        FMT.pct(tilstand.felter.bankRente, 2) + ' · ' +
        FMT.tal(tilstand.felter.bankLoebetidAar, 0) + ' år');
    }
    $('#laan-tabel').innerHTML = html;
  }

  /* Kontant ved købet: rækker opsparingen til udbetaling plus omkostninger? */
  function tegnOmkostninger(resultat) {
    var o = resultat.koebsomkostninger;
    var k = resultat.kontant;

    var html = '<caption class="visuelt-skjult">Engangsudgifter ved købet</caption><tbody>';
    for (var i = 0; i < o.poster.length; i++) {
      html += raekke(o.poster[i].navn, o.poster[i].beloeb, '', o.poster[i].forklaring);
    }
    html += raekke('Omkostninger i alt', o.total, 'sum');
    html += raekke('Udbetaling', k.udbetaling);
    html += raekke('Kontant ved købet', k.behov, 'sum');
    $('#omkostninger-tabel').innerHTML = html + '</tbody>';

    $('#kontant-svar').innerHTML =
      '<span>Kontant ved købet</span><b>' + FMT.kr(k.behov) + '</b>' +
      (k.raekker
        ? statusIkon('god') + '<span>Til overs af opsparingen</span><b>' + FMT.kr(k.rest) + '</b>'
        : statusIkon('kritisk') + '<span>Mangler i opsparingen</span><b class="negativt">' +
          FMT.kr(Math.abs(k.rest)) + '</b>');
  }

  /* --- 4. Tidslinjen ---------------------------------------------------- */
  function tegnTidslinje(sc) {
    var punkter = [];
    for (var i = 0; i < sc.tidslinje.length; i++) {
      var t = sc.tidslinje[i];
      punkter.push({ x: t.aar, serier: [t.raadighedMaanedlig, t.boligudgiftMaanedlig] });
    }

    /* Mærkerne forklarer knækkene i kurven. Uden dem ser springet i år 16
       ud som en fejl, hvor det er banklånet der er betalt ud. De står på
       halve år, altså præcis dér hvor knækket sker.                         */
    var maerker = [];
    if (sc.ydelsesspring) {
      maerker.push({ x: sc.ydelsesspring.aar - 0.5, tekst: 'afdragsfrihed slut' });
    }
    if (sc.fordeling.bankBehov > 0) {
      maerker.push({ x: tilstand.felter.bankLoebetidAar + 0.5, tekst: 'banklån betalt ud' });
    }

    /* Anden gæld falder også bort undervejs. Med flere gældsposter sættes ét
       mærke ved den sidste, ellers skriver mærkaterne oven i hinanden.       */
    var gaeld = sidsteResultat ? sidsteResultat.faelles.faste.gaeld.poster : [];
    var slut = [];
    for (var g = 0; g < gaeld.length; g++) {
      if (gaeld[g].loebetidKendt && gaeld[g].maaneder < LAAN.LOEBETID_LOFT) {
        slut.push(gaeld[g].maaneder / 12);
      }
    }
    if (slut.length === 1) {
      maerker.push({ x: slut[0] + 0.5, tekst: 'gæld betalt ud' });
    } else if (slut.length > 1) {
      maerker.push({ x: Math.max.apply(null, slut) + 0.5, tekst: 'al anden gæld betalt ud' });
    }

    GRAF.tidslinje($('#tidslinje-graf'), {
      punkter: punkter,
      serier: [
        { navn: 'Rådighedsbeløb', farve: '--rs-cat-1' },
        { navn: 'Boligudgift', farve: '--rs-ink' }
      ],
      maerker: maerker,
      beskrivelse: 'Rådighedsbeløb og boligudgift pr. måned gennem lånets løbetid'
    });

    var tabel = $('#tidslinje-tabel');
    tabel.hidden = !tilstand.visTidslinjeTabel;
    if (!tilstand.visTidslinjeTabel) return;

    var harGaeld = sidsteResultat && sidsteResultat.faelles.faste.gaeld.ydelseSum > 0;

    var h = '<div class="tabel-rul"><table class="spec">' +
      '<caption class="visuelt-skjult">Ydelse og rådighedsbeløb år for år, kr. pr. måned</caption>' +
      '<thead><tr><th scope="col">År</th><th>Ydelse</th><th>Rentefradrag</th>' +
      '<th>Boligudgift</th>' + (harGaeld ? '<th>Anden gæld</th>' : '') +
      '<th>Rådighedsbeløb</th><th>Restgæld</th></tr></thead><tbody>';
    for (var j = 0; j < sc.tidslinje.length; j++) {
      var r = sc.tidslinje[j];
      h += '<tr><th scope="row">' + r.aar + '</th>' +
        '<td>' + FMT.krRent(r.ydelseMaanedlig) + '</td>' +
        '<td>−' + FMT.krRent(r.rentefradragMaanedlig) + '</td>' +
        '<td>' + FMT.krRent(r.boligudgiftMaanedlig) + '</td>' +
        (harGaeld ? '<td>' + FMT.krRent(r.gaeldYdelseMaanedlig) + '</td>' : '') +
        '<td' + (r.raadighedMaanedlig < 0 ? ' class="negativt"' : '') + '>' +
          FMT.krRent(r.raadighedMaanedlig) + '</td>' +
        '<td>' + FMT.krRent(r.restgaeld) + '</td></tr>';
    }
    tabel.innerHTML = h + '</tbody></table></div>';
  }

  /* --- 5. Boligens værdi og formueopbygningen --------------------------- */
  /* En del af ydelsen er afdrag, altså opsparing i boligen, og oven i det
     kommer prisudviklingen. Afstanden mellem værdi og restgæld er friværdien. */
  function tegnFormue(resultat, sc) {
    var vaert = $('#formue-graf');
    if (!vaert) return;

    var f = tilstand.felter;
    var aar = SATSER.fremskrivningAar;
    var kilde = PRISUDVIKLING.vaekst(f.kommune, f.boligtype);

    var fo = FORMUE.opbygning({
      koebspris: f.koebspris,
      vaekst: tal(f.prisvaekstPct) / 100,
      aar: aar,
      restgaeld: sc.tidslinje[aar - 1] ? sc.tidslinje[aar - 1].restgaeld : 0,
      udbetaling: resultat.faelles.udbetaling,
      koebsomkostninger: resultat.koebsomkostninger.total
    });

    var startGaeld = sc.fordeling.realkreditHovedstol + sc.fordeling.bankHovedstol;
    var punkter = [];
    for (var i = 0; i <= aar; i++) {
      punkter.push({
        x: i,
        serier: [
          fo.bane[i].vaerdi,
          i === 0 ? startGaeld : (sc.tidslinje[i - 1] ? sc.tidslinje[i - 1].restgaeld : 0)
        ]
      });
    }

    GRAF.tidslinje(vaert, {
      punkter: punkter,
      serier: [
        { navn: 'Boligens værdi', farve: '--rs-ink' },
        { navn: 'Restgæld', farve: '--rs-cat-2' }
      ],
      baand: { oevre: 0, nedre: 1, navn: 'Friværdi' },
      xTrin: [0, 5, 10],
      xEtiket: function (v) { return v === 0 ? 'i dag' : 'om ' + v + ' år'; },
      titel: function (v) { return v === 0 ? 'I dag' : 'Om ' + v + ' år'; },
      formatSlut: FMT.krKort,
      beskrivelse: 'Boligens værdi og restgælden over ' + aar + ' år'
    });

    GRAF.vaerdier($('#formue-svar'), [
      { navn: 'Friværdi', beloeb: fo.friVaerdi, farve: '--rs-cat-1' },
      { navn: 'Formueopbygning pr. måned', beloeb: fo.prMaaned },
      { navn: 'Prisvækst', tekst: FMT.pctTal(tal(f.prisvaekstPct)) + ' om året' }
    ]);

    var html = '<caption class="visuelt-skjult">Formuen efter ' + aar +
      ' år</caption><tbody>';
    /* Fortegnet står i rækkens navn, så beløbene skrives positive. */
    html += raekke('Boligens værdi om ' + aar + ' år', fo.slutVaerdi, '',
      'købspris ' + FMT.krKort(fo.startVaerdi) + ' fremskrevet med ' +
      FMT.pctTal(tal(f.prisvaekstPct)) + ' om året');
    html += raekke('− restgæld', fo.restgaeld, '',
      'efter ' + aar + ' år med ' + sc.laantype.kort.toLowerCase());
    html += raekke('= friværdi', fo.friVaerdi, 'sum');
    html += raekke('− udbetaling og købsomkostninger', fo.indskud, '',
      'dine egne penge, lagt i boligen ved købet');
    html += raekke('− salgsomkostninger', fo.salgsomkostninger.total, '',
      'mæglersalær, markedsføring, energimærke og indfrielse');
    html += raekke('= formue i alt', fo.nettoFormue, 'sum');
    html += raekke('Formueopbygning pr. måned', fo.prMaaned, '', 'formuen delt med ' +
      (aar * 12) + ' måneder');
    $('#formue-tabel').innerHTML = html + '</tbody>';

    var serieNavn = kilde.serie === 'ejerlejligheder' ? 'ejerlejligheder' : 'enfamiliehuse';
    var forbehold = 'Prisvæksten er den gennemsnitlige årlige stigning for ' +
      serieNavn + ' i ' + kilde.landsdelNavn + ' over ' + PRISUDVIKLING.KILDE.aar +
      ' år, beregnet ud fra tal fra Danmarks Statistik. Beløbene er i fremtidens ' +
      'kroner. Du kan rette væksten under Flere valg.';
    if (kilde.tyndtDatagrundlag) {
      forbehold += ' Der er få handler i denne landsdel, så tallet svinger meget.';
    }
    saet('#formue-forbehold', forbehold);

    saet('#prisvaekst-hint', 'Skøn for ' + serieNavn + ' i ' + kilde.landsdelNavn +
      ': ' + FMT.pctTal(kilde.pct) + ' om året.');
  }

  /* --- 6. Alle tal ------------------------------------------------------- */
  function raekke(navn, beloeb, klasser, forklaring) {
    return '<tr' + (klasser ? ' class="' + klasser + '"' : '') + '>' +
      '<th scope="row">' + navn + '</th>' +
      '<td>' + (beloeb === null ? '' : FMT.kr(beloeb)) + '</td>' +
      '<td class="forklaring">' + (forklaring || '') + '</td></tr>';
  }

  function tegnSpecTabel(resultat, sc) {
    var f = resultat.faelles;
    var ind = f.indkomst;
    var u = sc.udgifter;

    var html = '<caption class="visuelt-skjult">Månedlige beløb for ' +
      esc(sc.laantype.navn) + '</caption><tbody>';

    html += raekke('Nettoløn, husstanden', ind.nettoLoenMaanedlig, '',
      ind.overstyret ? 'overstyret under Flere valg' : 'efter AM-bidrag, skat og pension');
    if (ind.boerneYdelseMaanedlig > 0) {
      html += raekke('Børne- og ungeydelse', ind.boerneYdelseMaanedlig);
    }
    for (var q = 0; q < ind.indtaegtPoster.length; q++) {
      html += raekke(esc(ind.indtaegtPoster[q].navn), ind.indtaegtPoster[q].beloeb, '', 'efter skat');
    }
    html += raekke('Værdi af rentefradrag', sc.rentefradrag.vaerdiMaanedlig, '',
      FMT.pct(sc.rentefradrag.satsUnderGraense, 1) + ' af de første ' +
      FMT.kr(sc.rentefradrag.graense) + ' om året, ' +
      FMT.pct(sc.rentefradrag.satsOverGraense, 1) + ' derover');
    html += raekke('Til rådighed i alt',
      ind.samletMaanedlig + sc.rentefradrag.vaerdiMaanedlig, 'sum');

    html += raekke('Låneydelse', u.laan, '',
      'hovedstol ' + FMT.krKort(sc.fordeling.realkreditHovedstol) +
      (sc.fordeling.realkreditKurstab > 1
        ? ', heraf kurstab ' + FMT.krKort(sc.fordeling.realkreditKurstab) : '') +
      (sc.fordeling.bankHovedstol > 0
        ? ', plus banklån ' + FMT.krKort(sc.fordeling.bankHovedstol) : ''));
    html += raekke('heraf renter', sc.aar1.renteMaanedlig, 'indrykket');
    html += raekke('heraf bidrag', sc.aar1.bidragMaanedlig, 'indrykket',
      'bidragssats ' + FMT.pct(sc.bidragssats, 2) +
      ' ved belåning ' + FMT.pctTal(sc.fordeling.ltv * 100));
    html += raekke('heraf afdrag', sc.aar1.afdragMaanedlig, 'indrykket',
      sc.aar1.afdragMaanedlig === 0 ? 'afdragsfrit' : 'opsparing i boligen');

    html += raekke('Ejendomsværdiskat', f.skatter.ejendomsvaerdiskat.maanedlig, '',
      FMT.pct(SATSER.ejendomsvaerdiskat.sats, 2) + ' af ' +
      FMT.krKort(f.skatter.ejendomsvaerdiskat.grundlag) + ' (80 % af vurderingen)');
    html += raekke('Grundskyld', f.skatter.grundskyld.maanedlig, '',
      FMT.promille(f.skatter.grundskyld.promille) + ' af ' +
      FMT.krKort(f.skatter.grundskyld.grundlag) + ' (80 % af grundværdien)');

    html += raekke('Ejerudgift uden skatter', u.ejerudgift, '',
      'forsikring, ejerforening og renovation');
    html += raekke('Varme, vand og el', u.forbrug);

    /* Hver øvrig post for sig, kun dem der faktisk koster noget. */
    for (var p = 0; p < f.faste.poster.length; p++) {
      var post = f.faste.poster[p];
      if (post.beloeb > 0) html += raekke(esc(post.navn), post.beloeb);
    }

    /* Gælden hver for sig, med den løbetid der er udledt af ydelsen. */
    var gp = f.faste.gaeld.poster;
    for (var d = 0; d < gp.length; d++) {
      html += raekke(esc(gp[d].navn), gp[d].ydelse, '',
        gp[d].loebetidKendt
          ? 'restgæld ' + FMT.krKort(gp[d].restgaeld) + ', betalt ud om ' +
            loebetidKort(gp[d].maaneder)
          : 'restgæld ikke oplyst, så ydelsen regnes med i alle 30 år');
    }

    html += raekke('Faste udgifter i alt', u.total, 'sum');
    html += raekke('Rådighedsbeløb', sc.raadighed, 'sum',
      'vejledende minimum ' + FMT.kr(sc.raadighedsnorm));

    $('#spec-tabel').innerHTML = html + '</tbody>';
  }

  /* --- 7. Bag et klik: antagelser og fagord ------------------------------ */
  function tegnAntagelser(sc) {
    var p = [];

    p.push('Skatter og afgifter gælder for <strong>' + SATSER.aar + '</strong>' +
      (SATSER.verificeret
        ? ' og er kontrolleret mod de officielle kilder den ' + esc(SATSER.verificeretDato || '')
        : ' og er <strong>ikke kontrolleret</strong> mod de officielle kilder') +
      '. Kommuneskat, kirkeskat og grundskyld er Danmarks Statistiks tal for ' + SATSER.aar);
    p.push('Renter, kurser og bidragssatser er udgangspunkter og ikke dagens priser. ' +
      'De skifter fra dag til dag og fra institut til institut. Ret renter og kurser ' +
      'under Flere valg');
    p.push('Realkredit kan højst dække 80 % af købesummen, og udbetalingen skal være ' +
      'mindst 5 %. Banklånet dækker det der ligger imellem');
    p.push('Ydelsen beregnes med månedlige terminer. Danske realkreditlån afregnes ' +
      'kvartårligt, hvilket giver en afvigelse på nogle få kroner om måneden');
    p.push('Bidraget beregnes af restgælden og falder derfor over tid. Satsen er ' +
      'højere for den yderste del af lånet. Her bliver gennemsnittet ' +
      FMT.pct(sc.bidragssats, 2) + ' ved en belåningsgrad på ' +
      FMT.pctTal(sc.fordeling.ltv * 100) + '. Satsen holdes fast i hele løbetiden');
    if (sc.laantype.kurs !== 100) {
      p.push('Kurs ' + FMT.tal(sc.laantype.kurs, 1) + ' giver et kurstab på ' +
        FMT.kr(sc.fordeling.realkreditKurstab) + ', som lægges til hovedstolen');
    }
    p.push('Rentefradraget omfatter både renter og bidrag. Værdien lægges til hver ' +
      'måned, svarende til at den er indregnet på forskudsopgørelsen. Grænsen for ' +
      'den høje fradragsværdi er fordoblet, når I er to købere');
    p.push('Fagforening, A-kasse og befordring er husstandens samlede beløb. Fradraget ' +
      'deles ligeligt mellem køberne. Loftet på 7.000 kr. om året for fagligt ' +
      'kontingent er ikke indregnet');
    p.push('Skatten regnes af løn. AM-bidraget er 8 % af lønnen efter ATP og eget ' +
      'pensionsbidrag');
    p.push('Andre indtægter indtastes efter skat og beskattes ikke igen. ' +
      'Indkomstskyderen ændrer kun lønnen');
    p.push('Anden gæld: restgælden er det beløb der resterer at betale, og ydelsen ' +
      'er alt hvad der trækkes om måneden. Løbetiden er det ene delt med det andet. ' +
      'Uden restgæld regnes ydelsen med i alle 30 år. Renterne indgår ikke i rentefradraget');
    p.push('Ejendomsskatterne beregnes uden skatterabat og uden stigningsbegrænsning. ' +
      'Rabatten gælder kun ejere fra før 2024 og følger ikke med ved salg');
    p.push('Egen pensionsindbetaling er trukket fra. Den er opsparing, men ikke penge ' +
      'du kan bruge nu');
    p.push('Der er ikke regnet med inflation eller lønudvikling. Alle beløb er i ' +
      SATSER.aar + '-kroner. Boligens værdi om 10 år er den ene undtagelse: dér er ' +
      'både værdi og restgæld i fremtidens kroner');
    p.push('Prisudviklingen er den gennemsnitlige salgspris pr. handel hos Danmarks ' +
      'Statistik, ikke et rent prisindeks, så den er et groft mål');
    if (tilstand.felter.rentestressPct > 0) {
      p.push('<strong>Rentestress:</strong> de variable lån stiger ' +
        FMT.pctTal(tilstand.felter.rentestressPct) + ' ved hver rentetilpasning');
    } else {
      p.push('Den variable rente holdes uændret i hele løbetiden. Sæt et rentestress ' +
        'under Flere valg for at se en rentestigning');
    }
    p.push('Vejledende minimum for rådighedsbeløbet (' + FMT.kr(sc.raadighedsnorm) +
      ') er en tommelfingerregel. Bankerne regner forskelligt');
    p.push('Alle satser, kilder og forenklinger står i filen ANTAGELSER.md');

    var html = '';
    for (var i = 0; i < p.length; i++) html += '<li>' + p[i] + '.</li>';
    $('#antagelser-liste').innerHTML = html;
  }

  /* Et fagord forklares i en eller to sætninger, når man klikker på det. */
  var FORKLARINGER = {
    ejerudgift: function () {
      return {
        titel: 'Ejerudgift',
        tekst: 'Tallet står i salgsopstillingen. Det rummer ejendomsværdiskat, ' +
          'grundskyld, forsikring, ejerforening og renovation. Programmet regner selv ' +
          'de to skatter ud for dig som køber og trækker dem fra, så de ikke tæller to gange.'
      };
    },
    raadighed: function () {
      var norm = BEREGN.raadighedsnorm(tilstand.felter.antalKoebere, tilstand.felter.antalBoern);
      return {
        titel: 'Rådighedsbeløb',
        tekst: 'Det du har tilbage til mad, tøj og fritid, når lån og alle faste udgifter ' +
          'er betalt. Bankernes vejledende minimum for din husstand er ' + FMT.kr(norm) +
          ' om måneden. God plads er mindst 25 % over. Stramt er op til 25 % over. ' +
          'Går ikke er under minimum.'
      };
    }
  };

  function aabnDialog(id) {
    var d = $(id);
    if (!d) return;
    if (d.showModal) { if (!d.open) d.showModal(); }
    else d.setAttribute('open', '');
  }

  function bindDialoger() {
    $$('[data-handling="info"]').forEach(function (k) {
      k.addEventListener('click', function () {
        var r = sidsteResultat || BEREGN.beregnAlle(byggInput());
        tegnAntagelser(scenarieEfterId(r, tilstand.valgt));
        aabnDialog('#info-dialog');
      });
    });

    $$('[data-handling="forklar"]').forEach(function (k) {
      k.addEventListener('click', function () {
        var f = FORKLARINGER[k.getAttribute('data-emne')];
        if (!f) return;
        var indhold = f();
        saet('#forklar-titel', indhold.titel);
        saet('#forklar-tekst', indhold.tekst);
        aabnDialog('#forklar-dialog');
      });
    });

    $$('dialog').forEach(function (d) {
      /* Et klik på selve dialogen er et klik på bagtæppet. */
      d.addEventListener('click', function (e) {
        if (e.target === d || naermeste(e.target, 'data-handling') &&
            naermeste(e.target, 'data-handling').getAttribute('data-handling') === 'luk-dialog') {
          if (d.close) d.close(); else d.removeAttribute('open');
        }
      });
    });
  }

  /* --- Samlet tegning --------------------------------------------------- */
  function tegn(resultat) {
    if (!resultat) return;
    sidsteResultat = resultat;

    var sc = scenarieEfterId(resultat, tilstand.valgt);
    tilstand.valgt = sc.laantype.id;

    tegnSvar(sc);
    tegnMoenter(sc);
    opdaterIndkomstVisning(resultat);
    tegnKort(resultat);
    tegnFinansiering(sc);
    tegnOmkostninger(resultat);
    tegnTidslinje(sc);
    tegnFormue(resultat, sc);
    tegnSpecTabel(resultat, sc);
    tegnEjerudgiftRegnestykke(resultat.faelles.faste);

    var beregnet = BEREGN.nettoIndkomst((function () {
      var i = byggInput(); i.nettoloenOverstyring = 0; return i;
    })());
    saet('#netto-hint', 'Modellen beregner ' + FMT.kr(beregnet.nettoLoenMaanedlig) +
      ' pr. md. Lad feltet stå på 0 for at bruge det tal.');
  }

  function beregnOgTegn() {
    opdaterUdbetalingSlider();
    if (document.body.getAttribute('data-visning') === 'resultat') {
      tegn(BEREGN.beregnAlle(byggInput()));
    }
  }

  /* ====================================================================== */
  /*  Lagring                                                              */
  /* ====================================================================== */

  function tilstandSomData() {
    return {
      program: 'Boligberegner',
      version: MIGRER.NYESTE,
      felter: tilstand.felter,
      satser: tilstand.satser,
      beroert: tilstand.beroert,
      valgt: tilstand.valgt,
      indkomstPct: tilstand.indkomstPct,
      udbetaling: tilstand.udbetaling,
      side: tilstand.side,
      harSetResultat: tilstand.harSetResultat
    };
  }

  function gem() {
    try {
      localStorage.setItem(LAGERNOEGLE, JSON.stringify(tilstandSomData()));
    } catch (e) { /* privat browsing e.l. — beregningen virker uanset */ }
  }

  function anvendGemt(data) {
    var std = standardtilstand();
    tilstand.felter = std.felter;

    if (data.felter) {
      /* Ejendomsskatterne skal bruges til at oversætte den gamle ejerudgift,
         og de skal regnes på de GEMTE tal, ikke på standardværdierne.        */
      var g = data.felter;
      var skatter = BOLIG.ejendomsskatter({
        ejendomsvurdering: tal(g.ejendomsvurdering),
        grundvaerdi: tal(g.grundvaerdi),
        grundskyldspromille: tal(g.grundskyldspromille)
      });
      MIGRER.tilNyeste(g, skatter);

      for (var n in g) {
        if (g.hasOwnProperty(n) && std.felter.hasOwnProperty(n)) {
          tilstand.felter[n] = g[n];
        }
      }
    }

    /* Listerne skal findes, også hvis den gemte tilstand slet ikke havde dem. */
    MIGRER.normaliserLister(tilstand.felter);

    tilstand.satser = data.satser || {};
    tilstand.beroert = data.beroert || {};
    tilstand.valgt = data.valgt || std.valgt;
    tilstand.indkomstPct = data.indkomstPct || 100;
    tilstand.udbetaling = data.udbetaling !== undefined ? data.udbetaling : std.udbetaling;
    tilstand.harSetResultat = !!(data.harSetResultat || data.quizFaerdig);

    /* v2 gemte et trinnummer. Alt derfra hører hjemme på den første side. */
    tilstand.side = SIDER.indexOf(data.side) >= 0 ? data.side : 'koeber';

    anvendSatsoverstyringer();
  }

  function indlaes() {
    var raa = null;
    try {
      raa = localStorage.getItem(LAGERNOEGLE) || localStorage.getItem(GAMMEL_NOEGLE);
    } catch (e) { raa = null; }
    if (!raa) return false;
    try { anvendGemt(JSON.parse(raa)); return true; } catch (e) { return false; }
  }

  /* ====================================================================== */
  /*  Gem og hent som fil                                                   */
  /* ====================================================================== */

  function gemSomFil() {
    var data = tilstandSomData();
    data.gemt = new Date().toISOString();

    var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'boligberegning-' +
      FMT.krRent(tilstand.felter.koebspris).replace(/\./g, '') + '-kr.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function hentFraFil(fil) {
    var laeser = new FileReader();
    laeser.onload = function () {
      try {
        anvendGemt(JSON.parse(laeser.result));
        tegnAlleLister();
        synkroniserFelter(null);
        gem();
        visSide('resultat');
      } catch (e) {
        alert('Filen kunne ikke læses som en gemt beregning.');
      }
    };
    laeser.readAsText(fil);
  }

  /* ====================================================================== */
  /*  Binding                                                              */
  /* ====================================================================== */

  function efterAendring(navn, el) {
    /* Et felt brugeren selv retter, holder op med at følge skønnet. */
    if (AFLEDTE.indexOf(navn) >= 0 && el && el.type === 'text') {
      tilstand.beroert[navn] = true;
    }
    opdaterAfledte(navn);
    synkroniserFelter(el);
    gem();
    opdaterSideHjaelp();
    beregnOgTegn();

    /* Antal børn styrer den låste børneydelsesrække og pasningsfeltet. */
    if (navn === 'antalBoern') tegnListe('indtaegter');
  }

  function bindFelter() {
    $$('[data-felt]').forEach(function (el) {
      var haendelse = (el.type === 'checkbox' || el.tagName === 'SELECT') ? 'change' : 'input';

      el.addEventListener(haendelse, function () {
        efterAendring(laesFelt(el), el);
      });

      if (el.type === 'text') {
        el.addEventListener('blur', function () { skrivFelt(el); });
      }
    });

    $$('[data-sats]').forEach(function (el) {
      el.addEventListener('input', function () {
        laesSats(el);
        synkroniserFelter(el);
        gem();
        beregnOgTegn();
      });
      el.addEventListener('blur', function () {
        var v = hentSats(el.getAttribute('data-sats'));
        visIFelt(el, el.getAttribute('data-skala') === '100' ? v * 100 : v);
      });
    });

    /* Valgknapperne sætter værdien. De må IKKE gå videre af sig selv: på en
       rullende side ville brugeren blive revet væk fra det afsnit hun står i. */
    $$('[data-vaelg]').forEach(function (k) {
      k.addEventListener('click', function () {
        var navn = k.getAttribute('data-vaelg');
        var raa = k.getAttribute('data-vaerdi');
        tilstand.felter[navn] = k.getAttribute('data-type') === 'tal' ? FMT.parse(raa) : raa;
        efterAendring(navn, null);
      });
    });

    /* Tællerne: et trin op eller ned, inden for grænserne. */
    $$('[data-trin]').forEach(function (k) {
      k.addEventListener('click', function () {
        var navn = k.getAttribute('data-trin');
        var g = TRINGRAENSER[navn];
        var ny = tal(tilstand.felter[navn]) + Number(k.getAttribute('data-d'));
        if (!g || ny < g[0] || ny > g[1]) return;
        tilstand.felter[navn] = ny;
        efterAendring(navn, null);
      });
    });
  }

  function bindSlidere() {
    var us = $('#udbetaling-slider');
    us.addEventListener('input', function () {
      tilstand.udbetaling = FMT.parse(us.value);
      tilstand.beroert.udbetaling = true;
      gem();
      beregnOgTegn();
    });

    var is = $('#indkomst-slider');
    is.addEventListener('input', function () {
      tilstand.indkomstPct = FMT.parse(is.value);
      gem();
      beregnOgTegn();
    });
  }

  function bindHandlinger() {
    $$('[data-handling="gaa-til"]').forEach(function (k) {
      k.addEventListener('click', function () { visSide(k.getAttribute('data-side')); });
    });

    $('[data-handling="print"]').addEventListener('click', function () { window.print(); });
    $('[data-handling="gem"]').addEventListener('click', gemSomFil);

    /* Ikonet i toppen åbner filvælgeren. Selve feltet er skjult. */
    $('[data-handling="hent-knap"]').addEventListener('click', function () {
      $('[data-handling="hent"]').click();
    });
    $('[data-handling="hent"]').addEventListener('change', function (e) {
      if (e.target.files && e.target.files[0]) hentFraFil(e.target.files[0]);
      e.target.value = '';
    });

    /* Start forfra: alt det indtastede slettes, og man lander øverst på
       "Din økonomi". Knappen står i toppen på alle tre sider.              */
    $('[data-handling="nulstil"]').addEventListener('click', function () {
      if (!confirm('Vil du slette alt, du har tastet ind, og starte forfra?')) return;
      try {
        localStorage.removeItem(LAGERNOEGLE);
        localStorage.removeItem(GAMMEL_NOEGLE);
      } catch (e) { /* ignoreres */ }
      /* Besked til næste indlæsning: start øverst på første side. */
      try { sessionStorage.setItem(FORFRA_NOEGLE, '1'); } catch (e) { /* ignoreres */ }
      /* Et #resultat i adressen ville ellers åbne resultatet igen. */
      if (location.hash) location.hash = '';
      /* Satserne skal tilbage til deres oprindelige værdier, og det er
         nemmest ved at indlæse siden forfra, så satser.js kører igen. */
      location.reload();
    });

    $('[data-handling="nulstil-indkomst"]').addEventListener('click', function () {
      tilstand.indkomstPct = 100;
      gem();
      beregnOgTegn();
    });

    var tabelKnap = $('[data-handling="vis-tabel"]');
    tabelKnap.addEventListener('click', function () {
      tilstand.visTidslinjeTabel = !tilstand.visTidslinjeTabel;
      tabelKnap.textContent = tilstand.visTidslinjeTabel ? 'Skjul tal' : 'Vis tal';
      tabelKnap.setAttribute('aria-expanded', String(tilstand.visTidslinjeTabel));
      tegn(sidsteResultat);
    });
  }

  /* Graferne tegnes med en fast pixelbredde, så de skal tegnes om når
     vinduet ændrer størrelse. */
  function bindStoerrelse() {
    var timer = null;
    window.addEventListener('resize', function () {
      clearTimeout(timer);
      timer = setTimeout(function () {
        GRAF.skjulTip();
        if (sidsteResultat && document.body.getAttribute('data-visning') === 'resultat') {
          tegn(sidsteResultat);
        }
      }, 120);
    });

    /* Print viser altid resultatet, også fra en indtastningsside. Derfor skal
       resultatet være tegnet, inden printet går i gang.                      */
    window.addEventListener('beforeprint', function () {
      GRAF.skjulTip();
      if (!sidsteResultat) tegn(BEREGN.beregnAlle(byggInput()));
    });
  }

  /* ====================================================================== */
  /*  Felter der genereres                                                  */
  /* ====================================================================== */

  function byggKommuneListe() {
    var html = '';
    for (var i = 0; i < KOMMUNER.liste.length; i++) {
      html += '<option value="' + KOMMUNER.liste[i].navn + '">' +
        KOMMUNER.liste[i].navn + '</option>';
    }
    $('#f-kommune').innerHTML = html;
  }

  /* Et sæt rente- og kursfelter pr. låntype, genereret ud fra satser.js.
     Tilføjer man en femte låntype dér, dukker felterne op af sig selv.      */
  function byggLaantypeFelter() {
    var html = '';
    for (var i = 0; i < SATSER.laantyper.length; i++) {
      var lt = SATSER.laantyper[i];
      html += '<label class="linje"><span>' + lt.kort + ', rente</span>' +
          '<span class="felt"><input type="text" inputmode="decimal" data-format="dec2" ' +
            'data-skala="100" data-sats="laantyper.' + i + '.rente"><i>%</i></span></label>' +
        '<label class="linje"><span>' + lt.kort + ', kurs</span>' +
          '<span class="felt"><input type="text" inputmode="decimal" data-format="dec2" ' +
            'data-sats="laantyper.' + i + '.kurs"><i></i></span></label>';
    }
    $('#laantype-felter').innerHTML = html;
  }

  /* ====================================================================== */
  /*  Opstart                                                              */
  /* ====================================================================== */

  function start() {
    byggKommuneListe();
    byggLaantypeFelter();

    var std = standardtilstand();
    tilstand.felter = std.felter;
    tilstand.valgt = std.valgt;
    tilstand.udbetaling = std.udbetaling;
    indlaes();

    /* De afledte felter regnes efter, når der er indlæst. En gemt tilstand kan
       være fra før et skøn blev til, eller mangle et felt der følger et andet,
       og så ville de to stå og modsige hinanden på skærmen. */
    opdaterAfledte();

    tegnAlleLister();
    synkroniserFelter(null);
    bindFelter();
    bindLister();
    bindSlidere();
    bindLaanvalg();
    bindDialoger();
    bindHandlinger();
    bindStoerrelse();

    /* Efter "Start forfra": første side, øverst, med fokus på første spørgsmål. */
    var forfra = false;
    try {
      forfra = sessionStorage.getItem(FORFRA_NOEGLE) === '1';
      sessionStorage.removeItem(FORFRA_NOEGLE);
    } catch (e) { /* ignoreres */ }
    if (forfra) {
      if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
      visSide('koeber');
      var foerste = $('#side-koeber [data-trin]:not([disabled])');
      if (foerste) foerste.focus({ preventScroll: true });
      return;
    }

    /* En adresse der ender på #bolig eller #resultat åbner den side direkte. */
    var anker = (location.hash || '').replace('#', '');
    visSide(SIDER.indexOf(anker) >= 0 ? anker
      : (tilstand.harSetResultat ? 'resultat' : tilstand.side));
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
