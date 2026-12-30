/* ============================================================================
   charts.js — billederne, tegnet som inline SVG. Ingen biblioteker.

   Fire billeder, ét pr. emne:
     husstand()   husstanden som tegnede personer
     moenter()    månedens penge som møntstakke, 1 mønt = 1.000 kr.
     hus()        købsprisen som et hus, delt efter hvem der betaler
     tidslinje()  linjer over en årrække: 30 års rådighedsbeløb, 10 års værdi

   Farverne sættes som CSS-variabler i style-attributter, ikke som
   præsentationsattributter. Så følger billederne lyst og mørkt tema uden at
   skulle tegnes om.

   Faste mål: tekst mindst 16 px, værdier 20 px, linjer 3 px, 2 px luft mellem
   flader der støder op til hinanden, ingen omrids.
   ========================================================================= */

var GRAF = (function () {

  /* ---------------------------------------------------------------- hjælp */

  function esc(s) {
    return String(s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* Groft skøn over tekstbredde, så en mærkat kan flyttes før den klippes. */
  /* Tekstens bredde måles på et lærred med sidens egen skrift. Kan det ikke
     lade sig gøre, skønnes den ud fra antallet af tegn. */
  var maaler = null;

  function tekstbredde(tekst, px) {
    try {
      if (!maaler) maaler = document.createElement('canvas').getContext('2d');
      maaler.font = '500 ' + px + 'px ' + window.getComputedStyle(document.body).fontFamily;
      var b = maaler.measureText(String(tekst)).width;
      if (b > 0) return b;
    } catch (e) { /* falder igennem til skønnet */ }
    return String(tekst).length * px * 0.56;
  }

  function bredde(vaert, mindst) {
    return Math.max(vaert.clientWidth || 640, mindst || 260);
  }

  /* ------------------------------------------------------------ værktøjstip */

  var tipEl = null;

  function tip() {
    if (!tipEl) tipEl = document.getElementById('tip');
    return tipEl;
  }

  function visTip(html, x, y) {
    var t = tip();
    if (!t) return;
    t.innerHTML = html;
    var b = t.getBoundingClientRect();
    var venstre = Math.min(Math.max(x, b.width / 2 + 8), window.innerWidth - b.width / 2 - 8);
    t.style.left = venstre + 'px';
    t.style.top = Math.max(b.height + 12, y - 12) + 'px';
    t.setAttribute('data-vis', 'ja');
  }

  function skjulTip() {
    var t = tip();
    if (t) t.setAttribute('data-vis', 'nej');
  }

  function tipLinje(navn, vaerdi) {
    return '<span class="tip-linje"><span>' + esc(navn) + '</span><b>' + esc(vaerdi) + '</b></span>';
  }

  function bindTip(vaert) {
    var maal = vaert.querySelectorAll('[data-tip]');
    for (var i = 0; i < maal.length; i++) {
      (function (el) {
        function vis(e) {
          var r = el.getBoundingClientRect();
          var x = e && e.clientX ? e.clientX : r.left + r.width / 2;
          visTip(el.getAttribute('data-tip'), x, r.top);
        }
        el.addEventListener('mouseenter', vis);
        el.addEventListener('mousemove', vis);
        el.addEventListener('mouseleave', skjulTip);
        el.addEventListener('focus', vis);
        el.addEventListener('blur', skjulTip);
      })(maal[i]);
    }
  }

  /* ==================================================================== */
  /*  1. Husstanden — én tegnet person pr. voksen og pr. barn             */
  /* ==================================================================== */

  var HUD = ['#C68B60', '#EDBE98', '#8D5B3C', '#E2A77C', '#F3CDB0', '#A86F4A'];
  var HAAR = ['#3A2A22', '#C9A86A', '#1F1A17', '#8A4B24', '#6B4A2B', '#D9B77C'];

  /* Personen er tegnet i et felt på 24 × 47 og skaleres op. */
  function person(x, bund, skala, farve, i) {
    var y = bund - 47 * skala;
    return '<g transform="translate(' + x + ' ' + y + ') scale(' + skala + ')">' +
      '<path d="M3 46V30q0-9 9-9t9 9V46Z" style="fill: var(--rs-cat-' + farve + ')"/>' +
      '<path d="M14 46V21q7 1 7 9V46Z" style="fill: var(--rs-shade-' + farve + ')"/>' +
      '<circle cx="12" cy="13" r="6.5" fill="' + HUD[i % HUD.length] + '"/>' +
      '<path d="M5 13q0-8 7-8t7 8q-3-4-7-4t-7 4Z" fill="' + HAAR[i % HAAR.length] + '"/>' +
      '</g>';
  }

  function husstand(vaert, voksne, boern) {
    var sV = 4, sB = 2.6, luft = 18;
    var hoejde = 47 * sV;
    var x = 0, svg = '', n = 0;

    for (var v = 0; v < voksne; v++) {
      svg += person(x, hoejde, sV, v === 0 ? 1 : 2, n++);
      x += 24 * sV + luft;
    }
    for (var b = 0; b < boern; b++) {
      svg += person(x, hoejde, sB, 3, n++);
      x += 24 * sB + luft;
    }
    var w = Math.max(1, x - luft);

    var tekst = voksne + (voksne === 1 ? ' voksen' : ' voksne') +
      (boern > 0 ? ' og ' + boern + (boern === 1 ? ' barn' : ' børn') : '');

    vaert.innerHTML = '<svg viewBox="0 0 ' + w + ' ' + hoejde + '" width="' + w +
      '" height="' + hoejde + '" role="img" aria-label="' + esc(tekst) + '">' + svg + '</svg>';
  }

  /* ==================================================================== */
  /*  2. Månedens penge — møntstakke, 1 mønt = 1.000 kr.                  */
  /* ==================================================================== */
  /*
     grupper  [{ navn, beloeb, farve, mangler }]
       farve    nummeret på kategorifarven, 1 til 6
       mangler  true tegner hule mønter: penge der ikke er der

     Hver stak rummer 10 mønter, altså 10.000 kr. Mønterne er lige store i
     alle grupper, så højden kan sammenlignes på tværs.
  */
  function moenter(vaert, grupper) {
    var cw = bredde(vaert, 240);
    var data = [], stakkeIAlt = 0, i;

    for (i = 0; i < grupper.length; i++) {
      var g = grupper[i];
      var b = Math.abs(g.beloeb);
      if (!(b >= 1)) continue;
      var antal = Math.max(1, Math.round(b / 1000));
      var stakke = Math.ceil(antal / 10);
      data.push({ g: g, antal: antal, stakke: stakke });
      stakkeIAlt += stakke;
    }
    if (!data.length) { vaert.innerHTML = ''; return; }

    /* Teksten under en stak skal også have plads: det længste ord i navnet
       og selve beløbet. */
    var skrift = parseFloat(window.getComputedStyle(vaert).fontSize) || 20;
    for (i = 0; i < data.length; i++) {
      var ord = String(data[i].g.navn).split(' ');
      var laengst = tekstbredde(FMT.kr(data[i].g.beloeb), skrift) * 1.06;   /* beløbet står med fed */
      for (var o = 0; o < ord.length; o++) laengst = Math.max(laengst, tekstbredde(ord[o], skrift));
      data[i].tekstB = Math.ceil(laengst) + 4;
    }

    var luftGruppe = 24, luftStak = 6;
    function stakB(d, w) { return d.stakke * w + (d.stakke - 1) * luftStak; }
    function iAlt(w) {
      var sum = (data.length - 1) * luftGruppe;
      for (var k = 0; k < data.length; k++) sum += Math.max(stakB(data[k], w), data[k].tekstB);
      return sum;
    }

    /* Den største mønt der får alle grupper ind på én række. Er der ikke
       plads til én række, brydes den, og mønten får en fast størrelse. */
    var w = 72;
    while (w > 40 && iAlt(w) > cw) w -= 2;

    /* Er der ikke plads til én række, står grupperne under hinanden med
       teksten ved siden af. Stakkene får samme bredde, så teksten flugter. */
    var liste = iAlt(w) > cw;
    var flest = 0;
    for (i = 0; i < data.length; i++) flest = Math.max(flest, data[i].stakke);
    if (liste) {
      w = Math.floor((cw * 0.46 - (flest - 1) * luftStak) / flest);
      w = Math.max(24, Math.min(48, w));
    }
    var listeB = flest * w + (flest - 1) * luftStak;

    var h = Math.round(w * 0.3);          /* møntens højde set fra siden */
    var kant = Math.round(h * 0.34);      /* den mørke rand forneden */
    var flade = h - kant;
    var trin = flade + 1;                 /* afstand fra mønt til mønt */

    var hoejeste = 0;
    for (i = 0; i < data.length; i++) hoejeste = Math.max(hoejeste, Math.min(10, data[i].antal));
    var faelles = (hoejeste - 1) * trin + h;

    var html = '';
    for (i = 0; i < data.length; i++) {
      var d = data[i];
      var W = liste ? listeB : stakB(d, w);
      var H = liste ? (Math.min(10, d.antal) - 1) * trin + h : faelles;
      var svg = '';

      for (var m = 0; m < d.antal; m++) {
        var stak = Math.floor(m / 10), plads = m % 10;
        var x = stak * (w + luftStak);
        var y = H - h - plads * trin;

        if (d.g.mangler) {
          svg += '<rect x="' + (x + 1) + '" y="' + (y + 1) + '" width="' + (w - 2) +
            '" height="' + (flade - 2) + '" rx="' + (flade / 2 - 1) +
            '" style="fill: none; stroke: var(--rs-neg); stroke-width: 2; stroke-dasharray: 5 4"/>';
        } else {
          svg += '<rect x="' + x + '" y="' + (y + kant) + '" width="' + w + '" height="' + flade +
              '" rx="' + (flade / 2) + '" style="fill: var(--rs-shade-' + d.g.farve + ')"/>' +
            '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + flade +
              '" rx="' + (flade / 2) + '" style="fill: var(--rs-cat-' + d.g.farve + ')"/>';
        }
      }

      html += '<figure class="moentgruppe"' +
        (liste ? '' : ' style="width: ' + Math.max(W, d.tekstB) + 'px"') + '>' +
        '<svg viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H +
          '" aria-hidden="true">' + svg + '</svg>' +
        '<figcaption><span>' + esc(d.g.navn) + '</span><b>' +
          esc(FMT.kr(d.g.beloeb)) + '</b></figcaption></figure>';
    }
    vaert.className = liste ? 'moenter som-liste' : 'moenter';
    vaert.innerHTML = html;
  }

  /* ==================================================================== */
  /*  3. Købet — huset, delt efter hvem der betaler det                   */
  /* ==================================================================== */
  /*
     opt.segmenter  [{ navn, beloeb, farve }]   farve = CSS-variabelnavn
     Husets krop er en vandret stak, så bredden bærer beløbet. Taget og
     skorstenen er tegning og bærer ingen tal.
  */
  function hus(vaert, opt) {
    var W = Math.min(bredde(vaert, 260), 880) - 8;
    var udhaeng = Math.round(W * 0.045);
    var kropB = W - 2 * udhaeng;
    var tagH = Math.round(Math.min(132, kropB * 0.21));
    var kropH = Math.round(Math.min(112, Math.max(68, kropB * 0.15)));
    var H = tagH + kropH;
    var gab = 2;

    var segmenter = [], total = 0, i;
    for (i = 0; i < opt.segmenter.length; i++) {
      if (opt.segmenter[i].beloeb > 0) {
        segmenter.push(opt.segmenter[i]);
        total += opt.segmenter[i].beloeb;
      }
    }
    if (total <= 0) { vaert.innerHTML = ''; return; }

    var svg = '<svg class="graf" viewBox="-4 -4 ' + (W + 8) + ' ' + (H + 8) + '" width="' +
      (W + 8) + '" height="' + (H + 8) + '" role="img" aria-label="' +
      esc(opt.beskrivelse || 'Købsprisen fordelt på finansiering') + '">';

    /* Skorstenen står bag taget. */
    var sB = Math.max(16, Math.round(W * 0.04));
    svg += '<rect x="' + Math.round(W * 0.7) + '" y="' + Math.round(tagH * 0.12) +
      '" width="' + sB + '" height="' + Math.round(tagH * 0.6) +
      '" rx="4" style="fill: var(--rs-muted)"/>';

    /* Taget: én farve og én skyggeside. */
    svg += '<path d="M0 ' + tagH + 'L' + (W / 2) + ' 0L' + W + ' ' + tagH + 'Z" ' +
      'style="fill: var(--rs-muted); stroke: var(--rs-muted); stroke-width: 8; stroke-linejoin: round"/>' +
      '<path d="M' + (W / 2) + ' 0L' + W + ' ' + tagH + 'H' + (W / 2) + 'Z" ' +
      'style="fill: var(--rs-ink); opacity: .22"/>';

    /* Kroppen: stakken. Kun de yderste hjørner forneden er runde. */
    var x = udhaeng, y = tagH + gab, r = 10, hh = kropH - gab;
    for (i = 0; i < segmenter.length; i++) {
      var seg = segmenter[i];
      var raa = seg.beloeb / total * kropB;
      var sidste = i === segmenter.length - 1;
      var b = Math.max(2, raa - (sidste ? 0 : gab));
      var rv = i === 0 ? Math.min(r, b / 2) : 0;
      var rh = sidste ? Math.min(r, b / 2) : 0;

      var sti = 'M' + x + ' ' + y + 'h' + b + 'v' + (hh - rh) +
        (rh ? 'a' + rh + ' ' + rh + ' 0 0 1 ' + (-rh) + ' ' + rh : '') +
        'h' + (-(b - rh - rv)) +
        (rv ? 'a' + rv + ' ' + rv + ' 0 0 1 ' + (-rv) + ' ' + (-rv) : '') + 'Z';

      var andel = seg.beloeb / total * 100;
      var tipHtml = '<span class="tip-titel">' + esc(seg.navn) + '</span>' +
        tipLinje('Beløb', FMT.kr(seg.beloeb)) + tipLinje('Andel af prisen', FMT.pctTal(andel));

      svg += '<path d="' + sti + '" style="fill: var(' + seg.farve + ')" tabindex="0" ' +
        'data-tip="' + esc(tipHtml) + '"><title>' + esc(seg.navn + ': ' + FMT.kr(seg.beloeb)) +
        '</title></path>';
      x += raa;
    }

    svg += '</svg>';
    vaert.innerHTML = svg;
    bindTip(vaert);
  }

  /* Værdierne under et billede: farveprik, navn og tal. Rækken er samtidig
     tabelvisningen, så intet tal kun kan læses ved at holde musen over.     */
  function vaerdier(vaert, poster) {
    var html = '';
    for (var i = 0; i < poster.length; i++) {
      var p = poster[i];
      html += '<span class="vaerdi">' +
        (p.farve ? '<span class="prik" style="background: var(' + p.farve + ')"></span>' : '') +
        '<span>' + esc(p.navn) + '</span>' +
        '<b>' + esc(p.tekst !== undefined ? p.tekst : FMT.kr(p.beloeb)) + '</b>' +
        '</span>';
    }
    vaert.innerHTML = html;
  }

  /* ==================================================================== */
  /*  4. Tidslinje — linjer over en årrække                               */
  /* ==================================================================== */
  /*
     opt:
       punkter   [{ x, serier: [v1, v2] }]
       serier    [{ navn, farve }]
       maerker   [{ x, tekst }]          lodrette hændelser
       baand     { oevre, nedre, navn }  fladen mellem to serier, fx friværdi
       xTrin     hvilke år der får en mærkat
       xEtiket   hvordan et år skrives
       formatSlut  hvordan tallet ved linjens ende skrives
       mHoejre   plads til tallene ved linjernes ende
       titel     hvad værktøjstippet kalder x-værdien

     Der er ingen værdiakse og intet gitter: tallene står ved linjernes ender,
     og resten læses med sigtekornet eller i tabellen.
  */
  function tidslinje(vaert, opt) {
    var B = bredde(vaert, 280);
    var smal = B < 560;
    var harMaerker = !!(opt.maerker && opt.maerker.length);
    var hoejde = smal ? 300 : 360;
    var mVenstre = 6;
    var mTop = harMaerker ? 64 : 32, mBund = 40;
    var pH = hoejde - mTop - mBund;

    var formatSlut = opt.formatSlut || FMT.krRent;

    /* Højre margen er lige så bred som det længste sluttal. */
    var sidstePunkt = opt.punkter[opt.punkter.length - 1];
    var mHoejre = 60;
    for (var t = 0; t < opt.serier.length; t++) {
      mHoejre = Math.max(mHoejre, 16 + tekstbredde(formatSlut(sidstePunkt.serier[t]), 20));
    }
    mHoejre = Math.ceil(mHoejre);
    var pB = B - mVenstre - mHoejre;
    var xTrin = opt.xTrin || (smal ? [1, 10, 20, 30] : [1, 5, 10, 15, 20, 25, 30]);
    var xEtiket = opt.xEtiket || function (v) { return v === 1 ? 'år 1' : String(v); };
    var titel = opt.titel || function (v) { return 'År ' + v; };

    var punkter = opt.punkter;
    var antal = opt.serier.length;
    var i, s;

    var min = 0, max = -Infinity;
    for (i = 0; i < punkter.length; i++) {
      for (s = 0; s < antal; s++) {
        min = Math.min(min, punkter[i].serier[s]);
        max = Math.max(max, punkter[i].serier[s]);
      }
    }
    if (!isFinite(max) || max <= min) max = min + 1;

    /* Luft foroven til seriernes navne, og forneden når noget er negativt. */
    var yMax = max + (max - min) * 0.14;
    var yMin = min < 0 ? min - (max - min) * 0.1 : 0;
    var xMin = punkter[0].x, xMax = punkter[punkter.length - 1].x;

    function xFor(v) { return mVenstre + (v - xMin) / (xMax - xMin || 1) * pB; }
    function yFor(v) { return mTop + pH - (v - yMin) / (yMax - yMin || 1) * pH; }

    var svg = '<svg class="graf" viewBox="0 0 ' + B + ' ' + hoejde + '" width="' + B +
      '" height="' + hoejde + '" role="img" tabindex="0" aria-label="' +
      esc(opt.beskrivelse || 'Udvikling over tid') + '">';

    /* Fladen mellem to serier. */
    if (opt.baand) {
      var d0 = '';
      for (i = 0; i < punkter.length; i++) {
        d0 += (i === 0 ? 'M' : 'L') + xFor(punkter[i].x) + ' ' + yFor(punkter[i].serier[opt.baand.oevre]);
      }
      for (i = punkter.length - 1; i >= 0; i--) {
        d0 += 'L' + xFor(punkter[i].x) + ' ' + yFor(punkter[i].serier[opt.baand.nedre]);
      }
      svg += '<path d="' + d0 + 'Z" style="fill: var(--rs-tint-1)"/>';
    }

    /* Grundlinjen ved nul. */
    svg += '<line x1="' + mVenstre + '" y1="' + yFor(0) + '" x2="' + (mVenstre + pB) +
      '" y2="' + yFor(0) + '" style="stroke: var(--rs-ink); stroke-width: 1.5"/>';

    /* Hændelser. Mærkaterne står skiftevis i to højder, så to der ligger
       tæt, ikke skriver oven i hinanden.                                    */
    if (harMaerker) {
      var vist = 0;
      for (i = 0; i < opt.maerker.length; i++) {
        var mk = opt.maerker[i];
        if (mk.x < xMin || mk.x > xMax) continue;
        var mx = xFor(mk.x);
        var ty = 18 + (vist % 2) * 22;
        var tilHoejre = mx + 6 + tekstbredde(mk.tekst, 16) < B - 4;
        svg += '<line x1="' + mx + '" y1="' + (ty + 6) + '" x2="' + mx + '" y2="' + yFor(0) +
          '" style="stroke: var(--rs-muted); stroke-width: 1"/>' +
          '<text x="' + (mx + (tilHoejre ? 6 : -6)) + '" y="' + ty + '" text-anchor="' +
          (tilHoejre ? 'start' : 'end') + '" class="graf-lille">' + esc(mk.tekst) + '</text>';
        vist++;
      }
    }

    /* Årene. */
    for (i = 0; i < xTrin.length; i++) {
      if (xTrin[i] < xMin || xTrin[i] > xMax) continue;
      var anker = xTrin[i] === xMin ? 'start' : (xTrin[i] === xMax ? 'end' : 'middle');
      svg += '<text x="' + xFor(xTrin[i]) + '" y="' + (hoejde - 12) + '" text-anchor="' + anker +
        '" class="graf-lille">' + esc(xEtiket(xTrin[i])) + '</text>';
    }

    /* Linjerne. */
    for (s = 0; s < antal; s++) {
      var d = '';
      for (i = 0; i < punkter.length; i++) {
        d += (i === 0 ? 'M' : 'L') + xFor(punkter[i].x) + ' ' + yFor(punkter[i].serier[s]);
      }
      svg += '<path d="' + d + '" fill="none" style="stroke: var(' + opt.serier[s].farve +
        '); stroke-width: 3; stroke-linejoin: round; stroke-linecap: round"/>';
    }

    /* Navnet står ved linjens start: over den øverste linje og under den
       nederste, så de to aldrig rammer hinanden.                            */
    var start = [];
    for (s = 0; s < antal; s++) start.push({ i: s, v: punkter[0].serier[s] });
    start.sort(function (a, b) { return b.v - a.v; });
    for (i = 0; i < start.length; i++) {
      var over = i === 0 || start.length === 1;
      var navn = opt.serier[start[i].i].navn;

      /* Navnet går fri af alle linjer på den strækning, det fylder. */
      var tilX = mVenstre + 2 + tekstbredde(navn, 16);
      var top = Infinity, bund = -Infinity;
      for (var n = 0; n < punkter.length; n++) {
        for (s = 0; s < antal; s++) {
          top = Math.min(top, yFor(punkter[n].serier[s]));
          bund = Math.max(bund, yFor(punkter[n].serier[s]));
        }
        if (xFor(punkter[n].x) >= tilX) break;
      }
      svg += '<text x="' + (mVenstre + 2) + '" y="' + (over ? top - 12 : bund + 26) +
        '" class="graf-navn">' + esc(navn) + '</text>';
    }

    /* Slutpunkter med tallet ved siden af. Ender to linjer tæt på hinanden,
       skubbes tallene fra hinanden, mens prikkerne bliver hvor de hører til. */
    var sidste = punkter[punkter.length - 1];
    var ex = xFor(sidste.x);
    var slut = [];
    for (s = 0; s < antal; s++) {
      slut.push({ i: s, y: yFor(sidste.serier[s]), ty: yFor(sidste.serier[s]) });
    }
    slut.sort(function (a, b) { return a.y - b.y; });
    for (i = 1; i < slut.length; i++) {
      if (slut[i].ty - slut[i - 1].ty < 24) slut[i].ty = slut[i - 1].ty + 24;
    }
    for (i = 0; i < slut.length; i++) {
      svg += '<circle cx="' + ex + '" cy="' + slut[i].y + '" r="6" style="fill: var(' +
        opt.serier[slut[i].i].farve + '); stroke: var(--rs-bg); stroke-width: 2"/>' +
        '<text x="' + (ex + 12) + '" y="' + (slut[i].ty + 7) + '" class="graf-tal">' +
        esc(formatSlut(sidste.serier[slut[i].i])) + '</text>';
    }

    /* Båndets navn og værdi, skrevet inde i fladen hvor den er bredest. */
    if (opt.baand) {
      var oe = sidste.serier[opt.baand.oevre], ne = sidste.serier[opt.baand.nedre];
      var baandTekst = opt.baand.navn + ' ' + formatSlut(oe - ne);
      var navneB = 0;
      for (s = 0; s < antal; s++) navneB = Math.max(navneB, tekstbredde(opt.serier[s].navn, 16));
      var erPlads = ex - 14 - tekstbredde(baandTekst, 16) > mVenstre + navneB + 24;
      if (erPlads && yFor(ne) - yFor(oe) > 34) {
        svg += '<text x="' + (ex - 14) + '" y="' + ((yFor(oe) + yFor(ne)) / 2 + 6) +
          '" text-anchor="end" class="graf-baand">' +
          esc(baandTekst) + '</text>';
      }
    }

    /* Sigtekorn. */
    svg += '<g data-sigtekorn style="opacity:0">' +
      '<line y1="' + mTop + '" y2="' + yFor(0) + '" style="stroke: var(--rs-muted); stroke-width: 1"/>';
    for (s = 0; s < antal; s++) {
      svg += '<circle r="6" style="fill: var(' + opt.serier[s].farve +
        '); stroke: var(--rs-bg); stroke-width: 2"/>';
    }
    svg += '</g></svg>';
    vaert.innerHTML = svg;

    /* ---- mus, berøring og tastatur ---- */
    var svgEl = vaert.querySelector('svg');
    var sigte = svgEl.querySelector('[data-sigtekorn]');
    var linje = sigte.querySelector('line');
    var prikker = sigte.querySelectorAll('circle');
    var valgt = -1;

    function naermestePunkt(klientX) {
      var kasse = svgEl.getBoundingClientRect();
      var lokalX = (klientX - kasse.left) * (B / kasse.width);
      var bedst = 0, bedstAfstand = Infinity;
      for (var k = 0; k < punkter.length; k++) {
        var a = Math.abs(xFor(punkter[k].x) - lokalX);
        if (a < bedstAfstand) { bedstAfstand = a; bedst = k; }
      }
      return bedst;
    }

    function tegnSigte(indeks, klientY) {
      if (indeks < 0 || indeks >= punkter.length) return;
      valgt = indeks;
      var pkt = punkter[indeks];
      var px = xFor(pkt.x);
      linje.setAttribute('x1', px);
      linje.setAttribute('x2', px);
      for (var k = 0; k < prikker.length; k++) {
        prikker[k].setAttribute('cx', px);
        prikker[k].setAttribute('cy', yFor(pkt.serier[k]));
      }
      sigte.style.opacity = '1';

      var html = '<span class="tip-titel">' + esc(titel(pkt.x)) + '</span>';
      for (var q = 0; q < antal; q++) {
        html += tipLinje(opt.serier[q].navn, FMT.kr(pkt.serier[q]));
      }
      if (opt.baand) {
        html += tipLinje(opt.baand.navn,
          FMT.kr(pkt.serier[opt.baand.oevre] - pkt.serier[opt.baand.nedre]));
      }

      var kasse = svgEl.getBoundingClientRect();
      var skaerm = kasse.left + px * (kasse.width / B);
      visTip(html, skaerm, klientY !== undefined ? klientY : kasse.top + 24);
    }

    function ryd() {
      sigte.style.opacity = '0';
      skjulTip();
    }

    svgEl.addEventListener('mousemove', function (e) {
      tegnSigte(naermestePunkt(e.clientX), e.clientY);
    });
    svgEl.addEventListener('mouseleave', ryd);
    svgEl.addEventListener('blur', ryd);
    svgEl.addEventListener('touchstart', function (e) {
      if (e.touches.length) tegnSigte(naermestePunkt(e.touches[0].clientX), e.touches[0].clientY);
    }, { passive: true });
    svgEl.addEventListener('touchmove', function (e) {
      if (e.touches.length) tegnSigte(naermestePunkt(e.touches[0].clientX), e.touches[0].clientY);
    }, { passive: true });

    svgEl.addEventListener('keydown', function (e) {
      var n = null;
      if (e.key === 'ArrowRight') n = Math.min(punkter.length - 1, (valgt < 0 ? -1 : valgt) + 1);
      else if (e.key === 'ArrowLeft') n = Math.max(0, (valgt < 0 ? 1 : valgt) - 1);
      else if (e.key === 'Home') n = 0;
      else if (e.key === 'End') n = punkter.length - 1;
      else if (e.key === 'Escape') { ryd(); return; }
      if (n === null) return;
      e.preventDefault();
      tegnSigte(n);
    });
  }

  return {
    husstand: husstand,
    moenter: moenter,
    hus: hus,
    vaerdier: vaerdier,
    tidslinje: tidslinje,
    skjulTip: skjulTip
  };
})();
