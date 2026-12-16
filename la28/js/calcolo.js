// Calcolo di PB, SB stagionali e posizione nel ranking mondiale per la pagina di monitoraggio.
// Dati: JSON dell'archivio unico (exec?p=dati&vista=monitoraggio) + liste WPA salvate (ranking-wpa-2025.json).
(function (glob) {
  'use strict';
  // impostazioni della pagina (index.html): evento di riferimento, stagioni da mostrare
  var CONFIG = (typeof window !== 'undefined' && window.CONFIG_MONITORAGGIO) || { evento: 'TAS27', stagioni: [2025, 2026, 2027] };
  var STAGIONI = CONFIG.stagioni;

  function eTempo(spec) { return /\d\s*m$/.test(spec) || /km|maratona/i.test(spec); }
  function num(v) { if (v == null || v === '') return null; var n = parseFloat(String(v).replace(',', '.')); return isNaN(n) ? null : n; }
  function anno(t) { var m = String(t || '').match(/(\d{4})$/); return m ? +m[1] : null; }
  function dataOrd(t) { var m = String(t || '').match(/^(\d{2})\/(\d{2})\/(\d{4})$/); return m ? m[3] + m[2] + m[1] : ''; }
  function normNome(s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z ]/g, '').trim(); }

  // "11"98 (2018)", "1'02"34", "5.02 (2021)" -> numero in secondi o metri
  function daTesto(m) {
    if (!m) return null;
    var s = String(m).replace(/\s*\(.*$/, '').trim(), x;
    if ((x = s.match(/^(\d+)'(\d{1,2})"(\d{1,2})$/))) return +x[1] * 60 + +x[2] + +x[3] / 100;
    if ((x = s.match(/^(\d+)"(\d{1,2})$/))) return +x[1] + +x[2] / 100;
    if ((x = s.match(/^(\d+):(\d{1,2})[.,](\d{1,2})$/))) return +x[1] * 60 + +x[2] + +x[3] / 100;
    return num(s);
  }
  // numero -> testo nel formato dell'archivio
  function testo(n, spec) {
    if (n == null) return '';
    if (!eTempo(spec)) return n.toFixed(2);
    var c = Math.round(n * 100), min = Math.floor(c / 6000), sec = Math.floor((c % 6000) / 100), cen = c % 100;
    var cc = (cen < 10 ? '0' : '') + cen;
    return min ? min + "'" + (sec < 10 ? '0' : '') + sec + '"' + cc : sec + '"' + cc;
  }
  function annoEccezione(t) { var m = String(t || '').match(/vale il (\d{4})/i); return m ? +m[1] : null; }

  function codiceLista(url) {
    var m = String(url || '').match(/list\/(\d+)\/gender\/(\w)\/evt\/([^/]+)\/class\/(\w+)\/location\/(\w+)/);
    return m ? m.slice(1).join('/') : null;
  }
  function classeDaLink(url) { var c = codiceLista(url); return c ? c.split('/')[3].toUpperCase() : ''; }

  // Posizione che avrebbe "valore" nella lista mondiale (unione delle liste indicate),
  // tolta la riga dell'atleta stesso. n = atleti in lista, lui compreso.
  function posizione(valore, spec, codici, liste, cognome) {
    var altri = [], tutti = [], trovata = false, inLista = false, cog = normNome(cognome);
    codici.forEach(function (c) {
      var l = liste[c]; if (!l) return; trovata = true;
      var se = {}; (l.ita || []).forEach(function (x) { if (cog && normNome(x[1]).indexOf(cog) === 0) { se[x[0]] = true; inLista = true; } });
      l.m.forEach(function (v, i) { tutti.push(v); if (!se[i]) altri.push(v); });
    });
    if (!trovata) return null;
    var t = eTempo(spec);
    tutti.sort(function (a, b) { return t ? a - b : b - a; });
    // primo = miglior marca della lista così com'è pubblicata (anche se è dell'atleta stesso)
    var res = { primo: tutti.length ? tutti[0] : null, inLista: inLista, n: altri.length + 1, r: null, p: null };
    if (valore != null) {
      res.r = 1 + altri.filter(function (x) { return t ? x < valore : x > valore; }).length;
      res.p = res.n > 1 ? (res.n - res.r) / (res.n - 1) : 1;
    }
    return res;
  }

  function calcola(dati, rank, oggi, riserva) {
    var C = {}; dati.colonneRisultati.forEach(function (k, i) { C[k] = i; });
    var liste = (rank && rank.liste) || {};
    var annoOggi = (oggi || new Date()).getFullYear();
    var stagione = Math.min(Math.max(annoOggi, STAGIONI[0]), STAGIONI[STAGIONI.length - 1]);
    var man = dati.manifestazioni || {};
    var oggiOrd = (function (d) { var m = d.getMonth() + 1, g = d.getDate(); return '' + d.getFullYear() + (m < 10 ? '0' : '') + m + (g < 10 ? '0' : '') + g; })(oggi || new Date());

    // finestre di qualificazione dalla scheda Eventi: "... dal 01/01/2026 al 16/05/2027"
    var finestre = (dati.eventi || []).map(function (e) {
      var d = String(e.finestra || '').match(/(\d{2}\/\d{2}\/\d{4})\D+(\d{2}\/\d{2}\/\d{4})/);
      return { id: e.id, nome: e.nome, dal: d ? d[1] : '', al: d ? d[2] : '', da: d ? dataOrd(d[1]) : '', a: d ? dataOrd(d[2]) : '' };
    }).filter(function (f) { return f.da && f.a; });
    // finestra dell'evento di riferimento della pagina (CONFIG.evento)
    function finestraDi(evRiga) {
      if (evRiga.indexOf(CONFIG.evento) < 0) return null;
      return finestre.filter(function (f) { return f.id === CONFIG.evento; })[0] || null;
    }

    // campi nuovi (link 3-4, PB storico, note) presi dalla copia di riserva se il server non li manda ancora
    var extra = {};
    if (riserva && riserva.monitoraggio) riserva.monitoraggio.forEach(function (m) { extra[m.id + '|' + m.specialita + '|' + m.evento] = m; });

    var perChiave = {};
    dati.risultati.forEach(function (r) {
      if (!r[C.valido]) return;
      var n = num(r[C.num]); if (n == null) return;
      var k = r[C.idAtleta] + '|' + r[C.specialita];
      var mm = man[r[C.idMan]] || [];
      (perChiave[k] = perChiave[k] || []).push({ n: n, testo: r[C.risultato], data: r[C.data], anno: anno(r[C.data]), vento: r[C.vento],
        gara: mm[0] || '', luogo: mm[3] || '', link: r[C.link] || mm[5] || '', classe: r[C.classe] });
    });
    function migliore(lista, spec) {
      var t = eTempo(spec);
      return lista.slice().sort(function (a, b) { return (t ? a.n - b.n : b.n - a.n) || (dataOrd(a.data) < dataOrd(b.data) ? -1 : 1); })[0] || null;
    }
    function meglio(a, b, spec) { if (!a) return false; if (!b) return true; return eTempo(spec) ? a.n < b.n : a.n > b.n; }

    // MES dell'evento della pagina: [evento, sesso, specialità, gara, classi ammesse, MES]
    var tabMes = (dati.mes || []).filter(function (m) { return m[0] === CONFIG.evento; }).map(function (m) {
      return { sesso: m[1], spec: m[2], gara: m[3], classi: String(m[4]).split(/[,\s]+/).map(function (c) { return (c.match(/\d+/) || [''])[0]; }), testo: m[5], n: daTesto(m[5]) };
    });
    function trovaMes(sesso, spec, classi) {
      var nn = String(classi || '').split(/[\/,\s]+/).map(function (c) { return (c.match(/\d+/) || [''])[0]; }).filter(Boolean);
      for (var i = 0; i < nn.length; i++) {
        var t = tabMes.filter(function (m) { return m.sesso === sesso && m.spec === spec && m.classi.indexOf(nn[i]) >= 0; })[0];
        if (t) return t;
      }
      return null;
    }

    var righe = {}, ordine = [];
    dati.monitoraggio.forEach(function (m0) {
      var x = extra[m0.id + '|' + m0.specialita + '|' + m0.evento] || {};
      var m = {
        id: m0.id, specialita: m0.specialita, classe: m0.classe, evento: m0.evento, eccezioniSB: m0.eccezioniSB,
        link: m0.link || x.link || [m0.link1, m0.link2].filter(Boolean),
        pbStorico: m0.pbStorico != null ? m0.pbStorico : x.pbStorico,
        note: m0.note != null ? m0.note : x.note
      };
      var k = m.id + '|' + m.specialita, r = righe[k];
      if (!r) {
        var a = dati.atleti[m.id] || [m.id, '', '', ''];
        r = righe[k] = { id: m.id, nome: a[0], anno: a[1] ? +a[1] : null, sesso: a[2], classeAtleta: a[3], specialita: m.specialita,
          classe: m.classe, eventi: [], link: [], note: [], eccezione: '', fuori: [] };
        ordine.push(k);
      }
      if (r.eventi.indexOf(m.evento) < 0) r.eventi.push(m.evento);
      (m.link || []).forEach(function (l) { if (l && r.link.indexOf(l) < 0) r.link.push(l); });
      if (m.note && r.note.indexOf(m.note) < 0) r.note.push(m.note);
      if (m.eccezioniSB) r.eccezione = m.eccezioniSB;
      // risultati fuori archivio (colonna "Risultati fuori archivio"): "17.32 Padova (2014)", più valori separati da " | "
      if (m.pbStorico && !r.fuori.length) String(m.pbStorico).split('|').forEach(function (t) {
        t = t.trim(); if (!t) return;
        var y = t.match(/\((\d{4})\)/), marca = t.split(/\s+/)[0], n = daTesto(marca);
        var luogo = t.slice(marca.length).replace(/\(.*$/, '').trim();
        if (n != null) r.fuori.push({ n: n, testo: marca, luogo: luogo, anno: y ? +y[1] : null, data: '', storico: true });
      });
    });

    return ordine.filter(function (k) { return righe[k].eventi.indexOf(CONFIG.evento) >= 0; }).map(function (k) {
      var r = righe[k], lista = (perChiave[k] || []).concat(r.fuori);
      var parti = String(r.nome).split(' '), cognome = parti.filter(function (p) { return p === p.toUpperCase(); }).join(' ') || parti[0];
      r.cognomeMaiuscolo = cognome;
      cognome = cognome.toLowerCase().replace(/(^|[\s'-])(\S)/g, function (m, a, b) { return a + b.toUpperCase(); });
      r.cognome = cognome; r.nomeProprio = parti.slice(cognome.split(' ').length).join(' ');
      r.nRisultati = lista.length;
      r.pbArchivio = migliore(lista, r.specialita); // comprende i risultati fuori archivio
      r.pb = r.pbArchivio;
      r.sb = {};
      STAGIONI.forEach(function (y) { r.sb[y] = migliore(lista.filter(function (x) { return x.anno === y; }), r.specialita); });
      r.stagione = stagione;
      r.finestra = finestraDi(r.eventi);
      if (r.finestra) {
        var dentro = lista.filter(function (x) {
          if (!x.data) return x.anno && (x.anno + '0101') >= r.finestra.da && (x.anno + '1231') <= r.finestra.a;
          var o = dataOrd(x.data); return o >= r.finestra.da && o <= r.finestra.a;
        });
        r.sbCorrente = migliore(dentro, r.specialita);
      } else r.sbCorrente = r.sb[stagione];
      var ye = annoEccezione(r.eccezione);
      if (ye) {
        var e = migliore(lista.filter(function (x) { return x.anno === ye; }), r.specialita);
        if (meglio(e, r.sbCorrente, r.specialita)) { r.sbCorrente = e; r.sbDaEccezione = true; }
      }
      var codici = r.link.map(codiceLista).filter(Boolean);
      r.gruppo = r.link.length > 1 ? r.link.map(classeDaLink).join('/') : '';
      var p = posizione(null, r.specialita, codici, liste, cognome);
      r.mondo = p ? { primo: p.primo, n: p.n, inLista: p.inLista } : null;
      r.rankSB = r.sbCorrente ? posizione(r.sbCorrente.n, r.specialita, codici, liste, cognome) : null;
      r.rankPB = r.pb ? posizione(r.pb.n, r.specialita, codici, liste, cognome) : null;
      r.la28 = r.eventi.indexOf('LA28') >= 0;
      r.mes = trovaMes(r.sesso, r.specialita, r.classe + '/' + (r.classeAtleta || ''));
      if (r.mes && r.mes.n && r.sbCorrente) r.pctMes = eTempo(r.specialita) ? r.mes.n / r.sbCorrente.n * 100 : r.sbCorrente.n / r.mes.n * 100;
      r.giovanile = r.anno ? (CONFIG.annoEvento || CONFIG.stagioni[CONFIG.stagioni.length - 1]) - r.anno <= 22 : false;
      // controllo di plausibilità: una marca molto migliore del n. 1 mondiale va verificata
      r.daVerificare = [];
      var verificato = r.note.some(function (t) { return /verificat/i.test(t); });
      [['SB', r.sbCorrente], ['PB', r.pb]].forEach(function (z) {
        if (verificato || !z[1] || z[1].storico || !r.mondo || r.mondo.primo == null || r.mondo.inLista) return;
        var rapporto = eTempo(r.specialita) ? r.mondo.primo / z[1].n : z[1].n / r.mondo.primo;
        if (rapporto > 1.05) r.daVerificare.push(z[0] + ' ' + z[1].testo + ' molto migliore del n. 1 mondiale: controllare');
      });
      return r;
    });
  }

  glob.CalcoloMonitoraggio = { calcola: calcola, eTempo: eTempo, testo: testo, daTesto: daTesto, posizione: posizione, codiceLista: codiceLista, STAGIONI: STAGIONI, CONFIG: CONFIG };
})(typeof window !== 'undefined' ? window : global);
