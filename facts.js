/* The archive, saying something.
 *
 * The site held 32 years of results and never noticed anything about them, which is the
 * whole reason it read as a database with a paint job. This surfaces one computed fact at
 * a time, from facts.json, which is generated from the results and contains nothing
 * written by hand.
 *
 * A different fact on each visit, on purpose. It is the cheapest honest reason to come
 * back to a site on the 300 days a year when nothing is running.
 *
 * Deliberately not a carousel and not on a timer. It does not move while you read it. You
 * get one, and a quiet control to see another if you want one.
 */
(function () {
  var mount = document.getElementById('urt-fact');
  if (!mount) return;

  function esc(t) {
    return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  var FACTS = [], i = 0;

  function paint() {
    if (!FACTS.length) return;
    var f = FACTS[i % FACTS.length];
    var body = esc(f.text);
    /* Where the fact is about a person, their page is one click away. That is the whole
       retention loop in a sentence: notice something, then hand them the record. */
    if (f.path) {
      body = '<a href="/a/' + esc(f.path) + '">' + body + '</a>';
    }
    mount.innerHTML =
      '<div class="factwrap">' +
        '<span class="factlabel">From the archive</span>' +
        '<p class="factbody">' + body + '</p>' +
        (f.detail ? '<p class="factdetail">' + esc(f.detail) + '</p>' : '') +
        '<button type="button" class="factmore">Tell me another</button>' +
      '</div>';
    var btn = mount.querySelector('.factmore');
    if (btn) btn.addEventListener('click', function () { i++; paint(); });
  }

  fetch('/facts.json?t=' + Date.now(), { cache: 'no-store' })
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (d) {
      if (!d || !d.facts || !d.facts.length) return;
      FACTS = d.facts;
      /* Start somewhere different each visit rather than always at the top. */
      i = Math.floor(((Date.now() / 60000) | 0) % FACTS.length);
      paint();
    })
    .catch(function () { /* the band simply stays empty */ });
})();
