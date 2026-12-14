// Folio 196 — transfer bank progress from this (old) site to the new site.
// Primary transport: compressed payload in the URL hash of /transfer/
// (works even when window.opener is severed). postMessage kept as backup.
(function () {
  var NEW_ORIGIN = 'https://folio.ahmedalmansory212.workers.dev';
  // Never show the transfer button on the new site itself (progress is already home).
  if (location.origin === NEW_ORIGIN) return;
  var BANKS = {
    dermatology: 'derma5', chest: 'chest-question-bank', cardiology: 'cardio-qb',
    tropical: 'tropical-medicine-5thnotes', anesthesia: 'anesthesia-qb',
    andrology: 'andrology-qb', radiology: 'radiology-qb', orthopedics: 'ortho-qb'
  };
  var SUFFIXES = ['', 'ans', 'bm', 'exam', 'expl', 'explq', 'hl', 'pend', 'qzc', 'shsc', 'shuf', 'sord', 'theme', 'wc'];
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
    // Dr. Ashraf Zaki flashcards (old deck): progress lives under
    // 'folio196-flashcards-v1' keyed by old card ids (ash-<ankiCardId>).
    // Send only the ash-* slice; the new site maps ids to the same
    // questions in the Allam-answer deck (AZ.001–AZ.290).
    var flashcards = null;
    try {
      var raw = localStorage.getItem('folio196-flashcards-v1');
      if (raw) {
        var p = JSON.parse(raw);
        var isAsh = function (id) { return typeof id === 'string' && id.indexOf('ash-') === 0; };
        var fc = { fsrsCards: {}, reviewLog: [], bookmarks: [], notes: {} };
        Object.keys(p.fsrsCards || {}).forEach(function (id) { if (isAsh(id)) fc.fsrsCards[id] = p.fsrsCards[id]; });
        (p.reviewLog || []).forEach(function (e) { if (e && isAsh(e.cardId)) fc.reviewLog.push(e); });
        (p.bookmarks || []).forEach(function (id) { if (isAsh(id)) fc.bookmarks.push(id); });
        Object.keys(p.notes || {}).forEach(function (id) { if (isAsh(id)) fc.notes[id] = p.notes[id]; });
        if (Object.keys(fc.fsrsCards).length || fc.reviewLog.length || fc.bookmarks.length || Object.keys(fc.notes).length) {
          flashcards = fc; any = true;
        }
      }
    } catch (e) {}
    return { banks: banks, globals: globals, flashcards: flashcards, any: any };
  }
  function b64url(bytes) {
    var s = ''; var CH = 0x8000;
    for (var i = 0; i < bytes.length; i += CH) s += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function encodePayload(payload) {
    var json = JSON.stringify(payload);
    var bytes = new TextEncoder().encode(json);
    if (window.CompressionStream) {
      var cs = new CompressionStream('gzip');
      var writer = cs.writable.getWriter(); writer.write(bytes); writer.close();
      return new Response(cs.readable).arrayBuffer().then(function (buf) { return 'g' + b64url(new Uint8Array(buf)); });
    }
    return Promise.resolve('p' + b64url(bytes));
  }
  var data = collect();
  if (!data.any) return; // no progress on this device — stay invisible
  var wrap = document.createElement('div');
  wrap.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:9999;display:flex;align-items:stretch;gap:6px;max-width:calc(100vw - 24px)';
  var btn = document.createElement('button');
  btn.type = 'button';
  btn.textContent = 'انقل تقدمي للموقع الجديد ↗';
  btn.style.cssText = 'background:#011631;color:#48E0C0;border:1px solid rgba(72,224,192,.5);font:700 13.5px "Noto Sans",Arial,sans-serif;padding:11px 16px;border-radius:999px;box-shadow:0 4px 16px rgba(1,22,49,.35);cursor:pointer';
  var close = document.createElement('button');
  close.type = 'button';
  close.textContent = '×';
  close.title = 'إخفاء';
  close.setAttribute('aria-label', 'إخفاء زر نقل التقدم');
  close.style.cssText = 'background:#011631;color:#fff;border:1px solid rgba(72,224,192,.5);font:700 16px Arial,sans-serif;width:44px;height:44px;flex:none;border-radius:999px;box-shadow:0 4px 16px rgba(1,22,49,.35);cursor:pointer';
  close.addEventListener('click', function () {
    wrap.remove();
  });
  wrap.appendChild(btn);
  wrap.appendChild(close);
  document.body.appendChild(wrap);
  // Auto-hide after 5s so it does not sit over the questions; the × hides
  // it for this page view only — it returns on the next page load.
  setTimeout(function () {
    wrap.style.transition = 'opacity .6s';
    wrap.style.opacity = '0';
    setTimeout(function () { wrap.remove(); }, 650);
  }, 5000);
  btn.addEventListener('click', function () {
    btn.textContent = 'بيجهز تقدمك…';
    var payload = collect();
    encodePayload({ banks: payload.banks, globals: payload.globals, flashcards: payload.flashcards }).then(function (enc) {
      var win = window.open(NEW_ORIGIN + '/transfer/#d=' + enc, '_blank');
      if (!win) { btn.textContent = 'اسمح بفتح النوافذ وحاول تاني'; return; }
      btn.textContent = 'اتفتح الموقع الجديد — أكد النقل هناك';
      // backup channel in case the hash was stripped
      var sent = false;
      function onMsg(e) {
        if (e.origin !== NEW_ORIGIN && !(location.hostname === 'localhost' || location.hostname === '127.0.0.1')) return;
        if (e.data && e.data.type === 'folio-transfer-ready' && !sent) {
          sent = true;
          try { win.postMessage({ type: 'folio-transfer-v1', payload: { banks: payload.banks, globals: payload.globals, flashcards: payload.flashcards } }, NEW_ORIGIN); } catch (err) {}
          window.removeEventListener('message', onMsg);
        }
      }
      window.addEventListener('message', onMsg);
      setTimeout(function () { window.removeEventListener('message', onMsg); }, 30000);
    }).catch(function () { btn.textContent = 'حصلت مشكلة — حاول تاني'; });
  });
})();
