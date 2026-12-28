// Firma in fondo alle pagine (e nelle stampe, con la data). Il testo si cambia solo qui.
(function () {
  var TESTO = "Progetto e cura dei dati: Patrizio Andreoli · © 2026 · Uso riservato allo staff tecnico";
  function metti() {
    var f = document.querySelector("body > footer");
    if (!f) { f = document.createElement("footer"); document.body.appendChild(f); }
    var p = document.createElement("p"), d = document.createElement("span");
    p.className = "firma"; p.textContent = TESTO;
    d.className = "firma-stampa"; p.appendChild(d);
    (f.querySelector(".wrap") || f).appendChild(p);
    function data() { d.textContent = " · Stampa del " + new Date().toLocaleDateString("it-IT", { day: "2-digit", month: "2-digit", year: "numeric" }); }
    data(); window.addEventListener("beforeprint", data);
  }
  var s = document.createElement("style");
  s.textContent = ".firma{margin:8px 0 0}.firma-stampa{display:none}@media print{.firma{break-inside:avoid}.firma-stampa{display:inline}}";
  document.head.appendChild(s);
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", metti); else metti();
})();
