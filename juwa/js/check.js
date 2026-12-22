/* The website check: each yes grows part of the tree, and the button's message follows. */
(function () {
  'use strict';

  var Juwa = window.Juwa;
  var section = document.getElementById('check');
  if (!Juwa || !section) return;

  var form = section.querySelector('.check-form');
  var business = section.querySelector('#check-business');
  var noSite = section.querySelector('#check-nosite');
  var questions = section.querySelector('.check-questions');
  var result = section.querySelector('.check-result');
  var send = section.querySelector('.btn-primary');
  var tree = section.querySelector('.check-tree svg');
  var dock = section.querySelector('.check-dock');
  var dockText = dock.querySelector('p');

  /* A small copy of the tree for phones, where the big one scrolls away. Its fills still
     point at the big tree's gradients. */
  var small = tree.cloneNode(true);
  small.querySelector('defs').remove();
  dockText.before(small);

  function answers() {
    var given = {};
    Juwa.QUESTIONS.forEach(function (q) {
      var chosen = form.querySelector('input[name="check-' + q.id + '"]:checked');
      if (chosen) given[q.id] = chosen.value;
    });
    return given;
  }

  function update() {
    var none = noSite.checked;
    var given = answers();

    questions.hidden = none;
    result.hidden = none;
    section.querySelectorAll('[data-leaf]').forEach(function (group) {
      group.classList.toggle('is-grown', !none && given[group.dataset.leaf] === 'yes');
    });

    /* Written only on change, so the live region does not repeat itself. */
    var text = Juwa.checkResult(given).text;
    if (result.textContent !== text) result.textContent = dockText.textContent = text;

    send.href = Juwa.waLink(Juwa.checkMessage({ business: business.value, noSite: none, answers: given }));
    place();
  }

  /* The small tree shows only while the questions run past the top of the screen. */
  function place() {
    var box = questions.getBoundingClientRect();
    dock.hidden = !(box.height && box.top < 0 && box.bottom > 120);
  }

  /* Never leave a control reached by keyboard underneath it. A press must not scroll, or
     the row moves away before the button is let go and the click is lost. */
  var pressing = false;
  document.addEventListener('pointerdown', function () { pressing = true; }, true);
  document.addEventListener('keydown', function () { pressing = false; }, true);
  questions.addEventListener('focusin', function (event) {
    if (pressing) return;
    var target = event.target.closest('fieldset') || event.target;
    window.requestAnimationFrame(function () {
      place();
      if (!dock.offsetHeight) return;
      var gap = target.getBoundingClientRect().top - dock.getBoundingClientRect().height - 8;
      if (gap < 0) window.scrollBy({ top: gap, behavior: 'instant' });
    });
  });

  form.addEventListener('input', update);
  form.addEventListener('change', update);
  form.addEventListener('submit', function (event) { event.preventDefault(); });
  window.addEventListener('scroll', place, { passive: true });
  window.addEventListener('resize', place);
  window.addEventListener('pageshow', update);

  section.querySelectorAll('[data-check-js]').forEach(function (el) { el.hidden = false; });
  update();
  /* Only now, so the tree does not shrink away in front of the visitor on load. */
  window.requestAnimationFrame(function () { section.classList.add('is-live'); });
})();
