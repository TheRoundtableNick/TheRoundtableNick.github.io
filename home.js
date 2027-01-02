/* home.js: everything on the homepage is drawn from the site's own data files.
   Hero: one finished race replayed from its checkpoint splits. Each runner sits between the two
   checkpoints that timed them, at the pace those two times give. Nothing else is invented:
   the clock is the race's own clock, and the sky is the hour of day at that clock. */
(function () {
'use strict';
var PACE = ["badwater-135-2000","badwater-135-2001","badwater-135-2002","badwater-135-2003","badwater-135-2004","badwater-135-2005","badwater-135-2006","badwater-135-2007","badwater-135-2008","badwater-135-2009","badwater-135-2010","badwater-135-2011","badwater-135-2012","badwater-135-2013","badwater-135-2015","badwater-135-2016","badwater-135-2017","badwater-135-2018","badwater-135-2019","badwater-135-2021","badwater-135-2022","badwater-135-2023","badwater-135-2024","badwater-135-2025","ccc-2023","ccc-2024","chianti-2025","hardrock-100-1994","hardrock-100-2001","hardrock-100-2003","hardrock-100-2004","hardrock-100-2005","hardrock-100-2006","hardrock-100-2007","hardrock-100-2008","hardrock-100-2009","hardrock-100-2010","hardrock-100-2011","hardrock-100-2012","hardrock-100-2013","hardrock-100-2014","hardrock-100-2015","hardrock-100-2016","hardrock-100-2017","hardrock-100-2018","hardrock-100-2021","hardrock-100-2022","hardrock-100-2023","hardrock-100-2024","hardrock-100-2025","hardrock-100-2026","high-lonesome-100-2017","high-lonesome-100-2018","high-lonesome-100-2019","high-lonesome-100-2021","high-lonesome-100-2022","high-lonesome-100-2023","high-lonesome-100-2024","high-lonesome-100-2025","high-lonesome-100-2026","lavaredo-2024","lavaredo-2025","occ-2024","quad-rock-2018","restonica-2025","tarawera-2025","tds-2024","templiers-2025","the-bear-100-2008","the-bear-100-2009","the-bear-100-2010","the-bear-100-2013","the-bear-100-2014","the-bear-100-2015","the-bear-100-2016","the-bear-100-2017","the-bear-100-2018","the-bear-100-2019","the-bear-100-2020","the-bear-100-2021","the-bear-100-2022","the-bear-100-2023","the-bear-100-2024","the-bear-100-2025","transgrancanaria-2024","transgrancanaria-2025","utmb-2022","utmb-2023","utmb-2024","utmb-2025","western-states-100-2015","western-states-100-2016","western-states-100-2017","western-states-100-2018","western-states-100-2019","western-states-100-2021","western-states-100-2022","western-states-100-2023","western-states-100-2024","western-states-100-2025","western-states-100-2026"], CREW = ["badwater-135","ccc","chianti","hardrock-100","high-lonesome-100","lavaredo","occ","quad-rock","restonica","tarawera","tds","templiers","the-bear-100","transgrancanaria","utmb","western-states-100"];
var $ = function (i) { return document.getElementById(i); };
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function num(n) { return Number(n).toLocaleString('en-US'); }
function get(u) { return fetch(u).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); }
/* Timers publish surnames in capitals on some feeds and not on others. Same name, one casing. */
function nm(s) {
  return String(s || '').split(' ').map(function (w) {
    if (w.length < 2 || w !== w.toUpperCase() || /\./.test(w)) return w;
    return w.toLowerCase().replace(/(^|[-'’])([^-'’])/g, function (m, a, b) { return a + b.toUpperCase(); }).replace(/^Mc(.)/, function (m, c) { return 'Mc' + c.toUpperCase(); });
  }).join(' ');
}
function fam(slug) { return slug.replace(/-(19|20)\d\d$/, ''); }
function secs(t) { var p = String(t || '').split(':').map(Number); return p.length < 2 || p.some(isNaN) ? null : p[0] * 3600 + p[1] * 60 + (p[2] || 0); }
function hm(s) { s = Math.max(0, Math.floor(s / 60)); return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); }
var still = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ------------------------------------------------------------------ hero */
/* The closing chase, read from the official splits: the last checkpoint with 5 to 30 miles
   still to run where the three eventual podium finishers were within ten minutes of each
   other on elapsed time. Returns null when the race has no such moment. */
var WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
function word(n, cap) { var w = WORDS[n] || String(n); return cap ? w.charAt(0).toUpperCase() + w.slice(1) : w; }
function chase(L) {
  var st = L.stations || [], n = st.length, gun = Date.parse(L.first_gun_utc);
  if (n < 3) return null;
  var top = L.runners.filter(function (r) { return r.status === 'finished' && r.splits && r.splits.length === n && r.splits.every(function (s) { return s > 0; }); })
    .sort(function (a, b) { return a.splits[n - 1] - b.splits[n - 1]; }).slice(0, 3);
  if (top.length < 3) return null;
  for (var i = n - 2; i >= 0; i--) {
    var left = Math.round(st[n - 1].mile - st[i].mile);
    if (left < 5) continue; if (left > 30) break;
    var e = top.map(function (r) { return r.splits[i]; }), gap = Math.round((Math.max.apply(0, e) - Math.min.apply(0, e)) / 60);
    if (gap < 1 || gap > 10) continue;
    var at = top.map(function (r) { return (Date.parse(r.wave_start_utc) - gun) / 1000 + r.splits[i]; }),
        t = Math.max(0, Math.round(Math.min.apply(0, at) - 300)),
        end = (Date.parse(top[0].wave_start_utc) - gun) / 1000 + top[0].splits[n - 1];
    /* open: one minute after the last of the three is through, so the board's gaps are this checkpoint's */
    return { left: left, gap: gap, t: t, open: Math.round(Math.max.apply(0, at)) + 60, from: Math.max(0, Math.floor(st[i].mile) - 3), bib: top[0].bib,
      step: Math.max(1, Math.min(12, Math.round((end - t) / 60 / 100))),
      say: word(left, 1) + ' miles left. ' + word(gap, 1) + (gap === 1 ? ' minute' : ' minutes') + ' between the three runners who would take the podium.' };
  }
  return null;
}
var H = null;
function hero(reg) {
  var slug = $('hero').dataset.race, race = reg.filter(function (r) { return r.slug === slug; })[0];
  if (!race) return;
  Promise.all([get('/' + slug + '/live.json'), get('/' + slug + '/course.json')]).then(function (a) {
    var L = a[0], C = a[1];
    if (!L || !C || !C.polyline || !L.runners) return;
    var gun = Date.parse(L.first_gun_utc), st = L.stations, run = [], span = 0;
    L.runners.forEach(function (r) {
      var off = (Date.parse(r.wave_start_utc) - gun) / 1000 || 0, w = [[off, 0]], last = 0;
      (r.splits || []).forEach(function (s, i) { if (s == null || s < last || !st[i]) return; w.push([off + s, st[i].mile]); last = s; });
      if (w.length < 2) return;
      var fin = r.status === 'finished', end = w[w.length - 1][0];
      if (fin) span = Math.max(span, end);
      run.push({ n: nm(r.name), id: r.person_id, w: w, off: off, fin: fin, end: end, ft: fin ? end - off : null, lift: 0, m: 0 });
    });
    var poly = C.polyline, step = Math.max(1, Math.floor(poly.length / 420)), P = [];
    for (var i = 0; i < poly.length; i += step) P.push([poly[i][2], poly[i][3]]);
    P.push([poly[poly.length - 1][2], poly[poly.length - 1][3]]);
    var lo = Infinity, hi = -Infinity; P.forEach(function (p) { lo = Math.min(lo, p[1]); hi = Math.max(hi, p[1]); });
    /* The race clock in the race's own time zone. Badwater runs in California in July, UTC minus 7. */
    var local = new Date(gun - 7 * 3600e3);
    H = { run: run, P: P, lo: lo, hi: hi, span: span + 900, mi: C.total_miles, st: C.stations, local: local, T: 0, rate: span / 120, on: !still, seen: true, x: [] };
    H.stag = run.some(function (r) { return r.off > 0; });
    H.win = run.filter(function (r) { return r.fin; }).sort(function (a, b) { return a.ft - b.ft; })[0];
    var bl = /([\d,]+) feet below sea level.*? at ([\d,]+) feet/.exec(race.blurb || ''); if (bl) { H.low = bl[1]; H.top = bl[2]; }
    var fin = L.counts.finished, all = L.runners.length;
    /* The race leads, then the one moment worth replaying, taken from the splits. A race
       with no close finish in its data gets the plain summary and a replay from the gun. */
    var ch = chase(L), facts = fin + ' of ' + all + ' finished. Every dot is a runner, placed by official checkpoint times.';
    $('hr-eye').textContent = 'Replay of the ' + race.year + ' race';
    $('hr-h1').textContent = race.name;
    $('hr-sub').innerHTML = ch ? '<b>' + esc(ch.say) + '</b> <span>' + esc(facts) + '</span>' : esc(facts + ' One of ' + num(reg.length) + ' race replays here.');
    var go = $('hr-go'), st = $('hr-st'), ico = go.querySelector('svg').outerHTML;
    if (ch) {
      go.href = '/' + slug + '/?t=' + ch.t + '&step=' + ch.step + '&view=' + ch.from + '-' + Math.ceil(C.total_miles) + '&play=1' + (innerWidth > 900 ? '#' + ch.bib : '');
      go.innerHTML = ico + 'Play the final ' + ch.left + ' miles';
      st.href = '/' + slug + '/?t=0&play=1'; st.textContent = 'From the start';
    } else {
      go.href = '/' + slug + '/?t=0&play=1'; go.innerHTML = ico + 'Play from the start';
      st.href = '/' + slug + '/'; st.textContent = 'Final results';
    }
    $('hr-r').max = Math.round(H.span / 60);
    /* open as the first runner reaches the finish, with the rest strung out along the course */
    H.T = Math.min.apply(0, run.filter(function (r) { return r.fin; }).map(function (r) { return r.end; })) + 240;
    /* when the headline sells a moment, the picture opens on that moment */
    if (ch) H.T = ch.open;
    how();
    size(); play(H.on); draw(0); tower();
    addEventListener('resize', function () { size(); draw(0); });
    $('hr-play').onclick = function () { play(!H.on); };
    $('hr-r').oninput = function () { H.T = this.value * 60; draw(0); tower(); };
    if ('IntersectionObserver' in window) new IntersectionObserver(function (e) { H.seen = e[0].isIntersecting; if (H.seen) kick(); }).observe($('hero'));
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { draw(0); });
  });
}
/* sky by hour: top, middle, horizon */
var SKY = [[0, '#060a10', '#0c1420', '#18273a'], [4.3, '#070b12', '#0f1826', '#22334a'], [5.3, '#0c111c', '#2b2233', '#b4512c'], [6.2, '#121927', '#573340', '#f08040'],
  [7.6, '#172533', '#5b4b4c', '#e0a06a'], [12, '#16324a', '#3d5f74', '#c7b08d'], [17, '#182f45', '#5a5a60', '#d99a5c'], [19.3, '#150f1c', '#5a2530', '#f2702a'], [20.3, '#0d0f19', '#2c1c2f', '#99422f'], [21.6, '#070b12', '#0f1725', '#1e2d42'], [24, '#060a10', '#0c1420', '#18273a']];
