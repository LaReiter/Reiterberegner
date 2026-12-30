/* ============================================================================
   format.js — dansk formatering af tal, kroner, procent og promille.
   Ingen afhængigheder. Bruges af både UI og grafer.
   ========================================================================= */

var FMT = (function () {

  var kr0 = new Intl.NumberFormat('da-DK', {
    style: 'currency', currency: 'DKK',
    minimumFractionDigits: 0, maximumFractionDigits: 0
  });

  var tal0 = new Intl.NumberFormat('da-DK', { maximumFractionDigits: 0 });
  var tal1 = new Intl.NumberFormat('da-DK', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  var tal2 = new Intl.NumberFormat('da-DK', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  function taltjek(v) {
    return typeof v === 'number' && isFinite(v);
  }

  /* Negative tal skrives med et rigtigt minustegn (−), ikke en bindestreg. */
  function minus(tekst) {
    return tekst.replace(/-/g, '\u2212');
  }

  /* Og læses igen: både minustegn og bindestreg betyder minus. */
  function bindestreg(tekst) {
    return String(tekst).replace(/\u2212/g, '-');
  }

  return {

    /* 12345.67  →  "12.346 kr."  (afrundet, uden ører) */
    kr: function (v) {
      if (!taltjek(v)) return '–';
      return minus(kr0.format(Math.round(v)));
    },

    /* Som kr(), men uden valutasymbol — til tætte tabeller. */
    krRent: function (v) {
      if (!taltjek(v)) return '–';
      return minus(tal0.format(Math.round(v)));
    },

    /* Store beløb kort: 3500000 → "3,5 mio. kr." */
    krKort: function (v) {
      if (!taltjek(v)) return '–';
      var a = Math.abs(v);
      if (a >= 1000000) return tal1.format(v / 1000000) + ' mio. kr.';
      if (a >= 10000) return tal0.format(v / 1000) + '.000 kr.';
      return tal0.format(Math.round(v)) + ' kr.';
    },

    /* 0.0450 → "4,50 %" */
    pct: function (andel, decimaler) {
      if (!taltjek(andel)) return '–';
      var f = decimaler === 1 ? tal1 : tal2;
      return f.format(andel * 100) + ' %';
    },

    /* 4.5 → "4,5 %"  (input er allerede i procent) */
    pctTal: function (v) {
      if (!taltjek(v)) return '–';
      return tal1.format(v) + ' %';
    },

    /* 6.8 → "6,8 ‰" */
    promille: function (v) {
      if (!taltjek(v)) return '–';
      return tal1.format(v) + ' ‰';
    },

    /* Fortegn foran: +1.234 kr. / −1.234 kr. (rigtigt minustegn) */
    krFortegn: function (v) {
      if (!taltjek(v)) return '–';
      var r = Math.round(v);
      if (r === 0) return '0 kr.';
      return (r > 0 ? '+' : '−') + tal0.format(Math.abs(r)) + ' kr.';
    },

    tal: function (v, decimaler) {
      if (!taltjek(v)) return '–';
      if (decimaler === 2) return tal2.format(v);
      if (decimaler === 1) return tal1.format(v);
      return tal0.format(v);
    },

    /* "3.500.000" eller "3500000" → 3500000. Tåler mellemrum, punktummer,
       komma som decimaltegn, kr., % og tomme felter.                       */
    parse: function (tekst) {
      if (typeof tekst === 'number') return tekst;
      if (tekst === null || tekst === undefined) return 0;
      var s = bindestreg(tekst)
        .replace(/\s| /g, '')
        .replace(/kr\.?|%|‰/gi, '')
        .replace(/\./g, '')
        .replace(/,/g, '.');
      var v = parseFloat(s);
      return isFinite(v) ? v : 0;
    },

    /* Som parse(), men til felter hvor tallet er en decimal og ikke et beløb:
       renter, promiller og procentsatser.

       I beløbsfelter er punktum et tusindskilletegn — "3.500" er tre tusind
       fem hundrede. Men i et rentefelt betyder "5.5" fem og en halv procent,
       og parse() ville læse det som 55. Her tolkes derfor ét punktum med
       højst to cifre efter sig som decimaltegn. Skriver man "4,5" med komma,
       virker det som før.                                                   */
    parseDecimal: function (tekst) {
      if (typeof tekst === 'number') return tekst;
      if (tekst === null || tekst === undefined) return 0;
      var s = bindestreg(tekst)
        .replace(/[\s ]/g, '')
        .replace(/kr\.?|%|‰/gi, '');

      if (s.indexOf(',') >= 0) {
        /* Komma er decimaltegnet; punktummer er tusindskilletegn. */
        s = s.replace(/\./g, '').replace(/,/g, '.');
      } else if (!/^-?\d+\.\d{1,2}$/.test(s)) {
        /* Ikke et decimaltal med punktum — så er punktummer skilletegn. */
        s = s.replace(/\./g, '');
      }

      var v = parseFloat(s);
      return isFinite(v) ? v : 0;
    },

    /* Måned nummer 1 → "år 1", 121 → "år 11" */
    aarForMaaned: function (md) {
      return 'år ' + Math.floor((md - 1) / 12 + 1);
    }
  };
})();
