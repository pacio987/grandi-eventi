// Pagina "Programma provvisorio" di Tashkent 2027: incrocia il programma WPA (programma.json)
// con gli atleti e le specialità del monitoraggio TAS27 dell'archivio.
(function () {
  'use strict';
  var URL_DATI = 'https://script.google.com/macros/s/AKfycbxVwnzo-EBqHz3-ewydbLcv3H0gSx8UgqMK9Ora1BZufA3v58sn9DY_5AN5Lv0di-BZ8Q/exec?p=dati&vista=monitoraggio';
  var EVENTO = 'TAS27';
  function getJSON(u) { return fetch(u, { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  var NOMI_WPA = { peso: 'Shot Put', disco: 'Discus Throw', giavellotto: 'Javelin Throw', lungo: 'Long Jump', alto: 'High Jump', triplo: 'Triple Jump', clava: 'Club Throw' };
  var NOMI_IT = { 'Shot Put': 'peso', 'Discus Throw': 'disco', 'Javelin Throw': 'giavellotto', 'Long Jump': 'lungo', 'High Jump': 'alto', 'Triple Jump': 'triplo', 'Club Throw': 'clava' };
  var GIORNI = ['dom', 'lun', 'mar', 'mer', 'gio', 'ven', 'sab'];

  function baseWpa(spec) { var m = /^(\d+) m$/.exec(spec); return m ? m[1] + 'm' : NOMI_WPA[spec]; }
  function nomeGara(ev) {
    var m = /^(.*) ([TF]\d+)$/.exec(ev); if (!m) return ev;
    var b = /^\d+m$/.test(m[1]) ? m[1].replace('m', ' m') : (NOMI_IT[m[1]] || m[1]);
    return b + ' ' + m[2];
  }
  function turno(e) {
    var n = e.serie > 1 ? ' <small>(' + e.serie + ' serie)</small>' : '';
    if (e.round === 'Round 1') return 'Batterie' + n;
    if (e.round === 'S-Finals') return 'Semifinali' + n;
    if (e.round === 'Qualifying') return 'Qualificazione';
    if (e.round === 'Final') return 'Finale';
    return esc(e.round) + n;
  }
  function giorno(e) { var d = new Date(e.data + 'T12:00:00'); return GIORNI[d.getDay()] + ' ' + d.getDate() + ' giugno'; }
  function sessione(e) {
    var mat = /^09/.test(e.orario);
    return '<span class="sess ' + (mat ? 'mat' : 'ser') + '">' + (mat ? 'mattina' : 'sera') + '</span>' + esc(e.orario) + ' · sessione ' + e.sessione;
  }
  function nomeSito(n) { var p = String(n).split(' '); var i = 0; while (i < p.length && p[i] === p[i].toUpperCase()) i++; var c = p.slice(0, i).join(' '), nn = p.slice(i).join(' '); return { cognome: c.toLowerCase().replace(/(^|[\s'-])(\S)/g, function (m, a, b) { return a + b.toUpperCase(); }), nome: nn }; }

  var C = window.CalcoloMonitoraggio;
  var stato = document.getElementById('stato');
  var riserva = false;
  function caricaDati() {
    try {
      var c = JSON.parse(sessionStorage.getItem('monitoraggio-dati-v1') || 'null');
      if (c && Date.now() - c.t < 10 * 60 * 1000) return Promise.resolve(c.d);
    } catch (e) { /* sessionStorage non disponibile */ }
    return getJSON(URL_DATI).then(function (d) {
      if (!d || !d.monitoraggio || !d.atleti) throw new Error('risposta incompleta');
      try { sessionStorage.setItem('monitoraggio-dati-v1', JSON.stringify({ t: Date.now(), d: d })); } catch (e) { /* troppo grande */ }
      return d;
    }).catch(function () { riserva = true; return getJSON('dati-riserva.json'); });
  }
  Promise.all([getJSON('programma.json'), caricaDati(), getJSON('ranking-wpa-2025.json'), getJSON('dati-riserva.json').catch(function () { return null; })])
    .then(function (res) {
      var dati = res[1];
      if (!dati.mes && res[3] && res[3].mes) dati.mes = res[3].mes; // pannello senza MES: li prende dalla copia di riserva
      avvia(res[0], dati, C.calcola(dati, res[2], new Date(), res[3]));
    })
    .catch(function (e) { stato.textContent = 'Dati non disponibili (' + e.message + ').'; });

  function avvia(P, dati, righe) {
    var eventi = P.eventi;
    // atleti monitorati e loro specialità, con le gare del programma che li riguardano
    var esclusi = (window.CONFIG_MONITORAGGIO || {}).esclusiProgramma || [];
    var perAtleta = {};
    righe.forEach(function (r) {
      if (esclusi.indexOf(r.id) >= 0) return;
      var x = perAtleta[r.id] || (perAtleta[r.id] = { id: r.id, nome: r.nome, sesso: r.sesso, specs: [] });
      var classi = String(r.classe).match(/[TF]\d+/g) || [];
      var base = baseWpa(r.specialita);
      var turni = eventi.filter(function (e) {
        var mm = /^(.*) [TF]\d+$/.exec(e.evento);
        return e.sesso === r.sesso && mm && mm[1] === base && classi.some(function (c) { return e.classi.indexOf(c) >= 0; });
      });
      // le specialità che a Tashkent non si disputano per la classe dell'atleta non compaiono
      if (turni.length) x.specs.push({ spec: r.specialita, classe: r.classe, turni: turni, mes: r.mes, sb: r.sbCorrente, ok: r.pctMes != null && r.pctMes >= 100 });
    });
    var atleti = Object.keys(perAtleta).map(function (k) { return perAtleta[k]; }).filter(function (a) { return a.specs.length; })
      .sort(function (p, q) { return p.nome.localeCompare(q.nome, 'it'); });

    var conMin = atleti.filter(function (a) { return a.specs.some(function (s) { return s.ok; }); });
    var nOk = 0, giorniOk = {};
    atleti.forEach(function (a) { a.specs.forEach(function (s) { if (s.ok) { nOk++; s.turni.forEach(function (e) { giorniOk[e.giorno] = 1; }); } }); });
    stato.textContent = P.versione + (riserva ? ' · atleti dalla copia di riserva del ' : ' · atleti e risultati dall\'archivio aggiornato al ') + (dati.generato || '?');
    if (riserva) stato.classList.add('riserva');
    document.getElementById('statStrip').innerHTML =
      '<div class="stat"><div class="num">' + conMin.length + '</div><div class="lbl">atleti con il minimo</div></div>' +
      '<div class="stat"><div class="num">' + nOk + '</div><div class="lbl">specialità con il minimo</div></div>' +
      '<div class="stat"><div class="num">' + Object.keys(giorniOk).length + '/9</div><div class="lbl">giorni con azzurri qualificati in gara</div></div>' +
      '<div class="stat"><div class="num">' + atleti.length + '</div><div class="lbl">atleti monitorati in programma</div></div>';

    var vista = 'atleti';
    var fS = document.getElementById('fSearch'), fX = document.getElementById('fSex');
    var fMin = document.getElementById('fMinimo');
    function filtra() {
      var q = fS.value.trim().toLowerCase(), sx = fX.value, solo = fMin.checked;
      return atleti.map(function (a) {
        return { id: a.id, nome: a.nome, sesso: a.sesso, specs: solo ? a.specs.filter(function (s) { return s.ok; }) : a.specs };
      }).filter(function (a) { return a.specs.length && (sx === 'all' || a.sesso === sx) && (!q || a.nome.toLowerCase().indexOf(q) >= 0); });
    }
    function rigaMes(s) {
      if (!s.mes) return '<span class="mesinfo">MES non trovato</span>';
      var sb = s.sb ? ' · miglior risultato ' + esc(s.sb.testo) : ' · nessun risultato valido';
      return '<span class="mesinfo' + (s.ok ? ' ok' : '') + '">' + (s.ok ? '✓ ' : '') + 'MES ' + esc(s.mes.testo) + sb + '</span>';
    }
    function rigaTurno(e) {
      return '<div class="turno"><span class="r">' + turno(e) + '</span><span class="g">' + giorno(e) + '</span><span class="o">' + sessione(e) + '</span></div>';
    }
    function disegnaAtleti(lista) {
      return lista.map(function (a) {
        var n = nomeSito(a.nome);
        return '<section class="athlete"><div class="athlete-head"><span class="name">' + esc(n.cognome) + ' <span class="nome">' + esc(n.nome) + '</span></span>' +
          '<span class="meta-chip">' + (a.sesso === 'F' ? 'Donne' : 'Uomini') + '</span></div>' +
          a.specs.map(function (s) {
            var gare = {}; s.turni.forEach(function (e) { (gare[e.evento] = gare[e.evento] || []).push(e); });
            var corpo = Object.keys(gare).map(function (g) {
              var t = gare[g].sort(function (p, q) { return p.sessione - q.sessione; });
              return '<div class="prog">' + t.map(rigaTurno).join('') + '</div>';
            }).join('');
            var etich = Object.keys(gare).map(function (g) { var e = gare[g][0]; return nomeGara(g) + (e.classi.length > 1 ? ' <span class="badge-cls">' + esc(e.classi.join(', ')) + '</span>' : ''); }).join('<br>');
            return '<div class="event-row prog-row"><div class="ev-name"><span class="gara">' + etich + '</span>' + rigaMes(s) + '</div><div>' + corpo + '</div></div>';
          }).join('') + '</section>';
      }).join('');
    }
    function disegnaGiorni(lista) {
      var chi = {};
      lista.forEach(function (a) { a.specs.forEach(function (s) { s.turni.forEach(function (e) {
        var k = e.sesso + '|' + e.evento + '|' + e.round + '|' + e.sessione;
        (chi[k] = chi[k] || { e: e, nomi: [] }).nomi.push({ c: nomeSito(a.nome).cognome, ok: s.ok });
      }); }); });
      var voci = Object.keys(chi).map(function (k) { return chi[k]; });
      var html = '';
      for (var g = 1; g <= 9; g++) {
        var delGiorno = voci.filter(function (v) { return v.e.giorno === g; });
        if (!delGiorno.length) continue;
        var e0 = delGiorno[0].e;
        html += '<section class="giorno"><h2>Giorno ' + g + ' · ' + giorno(e0) + '</h2>';
        [true, false].forEach(function (mat) {
          var s = delGiorno.filter(function (v) { return /^09/.test(v.e.orario) === mat; });
          if (!s.length) return;
          html += '<h3><span class="sess ' + (mat ? 'mat' : 'ser') + '">' + (mat ? 'mattina' : 'sera') + '</span>' + esc(s[0].e.orario) + ' · sessione ' + s[0].e.sessione + '</h3>';
          html += s.sort(function (p, q) { return p.e.evento.localeCompare(q.e.evento); }).map(function (v) {
            return '<div class="gara-g"><span class="ev">' + nomeGara(v.e.evento) + ' ' + (v.e.sesso === 'F' ? 'donne' : 'uomini') +
              (v.e.classi.length > 1 ? '<small>' + esc(v.e.classi.join(', ')) + '</small>' : '') + '</span><span>' + turno(v.e) + '</span><span class="chi">' +
              v.nomi.sort(function (p, q) { return p.c.localeCompare(q.c, 'it'); }).map(function (x) { return '<span' + (x.ok ? '' : ' class="nomin" title="MES non ancora ottenuto"') + '>' + esc(x.c) + '</span>'; }).join(', ') + '</span></div>';
          }).join('');
        });
        html += '</section>';
      }
      return html;
    }
    function disegna() {
      var lista = filtra();
      document.getElementById('lista').innerHTML = vista === 'atleti' ? disegnaAtleti(lista) : disegnaGiorni(lista);
      document.getElementById('emptyState').style.display = lista.length ? 'none' : '';
      document.getElementById('countLine').textContent = lista.length + (lista.length === 1 ? ' atleta' : ' atleti') + (fMin.checked ? ' con il minimo di partecipazione (MES)' : ' monitorati, con e senza minimo');
    }
    fS.addEventListener('input', disegna); fX.addEventListener('change', disegna); fMin.addEventListener('change', disegna);
    document.getElementById('tAtleti').onclick = function () { vista = 'atleti'; this.classList.add('on'); document.getElementById('tGiorni').classList.remove('on'); disegna(); };
    document.getElementById('tGiorni').onclick = function () { vista = 'giorni'; this.classList.add('on'); document.getElementById('tAtleti').classList.remove('on'); disegna(); };
    disegna();
  }
})();
