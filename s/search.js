/* UltraRunTrack search -- the door to 33,795 career pages.
 *
 * The homepage tells anyone who has run an ultra that their record is already here. Until
 * now the only way in was Google. This is the way in.
 *
 * Loading rules, because over half our traffic is a phone, often on course:
 *   - nothing at all is fetched until someone actually types
 *   - two characters fetch one shard (tens of KB, gzipped), never the whole 1.2MB index
 *   - shards are cached for the session, so the second search is instant
 *
 * Races come inline in index.json. There are only 108, so "badwater" or "moab" answers
 * with no extra request.
 *
 * On a miss it says how many races we have and points at the race director. Someone
 * searching for a race we do not carry is the single best signal we get about what to
 * cover next, and telling them the truth is better than an empty box.
 */
(function () {
  /* U+0300-U+036F, the combining-diacritic block. Built from an ASCII string so
     nothing between this file and the browser can corrupt the character range. */
  var COMBINING = new RegExp('[' + String.fromCharCode(0x300) + '-' +
    String.fromCharCode(0x36f) + ']', 'g');
  var mount = document.getElementById('urt-search');
  if (!mount) return;

  var IDX = null, SHARDS = {}, seq = 0, sel = -1, rows = [], loading = false;

  /* Styles ride along so a page only has to include one file and drop one div.
     Colours come from the site's own custom properties where they exist, with
     literal fallbacks so the widget still looks right on the athlete pages,
     which do not load the race stylesheet. */
  var CSS =
    '.urtsw{position:relative;max-width:520px;margin:18px 0 0}' +
    '#urtsq{width:100%;box-sizing:border-box;background:#0d1117;' +
      'border:1px solid var(--line,#232b36);border-radius:10px;color:#e8edf4;' +
      'font:inherit;font-size:16px;padding:13px 15px;outline:none;' +
      '-webkit-appearance:none;appearance:none}' +
    '#urtsq::placeholder{color:#6b7684}' +
    '#urtsq:focus{border-color:var(--go,#3fb950);box-shadow:0 0 0 3px rgba(63,185,80,.13)}' +
    '/* urt-portal-panel: reparented to <body> so no ancestor overflow can clip it '
    + '(.urt-hero must keep overflow:hidden for its -50vw scrim). Absolute in PAGE '
    + 'coordinates, so it opens downward and scrolls with the page. */'
    + '.urtsr{position:absolute;z-index:2147483000;left:0;top:0;width:320px;' +
      'background:#0d1117;border:1px solid var(--line,#232b36);border-radius:10px;' +
      'box-shadow:0 18px 44px rgba(0,0,0,.45);max-height:min(60vh,420px);overflow-y:auto;' +
      '-webkit-overflow-scrolling:touch}' +
    '.urtsh{font-family:var(--mono,ui-monospace,monospace);font-size:9px;' +
      'letter-spacing:1.3px;color:#6b7684;padding:10px 14px 6px;text-transform:uppercase}' +
    '.urtsh i{font-style:normal;color:#4d5866}' +
    '.urtsi{display:block;padding:9px 14px;text-decoration:none;border-top:1px solid ' +
      'rgba(255,255,255,.045)}' +
    '.urtsi b{display:block;font-size:14.5px;color:#e8edf4;font-weight:600}' +
    '.urtsi span{display:block;font-size:11.5px;color:#8b95a3;margin-top:1px}' +
    '.urtsi:hover,.urtsi.on{background:#161d27}' +
    '.urtsi:hover b,.urtsi.on b{color:var(--go,#3fb950)}' +
    '.urtsn{padding:14px;font-size:13px;color:#c4ccd6}' +
    '.urtsn a{color:var(--go,#3fb950);text-decoration:underline}' +
    '.urtsn span{display:block;font-size:11.5px;color:#8b95a3;margin-top:5px;line-height:1.5}' +
    '@media(max-width:640px){.urtsw{max-width:none}}';
  var st = document.createElement('style');
  st.textContent = CSS;
  document.head.appendChild(st);

  function fold(s) {
    var n = (s || '');
    /* U+0300-U+036F is the combining-diacritic block, written as escapes so no
       encoding step can corrupt it: "Aurelien" folds the same as the accented
       spelling, because a phone keyboard rarely offers the accent. */
    try { n = n.normalize('NFKD').replace(COMBINING, ''); } catch (e) {}
    return n.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  mount.innerHTML =
    '<div class="urtsw">' +
      '<input id="urtsq" type="search" autocomplete="off" autocapitalize="off"' +
      ' spellcheck="false" placeholder="Search a runner or a race"' +
      ' aria-label="Search runners and races" role="combobox" aria-expanded="false"' +
      ' aria-controls="urtsr" aria-autocomplete="list">' +
      '<div id="urtsr" class="urtsr" role="listbox" hidden></div>' +
    '</div>';

  var q = document.getElementById('urtsq');
  var out = document.getElementById('urtsr');

  /* Anchor the fixed panel under the input. Called on open, and again on scroll/resize
     because a fixed element does not travel with the page the way an absolute one does.
     Flips above the input when there is more room up there than down, so the panel is never
     stuck in a 40px sliver at the bottom of a phone screen. */
  /* The panel lives on <body>, so it is positioned in page coordinates and always opens
     downward under the input. No flip logic: flipping upward covered the hero headline,
     which is worse than a panel that runs a little long and scrolls with the page. */
  document.body.appendChild(out);

  function place() {
    if (out.hidden) return;
    var r = q.getBoundingClientRect();
    var sx = window.pageXOffset || document.documentElement.scrollLeft || 0;
    var sy = window.pageYOffset || document.documentElement.scrollTop || 0;
    out.style.left = Math.round(r.left + sx) + 'px';
    out.style.top = Math.round(r.bottom + sy + 6) + 'px';
    out.style.width = Math.round(r.width) + 'px';
  }

  function show(html) {
    out.innerHTML = html;
    out.hidden = false;
    q.setAttribute('aria-expanded', 'true');
    place();
  }
  window.addEventListener('resize', place, { passive: true });

  function hide() {
    out.hidden = true;
    q.setAttribute('aria-expanded', 'false');
    sel = -1; rows = [];
  }

  function getIndex() {
    if (IDX) return Promise.resolve(IDX);
    return fetch('/s/index.json').then(function (r) {
      if (!r.ok) throw new Error('index');
      return r.json();
    }).then(function (j) { IDX = j; return j; });
  }
  function getShard(pre) {
    if (SHARDS[pre]) return Promise.resolve(SHARDS[pre]);
    if (IDX && IDX.prefixes.indexOf(pre) < 0) { SHARDS[pre] = []; return Promise.resolve([]); }
    return fetch('/s/a-' + pre + '.json').then(function (r) {
      return r.ok ? r.json() : [];
    }).then(function (j) { SHARDS[pre] = j; return j; });
  }

  /* Every query term must prefix-match some token of the name, so "max bey" finds
     Max Beyer and so does "bey max". */
  function matches(nameFolded, terms) {
    var toks = nameFolded.split(' ');
    for (var i = 0; i < terms.length; i++) {
      var hit = false;
      for (var j = 0; j < toks.length; j++) {
        if (toks[j].indexOf(terms[i]) === 0) { hit = true; break; }
      }
      if (!hit) return false;
    }
    return true;
  }
  function score(nameFolded, qf, terms, finishes) {
    var s = 0;
    if (nameFolded === qf) s += 1000;
    else if (nameFolded.indexOf(qf) === 0) s += 400;
    if (nameFolded.split(' ')[0].indexOf(terms[0]) === 0) s += 60;
    return s + Math.min(finishes || 0, 30);
  }

  function render(qf, terms, entries, races) {
    var ath = [];
    for (var i = 0; i < entries.length; i++) {
      var e = entries[i], nf = fold(e[1]);
      if (!matches(nf, terms)) continue;
      ath.push({ path: e[0], name: e[1], fin: e[2], yrs: e[3], s: score(nf, qf, terms, e[2]) });
      if (ath.length > 400) break;
    }
    ath.sort(function (a, b) { return b.s - a.s || a.name.localeCompare(b.name); });

    var html = '', n = 0;
    rows = [];

    if (races.length) {
      html += '<div class="urtsh">Races</div>';
      races.slice(0, 4).forEach(function (r) {
        rows.push('/' + r[0]);
        html += '<a class="urtsi" role="option" href="/' + esc(r[0]) + '" data-i="' + (n++) + '">' +
          '<b>' + esc(r[1]) + '</b><span>' + esc(r[2]) + (r[3] ? ' &middot; ' + esc(r[3]) : '') +
          '</span></a>';
      });
    }
    if (ath.length) {
      html += '<div class="urtsh">Runners' +
        (ath.length > 8 ? ' <i>' + ath.length + ' matches</i>' : '') + '</div>';
      ath.slice(0, 8).forEach(function (a) {
        rows.push(a.path.charAt(0) === '/' ? a.path : '/a/' + a.path);
        var meta = a.fin === 1 ? '1 finish' : a.fin + ' finishes';
        if (!a.fin) meta = 'entered, no finish recorded';
        if (a.yrs) meta += ' &middot; ' + esc(a.yrs);
        html += '<a class="urtsi" role="option" href="' + (a.path.charAt(0) === '/' ? esc(a.path) : '/a/' + esc(a.path)) + '" data-i="' + (n++) + '">' +
          '<b>' + esc(a.name) + '</b><span>' + meta + '</span></a>';
      });
    }
    if (!html) {
      /* Say what we actually have. Someone looking for a race we do not carry is the
         clearest signal we get about what to cover next. */
      var nr = IDX && IDX.races ? IDX.races.length : 0;
      var na = IDX && IDX.athletes ? IDX.athletes.toLocaleString() : '';
      html = '<div class="urtsn">Nothing here by that name yet.' +
        (nr ? '<span>We have ' + nr + ' races and ' + na + ' runners so far. If your race is ' +
          'missing, <a href="/race-directors">tell your race director about us</a> &mdash; adding a race is free.</span>' : '') +
        '</div>';
    }
    show(html);
  }

  function run() {
    var raw = q.value.trim();
    var qf = fold(raw);
    var terms = qf.split(' ').filter(Boolean);
    if (!qf || qf.length < 2) { hide(); return; }
    var my = ++seq;

    getIndex().then(function (idx) {
      if (my !== seq) return;
      var races = (idx.races || []).filter(function (r) {
        var f = fold(r[1] + ' ' + r[3]);
        return f.indexOf(qf) >= 0 || matches(f, terms);
      });
      var pre = terms[0].slice(0, idx.min_prefix || 2);
      if (pre.length < 2) { render(qf, terms, [], races); return; }
      if (!SHARDS[pre] && !loading) { loading = true; }
      return getShard(pre).then(function (entries) {
        loading = false;
        if (my !== seq) return;
        render(qf, terms, entries, races);
      });
    }).catch(function () {
      if (my === seq) show('<div class="urtsn">Search is unavailable right now.</div>');
    });
  }

  var t = null;
  q.addEventListener('input', function () {
    clearTimeout(t);
    t = setTimeout(run, 120);
  });
  q.addEventListener('focus', function () { if (q.value.trim().length >= 2) run(); });

  q.addEventListener('keydown', function (e) {
    if (out.hidden || !rows.length) {
      if (e.key === 'Enter') e.preventDefault();
      return;
    }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      sel += (e.key === 'ArrowDown' ? 1 : -1);
      if (sel < 0) sel = rows.length - 1;
      if (sel >= rows.length) sel = 0;
      var items = out.querySelectorAll('.urtsi');
      for (var i = 0; i < items.length; i++) items[i].classList.toggle('on', i === sel);
      if (items[sel]) items[sel].scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter') {
      e.preventDefault();
      window.location.href = rows[sel >= 0 ? sel : 0];
    } else if (e.key === 'Escape') {
      hide();
    }
  });

  document.addEventListener('click', function (e) {
    if (!mount.contains(e.target)) hide();
  });
})();
