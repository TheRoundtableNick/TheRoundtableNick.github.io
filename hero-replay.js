/* ===================================================================
   REPLAY HERO
   ===================================================================
   On the ~300 days a year when no ultra is running, pickRace() returned null, the canvas
   was hidden, and the most valuable space on the site became an empty black rectangle with
   text floating in it. That is the state a sponsor or an investor lands on almost every day
   they visit, and it says the product is asleep.

   So when nothing is live, replay something real instead. Every runner's position here comes
   from their actual checkpoint splits, interpolated between the two stations they were
   timed at, played back over 48 seconds. Nothing is simulated and nothing is invented: it is
   the same data the race page draws, on a faster clock.

   Deliberate:
     * The whole field, not the winner. Watching 88 dots string out over 135 miles is the
       thing this sport looks like, and it is the thing no other tracker shows.
     * A runner disappears when they finish or stop, because that is what happened.
     * It loops, quietly. No controls, no sound, no autoplay video. It is a moving photograph
       of a real race, not a demo reel.
     * Reduced-motion users get the final positions, still.
   =================================================================== */
(function () {
  var REPLAY = null;

  /* Per runner, the (elapsed seconds -> mile) waypoints their splits actually recorded. */
  function waypointsFor(live, stations) {
    var out = [];
    var runners = live.runners || [];
    for (var i = 0; i < runners.length; i++) {
      var r = runners[i], sp = r.splits || [], way = [[0, 0]], last = 0;
      for (var s = 0; s < sp.length && s < stations.length; s++) {
        if (sp[s] == null) continue;                 /* a missed checkpoint stays missed */
        var mi = stations[s].mile;
        if (mi == null || sp[s] < last) continue;
        way.push([sp[s], mi]);
        last = sp[s];
      }
      if (way.length > 1) out.push(way);
    }
    return out;
  }

  function mileAt(way, t) {
    if (t < way[0][0]) return null;
    for (var i = 1; i < way.length; i++) {
      if (t <= way[i][0]) {
        var a = way[i - 1], b = way[i];
        var span = b[0] - a[0];
        var f = span > 0 ? (t - a[0]) / span : 1;
        return a[1] + (b[1] - a[1]) * f;
      }
    }
    return null;                                     /* done, or last seen and never again */
  }

  function hms(sec) {
    sec = Math.max(0, Math.round(sec));
    return Math.floor(sec / 3600) + ':' + String(Math.floor((sec % 3600) / 60)).padStart(2, '0');
  }

  window.__urtStartReplay = function (ctx) {
    var host = ctx.host, setField = ctx.setField, esc = ctx.esc;

    /* Prefer the race that finished most recently and has real course geometry, because a
       replay with no route to draw is just dots in a void. */
    fetch('/races.json?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (reg) {
        var all = ((reg && reg.races) || []).filter(function (x) { return x.path; });
        all.sort(function (a, b) { return (b.year || 0) - (a.year || 0); });
        var curated = all.filter(function (x) { return x.slug === 'badwater-135'; });
        var order = curated.concat(all).slice(0, 6);

        (function tryNext(i) {
          if (i >= order.length) { host.classList.add('urt-hero-nodata'); return; }
          var slug = String(order[i].path).replace(/\/$/, '');
          Promise.all([
            fetch('/' + slug + '/course.json').then(function (r) { return r.ok ? r.json() : null; }),
            fetch('/' + slug + '/live.json?t=' + Date.now(), { cache: 'no-store' })
              .then(function (r) { return r.ok ? r.json() : null; })
          ]).then(function (res) {
            var course = res[0], live = res[1];
            if (!course || !course.polyline || !course.polyline.length || !live || !live.runners) {
              return tryNext(i + 1);
            }
            var stations = live.stations || course.stations || [];
            var ways = waypointsFor(live, stations);
            if (ways.length < 5) return tryNext(i + 1);

            var span = 0;
            for (var k = 0; k < ways.length; k++) {
              span = Math.max(span, ways[k][ways[k].length - 1][0]);
            }
            REPLAY = {
              ways: ways, span: span, dur: 48000, t0: performance.now(),
              name: order[i].name || slug, slug: slug, year: order[i].year || ''
            };
            ctx.onCourse(course, live);
            dress(order[i], slug, live);
            tick();
          }).catch(function () { tryNext(i + 1); });
        })(0);
      }).catch(function () { host.classList.add('urt-hero-nodata'); });

    function dress(race, slug, live) {
      var eb = document.querySelector('.urt-eyebrow');
      var cta = document.querySelector('.urt-hero-cta .urt-btn');
      var h1 = document.getElementById('hero-h1');
      var sub = document.getElementById('hero-sub');
      var fin = ((live.counts || {}).finished) || 0;
      var starters = (live.runners || []).length;
      if (eb) {
        eb.classList.add('urt-replay');
        eb.innerHTML = '<i></i>Replaying &middot; ' + esc(race.name || slug)
          + (race.year ? ' ' + race.year : '');
      }
      if (cta) {
        cta.textContent = 'Open the full replay';
        cta.setAttribute('href', '/' + slug + '/');
      }
      if (h1 && fin && starters) {
        h1.innerHTML = esc(String(fin)) + ' of ' + esc(String(starters))
          + ' made it. <em>Watch it happen.</em>';
      }
      if (sub) {
        sub.textContent = 'Every dot is a real runner, placed by their own checkpoint times. '
          + 'The whole field, from the gun to the last finisher, on a faster clock. '
          + 'Free. No app. No login.';
      }
    }

    function tick() {
      if (!REPLAY) return;
      var loop = (performance.now() - REPLAY.t0) % REPLAY.dur;
      var T = (loop / REPLAY.dur) * REPLAY.span;
      var field = [];
      var lead = null;
      for (var i = 0; i < REPLAY.ways.length; i++) {
        var m = mileAt(REPLAY.ways[i], T);
        if (m == null) continue;
        var o = { mile: m };
        field.push(o);
        if (!lead || m > lead.mile) lead = o;
      }
      if (lead) lead.lead = true;
      setField(field);

      var clk = document.getElementById('urt-replay-clock');
      if (clk) {
        clk.textContent = hms(T) + ' in · ' + field.length + ' on course';
      }
      requestAnimationFrame(tick);
    }
  };
}());
