/* The live hero.
 *
 * The site's best asset is a map with real people moving across it, and it was a thumbnail
 * beside a paragraph. Someone landing here should be WATCHING something, not reading about
 * it. So the whole first screen becomes the course, drawn from the surveyed geometry we
 * already hold, with every runner currently out there plotted on it.
 *
 * Nothing here is decorative. The line is the real course polyline. Every dot is a real
 * person at the mile our estimator puts them at, the same number the leaderboard shows. If
 * the race data will not load, the hero says so rather than animating an empty map.
 *
 * Canvas rather than SVG because 3,000 course points plus a per-frame pulse on 90 dots is
 * cheap in canvas and janky in DOM.
 */
(function () {
  var host = document.getElementById('urt-hero-canvas');
  if (!host) return;
  /* The race the page shipped hand-written copy for. */
  var DEFAULT_RACE = host.getAttribute('data-race') || 'badwater-135';
  function esc(t) {
    return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  var cv = document.createElement('canvas');
  cv.setAttribute('aria-hidden', 'true');
  host.appendChild(cv);
  var ctx = cv.getContext('2d');

  var COURSE = null, FIELD = [], W = 0, H = 0, DPR = 1;
  var t0 = performance.now();
  var reduced = window.matchMedia &&
                window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = host.clientWidth; H = host.clientHeight;
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    project();
  }

  var P = null;
  function project() {
    if (!COURSE || !COURSE.polyline || !COURSE.polyline.length) { P = null; return; }
    var pts = COURSE.polyline;
    var la0 = 1e9, la1 = -1e9, lo0 = 1e9, lo1 = -1e9;
    for (var i = 0; i < pts.length; i++) {
      var p = pts[i];
      if (p[0] < la0) la0 = p[0]; if (p[0] > la1) la1 = p[0];
      if (p[1] < lo0) lo0 = p[1]; if (p[1] > lo1) lo1 = p[1];
    }
    /* Longitude degrees shrink with latitude, so without this the course is stretched
       sideways and stops looking like the place it is. */
    var kx = Math.cos(((la0 + la1) / 2) * Math.PI / 180);
    var gw = (lo1 - lo0) * kx, gh = (la1 - la0);
    /* Composition, not just fit. On a wide screen the headline owns the left, so the
       course is pushed into the right of the frame and scaled up; the line running
       through the middle of the words was the single worst thing about the first pass.
       On a phone the text stacks over it, so it centres instead. */
    var wide = W > 860;
    var fieldW = wide ? W * 0.60 : W;
    var offX = wide ? W * 0.335 : 0;
    /* Generous padding because the runners cluster at the finish and their pulse rings
       reach ~26px; at a tighter margin the live cluster clipped on the right edge, which
       is the one thing on this screen that must not be cut off. */
    var pad = Math.min(fieldW, H) * 0.15;
    var s = Math.min((fieldW - pad * 2) / (gw || 1), (H - pad * 2) / (gh || 1));
    var ox = offX + (fieldW - gw * s) / 2;
    var oy = (H - gh * s) / 2 + (wide ? -H * 0.06 : 0);
    /* X is mirrored so the START is on the left and the FINISH on the right, the way
       anyone reads a race. Geographically Badwater runs east to west, so a north-up
       drawing puts the finish on the left -- which buried the live runners, who are
       nearly always near the finish, underneath the headline. This is a route diagram
       with no compass on it, not a map; the race page has the real north-up map. */
    P = function (lat, lon) {
      return [ox + (lo1 - lon) * kx * s, H - (oy + (lat - la0) * s)];
    };
  }

  /* mile -> a point on the course, the same way the race page places a runner. */
  function atMile(mi) {
    if (!COURSE || !P) return null;
    var pts = COURSE.polyline, lo = 0, hi = pts.length - 1;
    if (mi <= pts[0][2]) return P(pts[0][0], pts[0][1]);
    if (mi >= pts[hi][2]) return P(pts[hi][0], pts[hi][1]);
    while (lo < hi - 1) {
      var m = (lo + hi) >> 1;
      if (pts[m][2] < mi) lo = m; else hi = m;
    }
    var a = pts[lo], b = pts[hi];
    var f = (b[2] - a[2]) ? (mi - a[2]) / (b[2] - a[2]) : 0;
    return P(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f);
  }

  function draw(now) {
    if (!P) { requestAnimationFrame(draw); return; }
    var el = (now - t0) / 1000;
    ctx.clearRect(0, 0, W, H);

    var pts = COURSE.polyline;
    /* The course draws itself once over 2.2s, then stays. */
    var reveal = reduced ? 1 : Math.min(1, el / 2.2);
    var upto = Math.max(2, Math.floor(pts.length * reveal));

    /* Glow underneath, hairline on top. Two passes is what stops a 1px line on a dark
       field from looking like a scratch. */
    ctx.lineJoin = ctx.lineCap = 'round';
    ctx.beginPath();
    for (var i = 0; i < upto; i++) {
      var q = P(pts[i][0], pts[i][1]);
      if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]);
    }
    /* Four passes. A single hairline on black reads as a chart axis; the wide soft
       passes underneath are what make it read as a route with air around it. */
    ctx.strokeStyle = 'rgba(255,110,20,.10)'; ctx.lineWidth = 26; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,122,26,.20)'; ctx.lineWidth = 12; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,158,80,.62)'; ctx.lineWidth = 4.2; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,232,205,.98)'; ctx.lineWidth = 1.5; ctx.stroke();

    /* Checkpoints. Small, unlabelled: this is atmosphere, the race page has the detail. */
    if (COURSE.stations && reveal > .55) {
      for (var s = 0; s < COURSE.stations.length; s++) {
        var st = COURSE.stations[s];
        if (st.lat == null) continue;
        var c = P(st.lat, st.lon);
        ctx.beginPath(); ctx.arc(c[0], c[1], 2.6, 0, 7);
        ctx.fillStyle = 'rgba(255,255,255,.34)'; ctx.fill();
      }
    }

    /* The people. */
    if (reveal >= 1 || reduced) {
      for (var r = 0; r < FIELD.length; r++) {
        var run = FIELD[r];
        var pos = atMile(run.mile);
        if (!pos) continue;
        var ph = (el * 1.3 + r * 0.37) % 1;
        if (!reduced) {
          /* Two expanding rings per runner. One reads as a dot; a ring leaving it reads
             as a heartbeat, which is what these actually are. */
          var pr = 6 + ph * 20;
          ctx.beginPath(); ctx.arc(pos[0], pos[1], pr, 0, 7);
          ctx.strokeStyle = 'rgba(120,225,255,' + ((1 - ph) * 0.42).toFixed(3) + ')';
          ctx.lineWidth = 1.6; ctx.stroke();
          ctx.beginPath(); ctx.arc(pos[0], pos[1], 6 + ph * 9, 0, 7);
          ctx.fillStyle = 'rgba(53,190,255,' + ((1 - ph) * 0.20).toFixed(3) + ')';
          ctx.fill();
        }
        var rad = run.lead ? 6.5 : 5;
        ctx.beginPath(); ctx.arc(pos[0], pos[1], rad + 2.4, 0, 7);
        ctx.fillStyle = 'rgba(8,14,22,.9)'; ctx.fill();
        ctx.beginPath(); ctx.arc(pos[0], pos[1], rad, 0, 7);
        ctx.fillStyle = run.lead ? '#ffffff' : '#8ae9ff'; ctx.fill();
        if (run.lead) {
          ctx.beginPath(); ctx.arc(pos[0], pos[1], rad + 5, 0, 7);
          ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = 1.6; ctx.stroke();
        }
      }
    }
    requestAnimationFrame(draw);
  }

  /* urt-follow-live: pick whichever race actually has people on course rather than the
     one that happened to be hardcoded. Badwater ends while OF700 runs to 1 August, and
     without this the hero would have gone quiet with a live race still on. */
  function pickRace() {
    var fallback = host.getAttribute('data-race') || 'badwater-135';
    return fetch('/races.json?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (reg) {
        var live = ((reg && reg.races) || []).filter(function (x) {
          return x.status === 'live' && x.path;
        });
        /* No race is listed as live at all. That used to return the hardcoded fallback,
           which quietly loaded a finished race's course and drew it with an empty field:
           a black rectangle with a faint line and nobody on it, which is what the homepage
           showed on every one of the ~300 days a year nothing is running. Returning null
           hands control to the replay instead. A genuine fetch failure still falls back,
           via the catch at the bottom, because then we know nothing rather than know it is
           quiet. */
        if (!live.length) return null;
        return Promise.all(live.map(function (x) {
          var slug = String(x.path).replace(/\/$/, '');
          return fetch('/' + slug + '/live.json?t=' + Date.now(), { cache: 'no-store' })
            .then(function (r) { return r.ok ? r.json() : null; })
            .then(function (d) {
              var c = (d && d.counts) || {};
              return { slug: slug, name: x.name || slug,
                       out: (c.running || 0) + (c.due || 0) };
            }).catch(function () { return { slug: slug, name: slug, out: 0 }; });
        })).then(function (all) {
          all = all.filter(function (x) { return x.out > 0; });
          if (!all.length) return null;                     /* nothing is running */
          /* Rank by who is actually being WATCHED, not by who has the biggest field.
             Sorting on field size alone put a 49-runner race in Norway ahead of
             Badwater in its final hours, which is not what the audience is here for.
             viewers.json already counts viewers per race; runners break the tie. */
          return fetch('/viewers.json?t=' + Date.now(), { cache: 'no-store' })
            .then(function (r) { return r.ok ? r.json() : null; })
            .then(function (v) {
              var by = (v && v.by_race) || {};
              all.forEach(function (x) { x.watching = by[x.slug] || 0; });
              all.sort(function (a, b) {
                return (b.watching - a.watching) || (b.out - a.out);
              });
              CURRENT = all[0];
              return all[0].slug;
            }).catch(function () {
              all.sort(function (a, b) { return b.out - a.out; });
              CURRENT = all[0];
              return all[0].slug;
            });
        });
      }).catch(function () { return fallback; });
  }

  /* The badge and the button are static markup and were still saying LIVE NOW over a
     headline that had just announced the race was finished. */
  function dressFor(raceName) {
    var eb = document.querySelector('.urt-eyebrow');
    var cta = document.querySelector('.urt-hero-cta .urt-btn');
    if (raceName) {
      if (eb) eb.innerHTML = '<i></i>Live now &middot; ' + raceName;
      if (cta) { cta.textContent = 'Watch it live'; cta.setAttribute('href', '/' + CURRENT.slug + '/'); }
      /* The headline is hand-written for the page's default race and names Death Valley.
         When the hero follows a DIFFERENT race the words have to follow too, or the page
         reads "0 runners are crossing Death Valley right now" while the map shows a race
         in Norway. Any race other than the default gets a plain template. */
      if (CURRENT && CURRENT.slug !== DEFAULT_RACE) {
        var h1 = document.getElementById('hero-h1');
        if (h1) {
          h1.innerHTML = '<span id="runners-running">' + CURRENT.out + '</span> runners are '
            + 'out on <em>' + esc(CURRENT.name) + '</em> right now.';
        }
        var sub = document.getElementById('hero-sub');
        if (sub) {
          sub.textContent = 'Every runner on the course, checkpoint to checkpoint, for as '
            + 'long as they are out there. Their crews get a page telling them where to be '
            + 'next. Free. No app. No login.';
        }
      }
    } else {
      if (eb) { eb.innerHTML = 'The archive'; eb.classList.add('urt-quiet'); }
      /* #races does not exist on the page. The replay archive section is #replays, so
         the one button that only ever appears when nothing is live would have scrolled
         nowhere. */
      if (cta) { cta.textContent = 'Browse every race'; cta.setAttribute('href', '#replays'); }
    }
  }

  var CURRENT = null;

  function load() {
    pickRace().then(function (race) {
      if (!race) {
        /* Nothing is live. Rather than hide the canvas and leave a black rectangle where
           the product should be, replay a real race from its own checkpoint splits.
           See hero-replay.js. If that cannot find a race with course geometry it falls
           back to the quiet archive state, which is what used to happen unconditionally. */
        dressFor(null);
        if (typeof window.__urtStartReplay === 'function') {
          window.__urtStartReplay({
            host: host,
            esc: esc,
            setField: function (f) { FIELD = f; },
            onCourse: function (course) {
              COURSE = course;
              host.classList.add('urt-hero-ready', 'urt-hero-replay');
              resize();
              requestAnimationFrame(draw);
            }
          });
        } else {
          host.classList.add('urt-hero-nodata');
        }
        return;
      }
      dressFor(CURRENT ? CURRENT.name : null);
      host.setAttribute('data-race', race);
      return loadRace(race);
    });
  }

  function loadRace(race) {
    return Promise.all([
      fetch('/' + race + '/course.json').then(function (r) { return r.ok ? r.json() : null; }),
      fetch('/' + race + '/live.json?t=' + Date.now(), { cache: 'no-store' })
        .then(function (r) { return r.ok ? r.json() : null; })
    ]).then(function (res) {
      COURSE = res[0];
      var live = res[1];
      if (!COURSE || !COURSE.polyline) { host.classList.add('urt-hero-nodata'); return; }
      if (live && live.runners) {
        var out = live.runners.filter(function (r) {
          return (r.status === 'running' || r.status === 'due') && r.mile != null;
        });
        out.sort(function (a, b) { return b.mile - a.mile; });
        if (out.length) out[0].lead = true;
        FIELD = out;
      }
      host.classList.add('urt-hero-ready');
      resize();
      requestAnimationFrame(draw);
    }).catch(function () { host.classList.add('urt-hero-nodata'); });
  }

  var rt;
  window.addEventListener('resize', function () {
    clearTimeout(rt); rt = setTimeout(resize, 140);
  });
  load();
  /* Keep the dots honest while someone sits on the page. */
  setInterval(function () {
    /* A replay owns FIELD frame by frame; re-polling a finished race would stamp an empty
       field over it once a minute and the dots would vanish. */
    if (host.classList.contains('urt-hero-replay')) return;
    var race = host.getAttribute('data-race') || 'badwater-135';
    fetch('/' + race + '/live.json?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (live) {
        if (!live || !live.runners) return;
        var out = live.runners.filter(function (r) {
          return (r.status === 'running' || r.status === 'due') && r.mile != null;
        });
        out.sort(function (a, b) { return b.mile - a.mile; });
        if (out.length) out[0].lead = true;
        FIELD = out;
      }).catch(function () {});
  }, 60000);
})();
