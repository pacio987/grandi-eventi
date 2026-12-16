// Pagina di monitoraggio Tashkent 2027 / LA28: legge l'archivio unico e disegna le schede.
(function () {
  'use strict';
  var URL_DATI = 'https://script.google.com/macros/s/AKfycbxVwnzo-EBqHz3-ewydbLcv3H0gSx8UgqMK9Ora1BZufA3v58sn9DY_5AN5Lv0di-BZ8Q/exec?p=dati&vista=monitoraggio';
  var CHIAVE_CACHE = 'monitoraggio-dati-v1';
  var C = window.CalcoloMonitoraggio;
  var righe = [], atleti = [], eventi = [];

  function esc(s) { return s == null ? '' : String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function getJSON(url) { return fetch(url, { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); }

  function caricaDati() {
    try {
      var c = JSON.parse(sessionStorage.getItem(CHIAVE_CACHE) || 'null');
      if (c && Date.now() - c.t < 10 * 60 * 1000) return Promise.resolve({ dati: c.d, riserva: false });
    } catch (e) { /* sessionStorage non disponibile */ }
    return getJSON(URL_DATI).then(function (d) {
      if (!d || !d.monitoraggio) throw new Error('risposta senza monitoraggio');
      try { sessionStorage.setItem(CHIAVE_CACHE, JSON.stringify({ t: Date.now(), d: d })); } catch (e) { /* troppo grande o non disponibile */ }
      return { dati: d, riserva: false };
    }).catch(function () {
      return getJSON('dati-riserva.json').then(function (d) { return { dati: d, riserva: true }; });
    });
  }

  // anno a cui si riferisce l'età: quello dell'evento (ultima stagione monitorata)
  var CFG = window.CONFIG_MONITORAGGIO || {};
  var ANNO_RIF = CFG.annoEvento || (CFG.stagioni && CFG.stagioni[CFG.stagioni.length - 1]) || 2027;
  function etichettaClasse(r) { return r.gruppo || r.classe || r.classeAtleta; }
  function eCorsa(r) { return C.eTempo(r.specialita); }
  function fmtRank(p) { return p && p.r != null ? p.r + '°/' + p.n : null; }
  function pct(p) { return p == null ? '' : Math.round(p * 100) + '%'; }
  function margine(r, val) {
    if (!r.mondo || r.mondo.primo == null || val == null || !val) return null;
    return eCorsa(r) ? r.mondo.primo / val * 100 : val / r.mondo.primo * 100;
  }
  // riga "MES 11"60 · 98,3%" sotto il valore principale, se la pagina la chiede (CONFIG.mostraMes)
  function conMes(r, html) {
    if (!C.CONFIG.mostraMes) return html;
    var t = r.mes ? '<div class="mesline">MES ' + esc(r.mes.testo) + (r.pctMes != null ? ' · <b' + (r.pctMes >= 100 ? ' class="ok"' : '') + '>' + r.pctMes.toFixed(1).replace('.', ',') + '%</b>' : '') + '</div>'
      : '<div class="mesline">gara non in programma</div>';
    return html.replace(/<\/div>$/, t + '</div>');
  }
  function sigla(f) { var m = String(f.id).match(/(\d{2})$/); return 'MES' + (m ? m[1] : ''); }
  function nomeBreve(n) { return String(n || '').replace(/^(Mondiali( WPA)?|Paralimpiadi|Campionati)\s+/i, ''); }
  function annoBreve(y) { return y ? "('" + String(y).slice(2) + ')' : ''; }

  function blocco(r, ris, pos, titolo) {
    if (!ris) return '<div class="metric"><span class="capt">' + esc(titolo) + '</span><span class="none">nessun risultato</span></div>';
    var top8 = pos && pos.r != null && pos.r <= 8;
    var mk = esc(ris.testo);
    var marca = ris.link ? '<a class="mk" href="' + esc(ris.link) + '" target="_blank" rel="noopener" title="Apri i risultati della gara">' + mk + '</a>' : '<span class="mk">' + mk + '</span>';
    var out = '<div class="metric"><span class="capt">' + esc(titolo) + '</span><span class="markline">' + marca;
    var rt = fmtRank(pos);
    if (rt) out += '<span class="rk' + (top8 ? ' top8' : '') + '">' + rt + (pos.p != null ? ' · ' + pct(pos.p) : '') + '</span>';
    out += '</span>';
    if (pos && pos.r != null) out += '<div class="gauge' + (top8 ? ' top8' : '') + '"><div class="fill" style="width:' + Math.max(4, Math.round((pos.p || 0) * 100)) + '%"></div></div>';
    if (ris.storico) out += '<div class="storico">' + esc(ris.luogo ? ris.luogo + ' ' : '') + (ris.anno ? '(' + ris.anno + ')' : '') + '</div>';
    else if (ris.data) out += '<div class="dove">' + esc(ris.data) + (ris.luogo ? ' · ' + esc(ris.luogo) : '') + (ris.vento ? ' · v. ' + esc(ris.vento) : '') + '</div>';
    if (r.la28 && (!pos || pos.r == null || pos.r > 5)) {
      var m = margine(r, ris.n);
      if (m != null) out += '<div class="margin">Margine risultato: <b>' + m.toFixed(1) + '%</b></div>';
    }
    return out + '</div>';
  }

  function stagioni(r) {
    var out = '<div class="seasons"><span class="capt">Stagioni</span>';
    C.STAGIONI.forEach(function (y) {
      var s = r.sb[y];
      out += '<div class="s' + (y === r.stagione ? ' corrente' : '') + '"><span class="y">' + y + '</span><span class="v' + (s ? '' : ' vuoto') + '">' + (s ? esc(s.testo) : '—') + '</span></div>';
    });
    return out + '</div>';
  }

  function rigaGara(r) {
    var b = '<span class="badge-cls">' + esc(etichettaClasse(r)) + '</span>';
    if (r.la28 && C.CONFIG.badgeLA28 !== false) b += '<span class="badge-la28">LA28</span>';
    if (r.note.length || r.sbDaEccezione) {
      var t = r.note.slice(); if (r.sbDaEccezione) t.push('SB: ' + r.eccezione);
      b += '<span class="badge-warn" title="' + esc(t.join(' · ')) + '">⚠ nota</span>';
    }
    if (r.daVerificare.length) b += '<span class="badge-chk" title="' + esc(r.daVerificare.join(' · ')) + '">da verificare</span>';
    var sbTitolo = (r.finestra ? sigla(r.finestra) : 'SB ' + r.stagione) + (r.sbDaEccezione && r.sbCorrente ? ' — vale il ' + r.sbCorrente.anno : '');
    var sbRis = r.sbCorrente;
    if (r.sbDaEccezione && sbRis) sbRis = Object.assign({}, sbRis, { testo: sbRis.testo + ' ' + annoBreve(sbRis.anno) });
    var links = '<div class="links">';
    r.link.forEach(function (l, i) {
      links += '<a href="' + esc(l) + '" target="_blank" rel="noopener" title="Ranking mondiale WPA ' + esc(l.match(/class\/(\w+)/) ? l.match(/class\/(\w+)/)[1].toUpperCase() : '') + '">🔗' + (i ? ['', '²', '³', '⁴'][i] || '' : '') + '</a>';
    });
    links += '</div>';
    return '<div class="event-row"><div class="ev-name"><span class="gara">' + esc(r.specialita) + '</span><span class="badges">' + b + '</span></div>'
      + conMes(r, blocco(r, sbRis, r.rankSB, sbTitolo)) + blocco(r, r.pb, r.rankPB, 'PB') + stagioni(r) + links + '</div>';
  }

  function filtri() {
    return {
      q: document.getElementById('fSearch').value.trim().toLowerCase(),
      cat: document.getElementById('fCat').value,
      sex: document.getElementById('fSex').value,
      la28: document.getElementById('fLA28').checked,
      giov: document.getElementById('fGiov').checked,
      sort: document.getElementById('fSort').value
    };
  }

  function render() {
    var f = filtri();
    var rows = atleti.map(function (a) {
      return { a: a, evs: a.righe.filter(function (r) {
        if (f.cat === 'T' && !eCorsa(r)) return false;
        if (f.cat === 'F' && eCorsa(r)) return false;
        if (f.la28 && !r.la28) return false;
        return true;
      }) };
    }).filter(function (x) {
      if (!x.evs.length) return false;
      if (f.sex !== 'all' && x.a.sesso !== f.sex) return false;
      if (f.giov && !x.a.giovanile) return false;
      if (f.q && x.a.nome.toLowerCase().indexOf(f.q) < 0) return false;
      return true;
    });
    rows.forEach(function (x) {
      x.best = Infinity; x.bestP = -1;
      x.evs.forEach(function (r) {
        var p = r.rankSB && r.rankSB.r != null ? r.rankSB : r.rankPB;
        if (p && p.r != null && (p.r < x.best || (p.r === x.best && p.p > x.bestP))) { x.best = p.r; x.bestP = p.p; }
      });
    });
    if (f.sort === 'qualifica') rows.sort(function (x, y) { return (x.best - y.best) || (y.bestP - x.bestP) || x.a.nome.localeCompare(y.a.nome); });
    else rows.sort(function (x, y) { return x.a.nome.localeCompare(y.a.nome); });

    document.getElementById('countLine').textContent = rows.length + (rows.length === 1 ? ' atleta' : ' atleti') + ' su ' + atleti.length + ' monitorati';
    var list = document.getElementById('athleteList');
    document.getElementById('emptyState').style.display = rows.length ? 'none' : 'block';
    list.innerHTML = rows.map(function (x) {
      var a = x.a, eta = a.anno ? ANNO_RIF - a.anno : null;
      var classi = [];
      x.evs.forEach(function (r) { var c = r.classe || a.classeAtleta; if (classi.indexOf(c) < 0) classi.push(c); });
      var h = '<div class="athlete"><div class="athlete-head"><div class="name">' + esc(a.cognome) + ' <span class="nome">' + esc(a.nomeProprio) + '</span></div>'
        + '<span class="meta-chip">' + (a.sesso === 'F' ? 'Donne' : 'Uomini') + (a.anno ? ' · classe ' + a.anno + ' (' + eta + ' anni nel ' + ANNO_RIF + ')' : '') + '</span>';
      classi.forEach(function (c) { h += '<span class="meta-chip">' + esc(c) + '</span>'; });
      if (a.giovanile) h += '<span class="meta-chip giov">giovanile</span>';
      return h + '</div>' + x.evs.map(rigaGara).join('') + '</div>';
    }).join('');
  }

  function inTop8(r) { var p = r.rankSB; return p && p.r != null && p.r <= 8 && p.n >= 11 && p.p > 0.5; }

  function renderStatistiche() {
    var top = {};
    righe.forEach(function (r) { if (inTop8(r)) top[r.id] = true; });
    var stats = [[atleti.length, 'Atleti monitorati'], [righe.length, 'Specialità seguite'],
      C.CONFIG.mostraMes ? [righe.filter(function (r) { return r.pctMes >= 100; }).length, 'Specialità con MES già raggiunto'] : [righe.filter(function (r) { return r.la28; }).length, 'Specialità nel programma LA28'],
      [Object.keys(top).length, 'Atleti già in zona Top 8']];
    document.getElementById('statStrip').innerHTML = stats.map(function (s) { return '<div class="stat"><div class="num">' + s[0] + '</div><div class="lbl">' + s[1] + '</div></div>'; }).join('');
    var items = righe.filter(inTop8).sort(function (x, y) { return (y.rankSB.p - x.rankSB.p) || (y.rankSB.n - x.rankSB.n) || (x.rankSB.r - y.rankSB.r); });
    var el = document.getElementById('qualScroll');
    el.innerHTML = items.length ? items.map(function (r) {
      return '<div class="qual-chip"><div class="who">' + esc(r.cognome) + ' ' + esc(r.nomeProprio) + '</div><div class="what">' + esc(r.specialita) + ' · ' + esc(etichettaClasse(r)) + (r.la28 && C.CONFIG.badgeLA28 !== false ? ' <span class="badge-la28">LA28</span>' : '') + '</div>'
        + '<div class="mark">' + esc(r.sbCorrente.testo) + '</div><div class="rk">' + fmtRank(r.rankSB) + ' · ' + pct(r.rankSB.p) + '</div></div>';
    }).join('') : '<p style="font-size:13px;color:#7A6535;">Nessuna specialità in top 8 con il miglior risultato nella finestra di qualificazione.</p>';
  }

  function renderEventi(dati, rank, riserva) {
    document.getElementById('eventiInfo').innerHTML = (dati.eventi || []).filter(function (e) { return C.CONFIG.evento !== 'LA28' || e.id === 'LA28'; }).map(function (e) {
      return '<span><b>' + esc(e.nome) + '</b>' + (e.date ? ' · ' + esc(e.date) : '') + (e.finestra ? ' · ' + esc(e.finestra) : '') + (e.criteri ? ' · <a href="' + esc(e.criteri) + '" target="_blank" rel="noopener">criteri</a>' : '') + '</span>';
    }).join('');
    var st = document.getElementById('stato');
    st.textContent = (riserva ? 'Archivio non raggiungibile: copia di riserva del ' : 'Dati dell\'archivio aggiornati al ') + (dati.generato || '?');
    st.className = 'stato' + (riserva ? ' riserva' : '');
    var fin = {}; righe.forEach(function (r) { if (r.finestra) fin[r.finestra.id] = r.finestra; });
    var testoFin = Object.keys(fin).map(function (k) { return sigla(fin[k]) + ' = ' + nomeBreve(fin[k].nome) + ', dal ' + fin[k].dal + ' al ' + fin[k].al; }).join('; ');
    document.getElementById('fonti').textContent = 'Ranking WPA 2025 scaricata il ' + (rank.scaricato || '?') + '.' + (testoFin ? ' Finestra di qualificazione usata per il valore principale: ' + testoFin + '.' : '');
  }

  Promise.all([caricaDati(), getJSON('ranking-wpa-2025.json')]).then(function (res) {
    // se il pannello installato non manda ancora link 3-4, PB storici e note, li prende dalla copia di riserva
    // pannello non aggiornato: mancano i campi nuovi o i MES, che si prendono dalla copia di riserva
    var vecchio = !res[0].riserva && res[0].dati.monitoraggio.length && (res[0].dati.monitoraggio[0].pbStorico === undefined || (C.CONFIG.mostraMes && !res[0].dati.mes));
    return (vecchio ? getJSON('dati-riserva.json').catch(function () { return null; }) : Promise.resolve(null)).then(function (ris) { return res.concat([ris]); });
  }).then(function (res) {
    var dati = res[0].dati, rank = res[1];
    if (!dati.mes && res[2] && res[2].mes) dati.mes = res[2].mes;
    righe = C.calcola(dati, rank, new Date(), res[2]);
    var perAtleta = {};
    righe.forEach(function (r) {
      var a = perAtleta[r.id];
      if (!a) { a = perAtleta[r.id] = { id: r.id, nome: r.nome, cognome: r.cognome, nomeProprio: r.nomeProprio, sesso: r.sesso, anno: r.anno, giovanile: r.giovanile, classeAtleta: r.classeAtleta, righe: [] }; atleti.push(a); }
      a.righe.push(r);
    });
    renderEventi(dati, rank, res[0].riserva);
    renderStatistiche();
    render();
  }).catch(function (e) {
    document.getElementById('stato').textContent = 'Impossibile caricare i dati (' + e.message + ').';
  });

  ['fSearch', 'fCat', 'fSex', 'fLA28', 'fGiov', 'fSort'].forEach(function (id) {
    var el = document.getElementById(id);
    el.addEventListener('input', render); el.addEventListener('change', render);
  });
})();
