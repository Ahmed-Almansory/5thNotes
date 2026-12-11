// Folio 196 — transfer bank progress from this (old) site to the new site.
// Collects the banks' localStorage progress and hands it to the new site's
// /transfer/ page via postMessage (origin-checked on both sides).
(function () {
  var NEW_ORIGIN = 'https://folio.ahmedalmansory212.workers.dev';
  var BANKS = {
    dermatology: 'derma5', chest: 'chest-question-bank', cardiology: 'cardio-qb',
    tropical: 'tropical-medicine-5thnotes', anesthesia: 'anesthesia-qb',
    andrology: 'andrology-qb', radiology: 'radiology-qb', orthopedics: 'ortho-qb'
  };
  var SUFFIXES = ['', 'ans', 'bm', 'exam', 'expl', 'explq', 'pend', 'qzc', 'shsc', 'shuf', 'sord', 'theme', 'wc'];
  var GLOBAL_KEYS = ['folio196-prefs', 'folio196-streak', 'folio196-theme'];
  function collect() {
    var banks = {}; var any = false;
    Object.keys(BANKS).forEach(function (slug) {
      var sk = BANKS[slug]; var state = {}; var found = false;
      SUFFIXES.forEach(function (suf) { var v = null; try { v = localStorage.getItem(sk + suf); } catch (e) {} if (v != null) { state[sk + suf] = v; found = true; } });
      if (found) { banks[slug] = state; any = true; }
    });
    var globals = {};
    GLOBAL_KEYS.forEach(function (k) { var v = null; try { v = localStorage.getItem(k); } catch (e) {} if (v != null) globals[k] = v; });
    return { banks: banks, globals: globals, any: any };
  }
  var data = collect();
  if (!data.any) return; // no progress on this device — stay invisible
  var btn = document.createElement('button');
  btn.type = 'button';
  btn.textContent = 'انقل تقدمي للموقع الجديد ↗';
  btn.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:9999;background:#011631;color:#48E0C0;border:1px solid rgba(72,224,192,.5);font:700 13.5px "Noto Sans",Arial,sans-serif;padding:11px 16px;border-radius:999px;box-shadow:0 4px 16px rgba(1,22,49,.35);cursor:pointer';
  document.body.appendChild(btn);
  btn.addEventListener('click', function () {
    var payload = collect();
    var win = window.open(NEW_ORIGIN + '/transfer/', '_blank');
    if (!win) { btn.textContent = 'اسمح بفتح النوافذ وحاول تاني'; return; }
    btn.textContent = 'بيتنقل… أكد في التبويب الجديد';
    var sent = false;
    function onMsg(e) {
      if (e.origin !== NEW_ORIGIN && !(location.hostname === 'localhost' || location.hostname === '127.0.0.1')) return;
      if (e.data && e.data.type === 'folio-transfer-ready' && !sent) {
        sent = true;
        win.postMessage({ type: 'folio-transfer-v1', payload: { banks: payload.banks, globals: payload.globals } }, NEW_ORIGIN);
        btn.textContent = 'اتنقل ✓ شوف التبويب الجديد';
        window.removeEventListener('message', onMsg);
      }
    }
    window.addEventListener('message', onMsg);
    setTimeout(function () { if (!sent) btn.textContent = 'انقل تقدمي للموقع الجديد ↗'; }, 15000);
  });
})();