function rgb(h) { return [1, 3, 5].map(function (i) { return parseInt(h.substr(i, 2), 16); }); }
function sky(h) {
  for (var i = 1; i < SKY.length; i++) if (h <= SKY[i][0]) break;
  var a = SKY[i - 1], b = SKY[i], f = (h - a[0]) / (b[0] - a[0]);
  return [1, 2, 3].map(function (k) { var p = rgb(a[k]), q = rgb(b[k]); return 'rgb(' + p.map(function (v, j) { return Math.round(v + (q[j] - v) * f); }).join(',') + ')'; });
}
function hour(T) { var d = new Date(+H.local + T * 1000); return d.getUTCHours() + d.getUTCMinutes() / 60; }
function size() {
  var cv = $('hr-cv'), b = cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1);
  H.w = b.width; H.h = b.height; cv.width = H.w * d; cv.height = H.h * d; H.g = cv.getContext('2d'); H.g.setTransform(d, 0, 0, d, 0, 0);
  var s = $('hr-stage').getBoundingClientRect(), sm = H.w < 700;
  H.sm = sm; H.x0 = s.left + (sm ? 22 : 20); H.x1 = sm ? H.w - 40 : s.right - 2; H.xr = sm ? H.w - 14 : Math.min(H.w - 24, s.right + 46);
  H.yb = s.bottom - b.top - (sm ? 50 : 46); H.rel = sm ? Math.min(205, s.height - 66) : Math.min(318, H.h * .43);
}
function X(m) { return H.x0 + (H.x1 - H.x0) * m / H.mi; }
function Y(e) { return H.yb - H.rel * (e - H.lo) / (H.hi - H.lo); }
function elev(m) {
  var P = H.P, a = 0, b = P.length - 1; while (b - a > 1) { var c = (a + b) >> 1; if (P[c][0] <= m) a = c; else b = c; }
  var f = P[b][0] > P[a][0] ? (m - P[a][0]) / (P[b][0] - P[a][0]) : 0; return P[a][1] + (P[b][1] - P[a][1]) * f;
}
function at(r, T) {
  if (T < r.off) return null; var w = r.w;
  for (var i = 1; i < w.length; i++) if (T <= w[i][0]) return w[i - 1][1] + (w[i][1] - w[i - 1][1]) * (T - w[i - 1][0]) / ((w[i][0] - w[i - 1][0]) || 1);
  return -1;
}
function ridge(g, k) {
  var P = H.P; g.beginPath(); g.moveTo(-2, Y(P[0][1]) + k(0));
  P.forEach(function (p) { g.lineTo(X(p[0]), Y(p[1]) + k(p[1])); }); g.lineTo(H.w + 2, Y(P[P.length - 1][1]) + k(P[P.length - 1][1]));
}
function draw(dt) {
  var g = H.g, W = H.w, T = H.T, sm = H.sm, c = sky(hour(T)), G = g.createLinearGradient(0, 0, 0, H.yb), i;
  G.addColorStop(0, c[0]); G.addColorStop(.5, c[1]); G.addColorStop(.98, c[2]);
  g.fillStyle = G; g.fillRect(0, 0, W, H.h);
  /* the ground: the real elevation profile, with its own echoes for depth */
  ridge(g, function () { return 0; }); g.lineTo(W + 2, H.h); g.lineTo(-2, H.h); g.closePath();
  G = g.createLinearGradient(0, H.yb - H.rel, 0, H.yb + 30); G.addColorStop(0, '#1d1712'); G.addColorStop(1, '#0b1017'); g.fillStyle = G; g.fill();
  g.save(); g.clip(); g.lineWidth = 1;
  for (i = 1; i < 15; i++) { g.strokeStyle = 'rgba(255,150,80,' + (.3 * (1 - i / 15)).toFixed(3) + ')'; ridge(g, (function (q) { return function (e) { return (H.yb - Y(e)) * q + q * 26; }; })(i / 15)); g.stroke(); }
  g.restore();
  g.fillStyle = 'rgba(11,16,23,.55)'; g.fillRect(H.x1, Y(H.hi), W - H.x1, H.h);
  ridge(g, function () { return 0; }); G = g.createLinearGradient(H.x1, 0, W, 0); G.addColorStop(0, '#ff7a1a'); G.addColorStop(1, 'rgba(255,122,26,.25)'); g.strokeStyle = G; g.lineWidth = sm ? 2 : 2.5; g.lineJoin = 'round'; g.stroke();
  /* checkpoints: the start and the finish always stay, and any other label is left out
     when it cannot keep clear air on both sides (24px on a wide screen, 12px on a phone) */
  var show = sm ? ['FC', 'TP'] : ['TP', 'DW', 'FC', 'PS', 'SPW', 'KLR', 'LP'], gap = sm ? 12 : 24, taken = [];
  var nameFont = '650 ' + (sm ? 13 : 14) + 'px Archivo,sans-serif', mileFont = '400 13px Archivo,sans-serif';
  function label(name, sub, x, align) {
    g.font = nameFont; var w = g.measureText(name).width; g.font = mileFont; w = Math.max(w, g.measureText(sub).width);
    var l = align === 'left' ? x : align === 'right' ? x - w : x - w / 2;
    if (taken.some(function (t) { return l < t[1] + gap && l + w > t[0] - gap; })) return false;
    taken.push([l, l + w]);
    g.textAlign = align; g.fillStyle = '#fff'; g.font = nameFont; g.fillText(name, x, H.yb + 26);
    g.fillStyle = '#aeb9c6'; g.font = mileFont; g.fillText(sub, x, H.yb + 43);
    return true;
  }
  function post(s) {
    var x = X(s.mile), y = Y(elev(s.mile));
    g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y + 5); g.lineTo(x, H.yb + 10); g.stroke();
  }
  if (H.low && !sm) label(H.st[0].name, H.low + ' ft below sea level', H.x0 - 20, 'left');
  H.st.forEach(function (s) { if (s.mile >= H.mi - .1 && label(s.name, 'mile ' + Math.round(s.mile), H.xr, 'right')) post(s); });
  show.forEach(function (code) {
    H.st.forEach(function (s) { if (s.code === code && s.mile < H.mi - .1 && label(s.name, 'mile ' + Math.round(s.mile), X(s.mile), 'center')) post(s); });
  });
  g.fillStyle = '#fff'; g.font = '650 ' + (sm ? 12 : 14) + 'px Archivo,sans-serif';
  if (H.top && !H.hot) { g.textAlign = 'right'; g.fillText(H.top + ' ft', H.xr, Y(H.hi) - 12); }
  /* runners */
  var on = [], done = 0, out = 0, stop = {};
  H.run.forEach(function (r) {
    var m = at(r, T); r.m = m;
    if (m === -1) { if (r.fin) done++; else { out++; var k = r.w[r.w.length - 1][1]; stop[k] = (stop[k] || 0) + 1; } } else on.push(r);
  });
  Object.keys(stop).forEach(function (k) {
    for (var j = 0; j < stop[k]; j++) { var x = X(+k) + 9 + j * 10, y = Y(elev(+k)) - 7; g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.moveTo(x - 3, y - 3); g.lineTo(x + 3, y + 3); g.moveTo(x + 3, y - 3); g.lineTo(x - 3, y + 3); g.stroke(); }
  });
  on.sort(function (a, b) { return (b.m || 0) - (a.m || 0); });
  var R = sm ? 2.6 : 4.8, cap = sm ? 46 : 120, put = [], lead = null, back = null;
  on.forEach(function (r, i) {
    if (r.m == null) r.m = 0;
    var x = X(r.m), y = Y(elev(r.m)) - R - 1, l = 0, hit = true;
    while (hit && l < 400) { hit = false; for (var j = put.length - 1; j >= 0 && j > put.length - 60; j--) { var dx = put[j][0] - x; if (Math.abs(dx) < 2 * R + .6) { var dy = put[j][1] - (y - l), q = 2 * R + .6; if (dx * dx + dy * dy < q * q) { hit = true; break; } } } if (hit) l += 2; }
    if (l > cap) l = i * 13 % cap; put.push([x, y - l]); r.lift += dt ? (l - r.lift) * Math.min(1, dt * 7) : l - r.lift;
    r.px = x; r.py = y - r.lift; if (!i) lead = r; back = r;
  });
  for (i = on.length - 1; i >= 0; i--) { var r = on[i]; g.beginPath(); g.arc(r.px, r.py, i ? R : R + 1.6, 0, 7); g.fillStyle = i ? '#fff6ea' : '#ff7a1a'; g.fill(); g.lineWidth = i ? 1 : 2; g.strokeStyle = i ? 'rgba(20,12,6,.75)' : '#fff'; g.stroke(); }
  function tag(r, t, up) {
    var top = r.py - up; on.forEach(function (o) { if (Math.abs(o.px - r.px) < 60) top = Math.min(top, o.py - 20); });
    g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 1; g.beginPath(); g.moveTo(r.px, r.py - 8); g.lineTo(r.px, top + 5); g.stroke();
    g.font = '700 ' + (sm ? 13 : 15) + 'px Archivo,sans-serif'; var w = g.measureText(t).width / 2; g.textAlign = 'center'; g.fillStyle = '#fff';
    g.fillText(t, Math.max(14 + w, Math.min(W - 14 - w, r.px)), top);
  }
  /* the finish corner belongs to the leaderboard on a wide screen and to the peak's label on a phone */
  H.hot = lead && lead.px > W - 130;
  if (lead && lead.m > 3 && (sm ? !H.hot : lead.px < W - 400)) tag(lead, lead.n + ', mile ' + Math.floor(lead.m), sm ? 30 : 42);
  if (back && back !== lead && lead.m - back.m > 24 && back.m > 1) {
    /* nobody is behind the last runner, so the label runs back over the empty course, clear of the hills under it */
    var bt = (sm ? 'Last: ' : 'Last on course: ') + back.n + ', mile ' + Math.floor(back.m), by = back.py - (sm ? 24 : 34);
    g.font = '700 ' + (sm ? 13 : 15) + 'px Archivo,sans-serif'; var bw = g.measureText(bt).width, bx = back.px - 10;
    if (bx - bw > 10) {
    H.P.forEach(function (q) { var qx = X(q[0]); if (qx > bx - bw - 10 && qx < bx + 6) by = Math.min(by, Y(q[1]) - 14); });
    g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 1; g.beginPath(); g.moveTo(back.px, back.py - 8); g.lineTo(back.px, by + 5); g.stroke();
    g.textAlign = 'right'; g.fillStyle = '#fff'; g.fillText(bt, bx, by + 4);
    }
  }
  H.c = [on.length, done, out];
  /* With staggered waves the clock from the first start is nobody's time, so the big number
     is the winner's own: zero until the winner's wave starts, then up to the winning time.
     Following whoever was furthest along made it run backward when the lead changed waves. */
  var shown = T;
  if (H.stag && H.win) shown = Math.max(0, Math.min(H.win.ft, T - H.win.off));
  $('hr-t').innerHTML = hm(shown) + '<small>' + (H.stag ? (H.win && T < H.win.off ? "winner's wave not started" : 'leader elapsed') : 'elapsed') + '</small>';
  var d = new Date(+H.local + T * 1000), h = d.getUTCHours();
  $('hr-d').textContent = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][d.getUTCDay()] + ', ' + (h % 12 || 12) + ':' + ('0' + d.getUTCMinutes()).slice(-2) + (h < 12 ? ' AM' : ' PM');
  if (document.activeElement !== $('hr-r') || H.on) $('hr-r').value = T / 60;
  $('hr-r').style.setProperty('--f', Math.max(0, Math.min(1, T / H.span)).toFixed(4));
  $('hr-r').setAttribute('aria-valuetext', hm(T) + ' on the race clock');
}
/* Seconds runner b was behind runner a at the last checkpoint both have passed by now. Only
   runners from the same wave compare; anything else has no gap to print. */
