// W-477: save the scan on this venue code page before Suna is installed (Dex's earn_save_scan, anon). A token stays on this
// phone for the code; it rides into Suna with Get Suna (Play install referrer earn_token=) and 'I have Suna. Open it' (?t=).
// The line under the venue says what happened. Saving pays nothing; the claim happens in Suna after joining.
(function () {
  var R = window.RM1; if (!R || !R.code) return;
  var K = 'suna-earn-t-' + R.code, t = null;
  try { t = localStorage.getItem(K); } catch (e) { /* private mode */ }
  var fresh = function () {
    var b = new Uint8Array(18); (window.crypto || window.msCrypto).getRandomValues(b);
    t = btoa(String.fromCharCode.apply(null, b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    try { localStorage.setItem(K, t); } catch (e) { /* the token still works for this visit */ }
  };
  var links = function () {
    var play = R.play + '&referrer=' + encodeURIComponent('earn_token=' + t + '&utm_source=rm1&utm_campaign=rm1');
    if (R.android) ['get', 'get-top'].forEach(function (id) { var a = document.getElementById(id); if (a) a.href = play; });
    var o = document.getElementById('open'); if (o) o.href = 'suna://rm1/' + encodeURIComponent(R.code) + '?t=' + encodeURIComponent(t);
  };
  if (!t || !/^[A-Za-z0-9_-]{16,64}$/.test(t)) fresh();
  links();
  var line = document.getElementById('sv-line'); if (!line) return;
  var again = document.getElementById('sv-again'), name = (line.parentNode.querySelector('b') || {}).textContent || 'the venue';
  var say = function (txt, cls) { line.textContent = txt; line.className = cls; if (again) again.hidden = cls !== 'sv-try'; };
  var dead = function () { say('This code isn\u2019t taking scans', 'sv-wait'); [].forEach.call(document.querySelectorAll('.v3-back'), function (p) { p.hidden = true; }); };   // nothing to install for here
  var busy = false;
  var call = function (lat, lng) {
    return fetch(R.url + '/rest/v1/rpc/earn_save_scan', { method: 'POST', headers: { apikey: R.key, Authorization: 'Bearer ' + R.key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_code: R.code, p_lat: lat, p_lng: lng, p_token: t, p_source: 'web' }) }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
  };
  var show = function (d) {
    if (!d) return say('We couldn\u2019t save your scan', 'sv-try');
    if (d.result === 'saved' || d.result === 'claimed') return say('Your scan here is saved', 'sv-ok');
    if (d.problem === 'too_far') return say('You\u2019re not at ' + name, 'sv-try');
    if (d.problem === 'busy') return say('Lots of scans right now', 'sv-try');
    if (d.problem === 'code_unknown' || d.problem === 'venue_paused') return dead();
    return say('We couldn\u2019t save your scan', 'sv-try');
  };
  var locate = function () {
    if (busy) return; busy = true; say('Saving your scan here', 'sv-wait');
    if (!navigator.geolocation) { busy = false; return say('Your phone didn\u2019t share its location', 'sv-wait'); }
    navigator.geolocation.getCurrentPosition(function (p) {
      call(p.coords.latitude, p.coords.longitude).then(function (d) { busy = false; show(d); });
    }, function () { busy = false; say('Turn on location to scan', 'sv-try'); }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 });
  };
  if (again) again.addEventListener('click', locate);
  if (!window.matchMedia || !matchMedia('(pointer: coarse)').matches) { line.hidden = true; return; }   // a computer isn't at the venue
  // a token saved earlier on this phone reads back without asking for the location again
  call(null, null).then(function (d) {
    if (d && d.result === 'saved' && d.saved_until && Date.parse(d.saved_until) <= Date.now()) { fresh(); links(); return locate(); }   // W-612: kept for 24 hours only. An old one counts for nothing: this is a new scan
    if (d && (d.result === 'saved' || d.result === 'claimed')) show(d); else locate();
  });
})();
