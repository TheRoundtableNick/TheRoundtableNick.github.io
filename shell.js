/* shell.js: the phone menu and search buttons, and a search hint that fits its box. */
(function () {
  var hd = document.querySelector('.sh-hd');
  if (!hd) return;
  var m = hd.querySelector('[data-sh=menu]'), f = hd.querySelector('[data-sh=find]');
  function set(which) {
    hd.classList.toggle('menu', which === 'menu');
    hd.classList.toggle('find', which === 'find');
    if (m) m.setAttribute('aria-expanded', which === 'menu');
    if (f) f.setAttribute('aria-expanded', which === 'find');
    if (which === 'find') { var q = document.getElementById('urtsq'); if (q) q.focus(); }
  }
  if (m) m.addEventListener('click', function () { set(hd.classList.contains('menu') ? '' : 'menu'); });
  if (f) f.addEventListener('click', function () { set(hd.classList.contains('find') ? '' : 'find'); });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    var back = hd.classList.contains('menu') ? m : hd.classList.contains('find') ? f : null;
    set(''); if (back) back.focus();
  });
  function hint() {
    var q = document.getElementById('urtsq');
    if (q) q.placeholder = 'Search runners and races';
  }
  hint(); window.addEventListener('load', hint);
}());