function behind(a, b) {
  if (a.off !== b.off) return null;
  for (var i = a.w.length - 1; i > 0; i--) {
    if (a.w[i][0] > H.T) continue;
    for (var j = b.w.length - 1; j > 0; j--) if (b.w[j][1] === a.w[i][1] && b.w[j][0] <= H.T) return b.w[j][0] - a.w[i][0];
  }
  return null;
}
function tower() {
  var a = H.run.filter(function (r) { return r.m === -1 && r.fin; }).sort(function (p, q) { return p.ft - q.ft; }),
      b = H.run.filter(function (r) { return r.m > 0; }).sort(function (p, q) { return Math.abs(q.m - p.m) > 1e-6 ? q.m - p.m : -(behind(p, q) || 0); }), all = a.length >= 5;
  var top = a.concat(b).slice(0, 5), val = top.map(function (r, i) {
    /* second and third show the gap to the leader, unless there is no real one to show */
    var d = !all && (i === 1 || i === 2) ? behind(top[0], r) : null, min = d === null ? 0 : Math.round(d / 60);
    if (min >= 1) return '+' + (min < 60 ? min + ' min' : hm(min * 60));
    return r.m === -1 ? hm(r.ft) : 'mile ' + Math.floor(r.m);
  });
  var key = H.c.join() + top.map(function (r, i) { return r.n + val[i]; }).join();
  if (key === H.key) return; H.key = key;
  $('hr-tower').innerHTML = '<h2>' + (all ? 'Finishers, by official time' : 'Furthest along the course') + '</h2><ol>' + top.map(function (r, i) {
    return '<li><b>' + (i + 1) + '</b><a>' + esc(r.n) + '</a><span>' + val[i] + '</span></li>';
  }).join('') + '</ol>';
  $('hr-cnt').innerHTML = [['On course', H.c[0]], ['Finished', H.c[1]], ['Stopped', H.c[2]]].map(function (x) { return '<div><b>' + x[1] + '</b>' + (x[0] === 'Stopped' ? '× ' : '') + x[0] + '</div>'; }).join('');
}
function play(on) {
  H.on = on; $('hr-play').setAttribute('aria-label', on ? 'Pause the replay' : 'Play the replay');
  $('hr-play').innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + (on ? 'M7 5h3.6v14H7zM13.4 5H17v14h-3.6z' : 'M8 4.5v15l12-7.5z') + '"/></svg>';
  if (on && H.T >= H.span) H.T = 0; kick();
}
var going = false, prev = 0;
function kick() { if (going || !H || !H.on || !H.seen) return; going = true; prev = performance.now(); requestAnimationFrame(tick); }
function tick(n) {
  if (!H.on || !H.seen) { going = false; return; }
  var dt = Math.min(.1, (n - prev) / 1000); prev = n; H.T += dt * H.rate; if (H.T > H.span) H.T = 0;
  draw(dt); tower(); requestAnimationFrame(tick);
}

