// Sponsors page: "Preview your brand". The typed name is only written into the page as text.
// Nothing is stored, sent or logged.
(function () {
  var input = document.getElementById('bz-brand');
  if (!input) return;
  var slots = document.querySelectorAll('[data-brand]');
  function show() {
    var name = input.value.trim() || 'Your brand';
    for (var i = 0; i < slots.length; i++) slots[i].textContent = name;
  }
  input.addEventListener('input', show);
  show(); // a browser may restore the field on back or reload
  window.addEventListener('pageshow', show);
})();