/* the method, drawn with one runner's real splits */
function how() {
  var w = H.run.filter(function (r) { return r.fin; }).sort(function (a, b) { return a.ft - b.ft; })[0]; if (!w || w.w.length < 5) return;
  var a = w.w[3], b = w.w[4], na, nb; H.st.forEach(function (s) { if (s.mile === a[1]) na = s.name; if (s.mile === b[1]) nb = s.name; }); if (!na || !nb) return;
  var ta = a[0] - w.off, tb = b[0] - w.off, t = Math.round((ta + (tb - ta) * .6) / 900) * 900, m = a[1] + (b[1] - a[1]) * (t - ta) / (tb - ta);
  function go() {
    var W = $('how-c').clientWidth, sm = W < 500, L = 8, R = W - 8, y = 96, x = L + (R - L) * (m - a[1]) / (b[1] - a[1]);
    $('how-c').innerHTML = '<svg viewBox="0 0 ' + W + ' 176" role="img" aria-label="' + esc(w.n) + ' placed between two checkpoint times"><line x1="' + L + '" x2="' + R + '" y1="' + y + '" y2="' + y + '" stroke="#cdb79c" stroke-width="4" stroke-dasharray="2 8" stroke-linecap="round"/><line x1="' + L + '" x2="' + x + '" y1="' + y + '" y2="' + y + '" stroke="#ff7a1a" stroke-width="5"/>' +
      '<line x1="' + L + '" x2="' + L + '" y1="' + (y - 20) + '" y2="' + (y + 20) + '" stroke="#141d26" stroke-width="4"/><line x1="' + R + '" x2="' + R + '" y1="' + (y - 20) + '" y2="' + (y + 20) + '" stroke="#141d26" stroke-width="4"/><circle cx="' + x + '" cy="' + y + '" r="12" fill="#ff7a1a" stroke="#fff" stroke-width="3.5"/>' +
      '<text class="k" x="' + (L - 8) + '" y="' + (y + 46) + '">' + esc(na) + '</text><text x="' + (L - 8) + '" y="' + (y + 67) + '">mile ' + a[1] + ', official time ' + hm(ta) + '</text><text class="k" x="' + (R + 8) + '" y="' + (y + 46) + '" text-anchor="end">' + esc(nb) + '</text><text x="' + (R + 8) + '" y="' + (y + 67) + '" text-anchor="end">mile ' + b[1] + (sm ? ', ' : ', official time ') + hm(tb) + '</text>' +
      '<text class="v o" x="' + x + '" y="' + (y - 54) + '" text-anchor="middle">mile ' + Math.floor(m) + '</text><text x="' + x + '" y="' + (y - 30) + '" text-anchor="middle">' + esc(w.n) + ' at ' + hm(t) + ', placed by pace</text></svg>';
  }
  go(); addEventListener('resize', go);
}

/* ------------------------------------------------------------------ race table */
var RC = [], small = innerWidth < 701, first = small ? 6 : 8, lim = first;
function rows() {
  var f = $('rc-f').value, a = RC.filter(function (r) { return !f || r.name === f; }), seen = {},
      s = f || lim > first ? a : a.filter(function (r) { return !seen[r.name] && (seen[r.name] = 1); }).slice(0, lim);
  $('rc-b').innerHTML = s.map(function (r) {
    var by = r.format === 'backyard';
    return '<tr><td class="y">' + r.year + '</td><td class="r"><a href="/' + esc(r.path) + '">' + esc(r.name) + '</a><small>' + esc(r.location) + '</small></td><td class="d">' + esc(r.distance) + '</td><td class="w">' + esc(nm(r.winner)) +
      '</td><td class="t">' + esc(by ? r.wt : String(r.winner_time || '').replace(/^(\d+:\d\d):\d\d$/, '$1')) + '</td><td class="f">' + (r.finish_rate != null ? '<span><b>' + r.finish_rate + '%</b> ' + num(r.finishers) + ' of ' + num(r.starters) + '</span><span class="bar"><i style="width:' + r.finish_rate + '%"></i></span>' : r.note ? '<span>' + esc(r.note) + '</span>' : '') + '</td></tr>';
  }).join('');
  var b = $('rc-more'); b.hidden = !!f || lim > first; b.textContent = 'Show all ' + a.length + ' races';
}
function races(reg) {
  RC = reg.slice().sort(function (a, b) { return b.year - a.year; });
  var by = {}; RC.forEach(function (r) { by[r.name] = (by[r.name] || 0) + 1; });
  $('rc-f').innerHTML = '<option value="">Latest of each race</option>' + Object.keys(by).sort(function (a, b) { return by[b] - by[a] || a.localeCompare(b); }).map(function (n) { return '<option value="' + esc(n) + '">' + esc(n) + ' (' + by[n] + ')</option>'; }).join('');
  rows(); $('rc-f').onchange = function () { lim = first; rows(); }; $('rc-more').onclick = function () { lim = 999; rows(); };
  /* two rows keep their winner in the race's own file, not in races.json */
  RC.filter(function (r) { return !r.winner && r.format !== 'backyard'; }).forEach(function (r) {
    get('/' + r.path + 'live.json').then(function (l) {
      if (!l || !l.runners) return; var f = l.runners.filter(function (x) { return x.status === 'finished'; }), w = f.filter(function (x) { return parseInt(x.official_rank, 10) === 1; })[0];
      if (w) { r.winner = w.name; r.winner_time = w.finish_time; r.starters = l.runners.length; r.finishers = f.length; r.finish_rate = Math.round(f.length / l.runners.length * 100); rows(); }
    });
  });
}
/* ------------------------------------------------------------------ backyard */
function yard(reg) {
  get('/bigs-backyard-2025/yards.json').then(function (D) {
    if (!D) return; var R = D.runners, F = R.length, N = D.current_yard, w = R.filter(function (r) { return r.state === 'winner'; })[0], as = R.filter(function (r) { return r.state === 'assist'; })[0], row = RC.filter(function (r) { return r.format === 'backyard'; })[0];
    if (row && w) { row.winner = w.name; row.wt = w.yards + ' yards'; row.note = '1 of ' + F + ' left standing'; rows(); }
    $('by-h').textContent = 'hours. One runner left.'; $('by-n').innerHTML = '<span data-n="' + w.yards + '">' + w.yards + '</span>'; counters($('by-n'));
    $('by-h').setAttribute('aria-label', w.yards + ' hours. One runner left.');
    $('by-t').innerHTML = D.yard_miles.toFixed(3) + ' miles, every hour, on the hour. At ' + esc(D.name) + ' in ' + D.year + ', ' + F + ' started. <b>' + esc(w.name) + '</b> was still going after ' + w.yards + ' hours and ' + num(Math.round(w.yards * D.yard_miles)) + ' miles.';
    function left(n) { return R.filter(function (r) { return r.yards >= n; }).length; }
    function go() {
      var W = $('by-c').clientWidth, sm = W < 500, h = sm ? 250 : 340, L = 30, T = 26, B = 34, x = function (n) { return L + (W - L - 8) * n / N; }, y = function (v) { return T + (h - T - B) * (1 - v / F); }, p = 'M' + x(0) + ' ' + y(F), n;
      for (n = 1; n <= N; n++) p += 'H' + x(n).toFixed(1) + 'V' + y(left(n)).toFixed(1);
      var s = '<svg viewBox="0 0 ' + W + ' ' + h + '" role="img" aria-label="' + F + ' runners at the start, 1 after yard ' + N + '"><defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff7a1a" stop-opacity=".5"/><stop offset="1" stop-color="#ff7a1a" stop-opacity=".06"/></linearGradient></defs>';
      [0, 24, 48, 72].forEach(function (v) { if (v <= F) s += '<line x1="' + L + '" x2="' + (W - 8) + '" y1="' + y(v) + '" y2="' + y(v) + '" stroke="#273240"/><text x="' + (L - 8) + '" y="' + (y(v) + 4) + '" text-anchor="end">' + v + '</text>'; });
      for (n = 24; n < N; n += 24) s += '<text x="' + x(n) + '" y="' + (h - 10) + '" text-anchor="middle">' + n / 24 + (n === 24 ? ' day' : ' days') + '</text><line x1="' + x(n) + '" x2="' + x(n) + '" y1="' + y(left(n)) + '" y2="' + y(0) + '" stroke="#3a4656"/>';
      s += '<path d="' + p + 'V' + y(0) + 'H' + x(0) + 'Z" fill="url(#bg)"/><path d="' + p + '" fill="none" stroke="#ff7a1a" stroke-width="3"/>';
      s += '<circle cx="' + x(N) + '" cy="' + y(1) + '" r="6" fill="#fff"/><text class="nm" x="' + x(N) + '" y="' + (y(1) - 50) + '" text-anchor="end">' + esc(w.name) + '</text><text x="' + x(N) + '" y="' + (y(1) - 32) + '" text-anchor="end">' + w.yards + ' yards</text><line x1="' + x(N) + '" x2="' + x(N) + '" y1="' + (y(1) - 26) + '" y2="' + (y(1) - 8) + '" stroke="#fff"/>';
      var q = sm ? 24 : 48; s += '<text class="nm" x="' + (x(q) + 10) + '" y="' + (y(left(q)) - 12) + '">' + left(q) + ' left after ' + q + ' hours</text><circle cx="' + x(q) + '" cy="' + y(left(q)) + '" r="5" fill="#ff7a1a" stroke="#0d131b" stroke-width="2"/>';
      $('by-c').innerHTML = s + '</svg>';
    }
    go(); addEventListener('resize', go);
  });
}
/* ------------------------------------------------------------------ runners */
function faces() {
  /* a line-up photo whose head the default centre crop would cut, by its UTMB id */
  var CROP = { '39d5c4b4': '85% 0', '891f16a1': '50% 0' };
  Promise.all([get('/faces.json'), get('/s/index.json')]).then(function (a) {
    var f = (a[0] && a[0].faces) || []; if (!f.length) return;
    if (a[1] && a[1].athletes) $('ppl-t').textContent = num(a[1].athletes) + ' runners have a page here, those who finished and those who stopped.';
    f = f.slice().sort(function (p, q) { return q.x - p.x; });
    /* the first five stand as a full width line up, the rest open as a grid under them */
    $('urt-faces').innerHTML = f.map(function (r, i) {
      var n = nm(r.n), big = i < 5, ini = n.split(' ').map(function (w) { return w[0]; }).slice(0, 2).join(''), u = r.i.replace('c_fill,g_face,h_320,w_320', big ? 'c_fill,g_face,h_900,w_640' : 'c_thumb,g_face,z_0.55,h_400,w_370');
      var at = big && Object.keys(CROP).filter(function (k) { return u.indexOf('/Members/' + k) > -1; })[0];
      return '<a class="' + (big ? 'big' : 'sm') + '" href="/a/' + esc(r.p) + '"' + (big ? '' : ' hidden') + '><span class="ph">' + esc(ini) + '<img ' + (big ? 'src' : 'data-src') + '="' + esc(u) + '" alt="" ' + (at ? 'style="object-position:' + CROP[at] + '" ' : '') + 'decoding="sync" referrerpolicy="no-referrer" onerror="this.remove()"></span><span class="cp">' + (r.x ? '<em data-n="' + esc(r.x) + '">' + esc(r.x) + '</em>' : '') + '<b>' + esc(n) + '</b></span></a>';
    }).join('');
    counters($('urt-faces'));
    var b = $('fc-more'); b.hidden = f.length < 6; b.textContent = 'See all ' + f.length;
    b.onclick = function () { b.hidden = true; [].forEach.call($('urt-faces').children, function (e, i) { e.hidden = false; var m = e.querySelector('[data-src]'); if (m) { m.loading = 'lazy'; m.src = m.dataset.src; } if (i === 5) e.focus(); }); };
  });
}
/* Real totals, printed as text first. Each one runs up to its own true value the first time it is scrolled to. */
function counters(root) {
  if (still || !('IntersectionObserver' in window)) return;
  var io = new IntersectionObserver(function (es) { es.forEach(function (e) {
    if (!e.isIntersecting || scrollY < 40) return; io.unobserve(e.target); var el = e.target, n = +el.dataset.n, t0 = performance.now();
    (function step(t) { var k = Math.min(1, Math.max(0, (t - t0) / 900)); k = 1 - Math.pow(1 - k, 4); el.textContent = num(Math.round(n * (k < 1 ? .6 + .4 * k : 1))); if (k < 1) requestAnimationFrame(step); }(t0));
  }); }, { threshold: .4 });
  [].forEach.call(root.querySelectorAll('[data-n]'), function (e) { if (/^\d+$/.test(e.dataset.n)) io.observe(e); });
}
/* ------------------------------------------------------------------ records */
function records(reg) {
  get('/facts.json').then(function (d) {
    var all = (d && d.facts) || [], names = {}; if (!all.length) return; RC.forEach(function (r) { names[r.name.toUpperCase()] = r.name; });
    function fix(t) { Object.keys(names).forEach(function (k) { t = t.split(k).join(names[k]); }); return t; }
    var rec = []; all.forEach(function (f) {
      var m = f.kind === 'breakthrough' && /^(.*?) ran the fastest (.*?) we have on record in (\d{4}): (\d+:\d\d)\.$/.exec(f.text); if (m) rec.push({ who: m[1], race: fix(m[2]), yr: +m[3], t: m[4], sub: f.detail });
    });
    if (rec.length) {
      var ys = rec.map(function (r) { return r.yr; }), one = ys.every(function (y) { return y === ys[0]; });
      if (one && rec.length === 3) $('rec-h').textContent = ys[0] + ' broke three archive bests';
      $('rec-g').innerHTML = rec.slice(0, 3).map(function (r) {
        var a = RC.filter(function (x) { return x.name === r.race; }), me = a.filter(function (x) { return x.year === r.yr; })[0], pts = a.map(function (x) { return [x.year, x.year === r.yr ? secs(r.t) : secs(x.winner_time)]; }).filter(function (p) { return p[1]; }).sort(function (p, q) { return p[0] - q[0]; });
        var y0 = pts[0][0], y1 = pts[pts.length - 1][0], lo = Math.min.apply(0, pts.map(function (p) { return p[1]; })), hi = Math.max.apply(0, pts.map(function (p) { return p[1]; }));
        var x = function (y) { return 8 + 334 * (y - y0) / (y1 - y0); }, v = function (s) { return 12 + 92 * (hi - s) / (hi - lo); }, s = '<svg viewBox="0 0 350 136" role="img" aria-label="Winning times from ' + y0 + ' to ' + y1 + '">';
        s += '<line x1="0" x2="350" y1="112" y2="112" stroke="#141d26" stroke-opacity=".5"/>';
        pts.forEach(function (p) { var z = p[0] === r.yr; s += '<line x1="' + x(p[0]) + '" x2="' + x(p[0]) + '" y1="' + v(p[1]) + '" y2="112" stroke="' + (z ? '#141d26' : '#b04f0c') + '" stroke-width="' + (z ? 3 : 2) + '"/><circle cx="' + x(p[0]) + '" cy="' + v(p[1]) + '" r="' + (z ? 8 : 4.5) + '"' + (z ? ' stroke="#141d26" stroke-width="3"' : '') + ' fill="' + (z ? '#fff' : '#141d26') + '"/>'; });
        s += '<text x="0" y="131">' + y0 + '</text><text x="350" y="131" text-anchor="end">' + y1 + '</text></svg>';
        return '<a href="/' + esc(me ? me.path : '') + '"><h3>' + esc(r.race) + '</h3><div class="n">' + r.t + '</div><p><b>' + esc(nm(r.who)) + '</b>. ' + esc(r.sub) + '</p>' + s + '</a>';
      }).join('');
    }
    var rest = all.filter(function (f) { return f.kind !== 'breakthrough'; }), i = Math.floor(Date.now() / 864e5) % rest.length;
    function fact() { $('fact-b').innerHTML = esc(nm(fix(rest[i % rest.length].text))) + '<span>' + esc(rest[i % rest.length].detail) + '</span>'; }
    if (rest.length) { fact(); $('urt-fact').hidden = false; $('fact-n').onclick = function () { i++; fact(); }; }
  });
}
/* ------------------------------------------------------------------ two runners */
function duo() {
  Promise.all([get('/a/a5439a92255d.json'), get('/a/b3d47f3d5c8c.json')]).then(function (d) {
    var A = d[0], B = d[1]; if (!A || !B) return; var m = {}; B.r.forEach(function (r) { m[r[0]] = r; });
    var sh = A.r.filter(function (r) { return m[r[0]]; }).map(function (r) { var q = m[r[0]]; return { y: +r[0].slice(-4), f: fam(r[0]), a: r[1] === 'f' ? secs(r[2]) : null, b: q[1] === 'f' ? secs(q[2]) : null }; }).sort(function (p, q) { return p.y - q.y; });
    if (sh.length < 3) return; var y0 = sh[0].y, y1 = sh[sh.length - 1].y, one = sh.every(function (s) { return s.f === sh[0].f; }), rn = (RC.filter(function (r) { return fam(r.slug) === sh[0].f; })[0] || {}).name;
    $('duo-h').innerHTML = '<i>' + esc(A.name) + '</i> v ' + esc(B.name);
    $('duo-t').textContent = 'The same start line ' + sh.length + ' times since ' + y0 + (one && rn ? ', every one at ' + rn : '') + '. Each pair of dots is one year, and lower is faster. Pick any two runners and see theirs.';
    $('duo-go').href = '/vs/?a=' + A.path + '&b=' + B.path; $('duo-go').textContent = 'Open their head to head';
    function go() {
      var W = $('duo-c').clientWidth, sm = W < 500, h = sm ? 340 : 440, L = 34, v = []; sh.forEach(function (s) { if (s.a) v.push(s.a); if (s.b) v.push(s.b); });
      var lo = Math.floor(Math.min.apply(0, v) / 14400) * 4, hi = Math.ceil(Math.max.apply(0, v) / 14400) * 4, x = function (y) { return L + 14 + (W - L - 28) * (y - y0) / (y1 - y0); }, y = function (s) { return 34 + (h - 72) * (hi - s / 3600) / (hi - lo); };
      var s = '<svg viewBox="0 0 ' + W + ' ' + h + '" role="img" aria-label="Finish times of both runners by year">';
      for (var k = lo; k <= hi; k += 4) s += '<line x1="' + L + '" x2="' + W + '" y1="' + y(k * 3600) + '" y2="' + y(k * 3600) + '" stroke="#d8c6ab"/><text x="' + (L - 8) + '" y="' + (y(k * 3600) + 4) + '" text-anchor="end">' + k + 'h</text>';
      sh.forEach(function (q) { if (q.a && q.b) s += '<line x1="' + x(q.y) + '" x2="' + x(q.y) + '" y1="' + y(q.a) + '" y2="' + y(q.b) + '" stroke="#c6b08f" stroke-width="' + (sm ? 4 : 8) + '"/>'; });
      sh.forEach(function (q) { var r = sm ? 6 : 11; if (q.b) s += '<circle cx="' + x(q.y) + '" cy="' + y(q.b) + '" r="' + r + '" fill="#141d26"/>'; if (q.a) s += '<circle cx="' + x(q.y) + '" cy="' + y(q.a) + '" r="' + r + '" fill="#ff7a1a"/>'; });
      s += '<text x="' + x(y0) + '" y="' + (h - 8) + '" text-anchor="middle">' + y0 + '</text><text x="' + x(y1) + '" y="' + (h - 8) + '" text-anchor="middle">' + y1 + '</text>';
      s += '<circle cx="' + (L + 8) + '" cy="11" r="6" fill="#ff7a1a"/><text class="a" x="' + (L + 21) + '" y="16">' + esc(A.name) + '</text><circle cx="' + (L + 108) + '" cy="11" r="6" fill="#141d26"/><text class="b" x="' + (L + 121) + '" y="16">' + esc(B.name) + '</text>';
      $('duo-c').innerHTML = s + '</svg>';
    }
    go(); addEventListener('resize', go);
  });
}
/* ------------------------------------------------------------------ news: their words, their links */
function news() {
  get('/news.json').then(function (d) {
    var it = ((d && d.items) || []).filter(function (x) { return !/applications? are open|gift guide|review$|giveaway/i.test(x.title); }); if (it.length < 4) return;
    var im = it.filter(function (x) { return x.image; }); im.sort(function (a, b) { return ((b.runners || []).length ? 1 : 0) - ((a.runners || []).length ? 1 : 0); });
    var top = im.slice(0, 3), rest = it.filter(function (x) { return top.indexOf(x) < 0; }).slice(0, 5);
    function when(ts) { return ts ? new Date(ts * 1000).toLocaleDateString('en-US', { month: 'long', day: 'numeric' }) : ''; }
    function card(x, c) {
      return '<a class="' + c + '" href="' + esc(x.link) + '" target="_blank" rel="noopener nofollow">' + (c === 'hl' ? '' : '<span class="im"><img src="' + esc(x.image.replace(/^http:/, 'https:')) + '" alt="" decoding="sync" fetchpriority="high" referrerpolicy="no-referrer" onerror="this.parentNode.remove()"></span>') +
        '<b>' + esc(x.title) + '</b>' + (c === 'lead' && x.excerpt && !/appeared first on/.test(x.excerpt) ? '<span class="ex">' + esc(x.excerpt) + '</span>' : '') + '<small>' + esc(x.source) + (x.ts ? ', ' + when(x.ts) : '') + '</small></a>';
    }
    var who = top[0] && (top[0].runners || [])[0];
    $('urt-news').innerHTML = '<div class="lead">' + card(top[0], 'lead') + (who ? '<a class="who sh-link" href="/a/' + esc(who.path) + '">' + esc(who.name) + ' in our archive: ' + esc(who.finishes) + ' finishes</a>' : '') + '</div><div class="nw-2">' + top.slice(1).map(function (x) { return card(x, 'sec'); }).join('') + '</div><div class="nw-3">' + rest.map(function (x) { return card(x, 'hl'); }).join('') + '</div>';
    $('urt-newsfoot').textContent = 'Headlines, pictures and links belong to ' + (d.sources || []).map(function (x) { return x.name; }).join(', ') + '. Every click goes to them.';
    $('news').hidden = false;
  });
}
/* ------------------------------------------------------------------ calendar, pace and crew */
function calendar() {
  get('/upcoming.json').then(function (d) {
    var n = new Date(), t = n.getFullYear() + '-' + ('0' + (n.getMonth() + 1)).slice(-2) + '-' + ('0' + n.getDate()).slice(-2), a = ((d && d.races) || []).filter(function (r) { return r.date >= t; }); if (!a.length) { $('up').hidden = true; return; }
    var mo = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'], day = {}, keys = [];
    a.forEach(function (r) { if (!day[r.date]) { day[r.date] = []; keys.push(r.date); } day[r.date].push(r); });
    /* organisers type some names in capitals: long all capital words are set in title case, short ones (MAD, 50K) stay */
    function low(t) { return String(t).replace(/\b[A-Z]{4,}\b/g, function (w) { return w[0] + w.slice(1).toLowerCase(); }); }
    $('up-l').innerHTML = keys.slice(0, 4).map(function (k) {
      var p = k.split('-'), l = day[k];
      return '<div><h3>' + mo[p[1] - 1] + '<u>' + +p[2] + '</u></h3>' + l.slice(0, 3).map(function (r) {
        var u = /^https?:/.test(r.url || '') ? r.url : '', dist = (r.distances || '').indexOf(r.name) < 0 && !/^series$/i.test(r.distances || '') ? r.distances : '', b = '<b>' + esc(low(r.name)) + '</b><small>' + esc([r.city, r.state].filter(Boolean).join(', ')) + (dist ? '. ' + esc(dist) : '') + '</small>';
        return u ? '<a class="ev" href="' + esc(u) + '" target="_blank" rel="noopener nofollow">' + b + '</a>' : '<div class="ev">' + b + '</div>';
      }).join('') + (l.length > 3 ? '<p>and ' + (l.length - 3) + ' more</p>' : '') + '</div>';
    }).join('');
    $('up-all').textContent = 'See all ' + a.length + ' upcoming races';
  });
}
function plan() {
  var seen = {}, out = [], ed = {}; RC.forEach(function (r) { ed[r.name] = (ed[r.name] || 0) + 1; });
  RC.slice().sort(function (a, b) { return ed[b.name] - ed[a.name] || b.year - a.year; }).forEach(function (r) { var s = r.path.replace(/\/$/, ''); if (seen[r.name] || PACE.indexOf(s) < 0) return; seen[r.name] = 1; var c = CREW.indexOf(fam(r.slug)) >= 0; out.push('<div' + (out.length > 5 ? ' hidden' : '') + '><b>' + esc(r.name) + '</b><a href="/' + esc(s) + '/pace/" aria-label="' + esc(r.name) + ' pace chart">Pace chart</a>' + (c ? '<a href="/crew/' + esc(fam(r.slug)) + '/" aria-label="' + esc(r.name) + ' crew plan">Crew plan</a>' : '') + '</div>'); });
  $('prepg').innerHTML = out.join(''); var b = $('pl-more'); b.hidden = out.length < 7; b.textContent = 'Show all ' + out.length + ' races';
  b.onclick = function () { [].forEach.call($('prepg').children, function (e) { e.hidden = false; }); $('prepg').classList.add('all'); b.hidden = true; };
}
/* ------------------------------------------------------------------ live and followed */
function live(reg) {
  reg.filter(function (r) { return r.status === 'live' && r.path; }).forEach(function (r) {
    get('/' + r.path + 'live.json').then(function (d) { var c = (d && d.counts) || {}, n = (c.running || 0) + (c.due || 0); if (n) { $('livebar').innerHTML = '<a href="/' + esc(r.path) + '">' + esc(r.name) + ' is on now, ' + n + ' runners on course</a>'; $('livebar').hidden = false; } });
  });
}
function yours() {
  if (!window.URTFollow) return; var mine = URTFollow.list('athletes'); if (!mine.length) return;
  get('/athlete_news.json').then(function (d) {
    var nw = (d && d.athletes) || {};
    $('urt-yours').innerHTML = mine.slice(0, 8).map(function (a) { var n = (nw[a.id] || [])[0]; return '<a href="/a/' + esc(a.id) + '"><b>' + esc(nm(a.name || a.id)) + '</b><span>' + (n ? esc(n.source) + ': ' + esc(n.title.slice(0, 64)) : 'Full record') + '</span></a>'; }).join('');
    $('urt-yoursnote').innerHTML = 'You follow ' + mine.length + ' runner' + (mine.length === 1 ? '' : 's') + ' on this device. The list lives in this browser only. <button type="button" id="bk">Copy a backup link</button>';
    $('yours').hidden = false;
    $('bk').onclick = function () {
      var b = this, u = location.origin + '/restore.html#' + btoa(unescape(encodeURIComponent(JSON.stringify({ a: mine.map(function (x) { return { i: x.id, n: x.name || x.id }; }) })))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(function () { b.textContent = 'Copied. Save it somewhere.'; }).catch(function () { var i = document.createElement('input'); i.value = u; i.style.width = '100%'; b.replaceWith(i); i.select(); });
    };
  });
}
get('/races.json').then(function (d) {
  var reg = ((d && d.races) || []).filter(function (r) { return r.path; }); if (!reg.length) return;
  hero(reg); races(reg); yard(reg); records(reg); duo(); plan(); live(reg);
});
get('/stats.json').then(function (s) { var p = s && s.platform; if (!p) return;
  $('score').innerHTML = [[p.races, 'races, ' + p.year_from + ' to ' + p.year_to], [p.finishes, 'finishes'], [p.finish_miles, 'miles run by finishers']].map(function (x) { return '<div><dd data-n="' + x[0] + '">' + num(x[0]) + '</dd><dt>' + esc(x[1]) + '</dt></div>'; }).join('');
  $('score').hidden = false; counters($('score'));
});
faces(); news(); calendar();
if (document.readyState === 'complete') yours(); else addEventListener('load', yours);
}());
