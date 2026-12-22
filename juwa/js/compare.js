/* Before and after: without this script the two pages sit one above the other.
   With it they are stacked, and the range input decides how much of "before" covers "after". */
(function () {
  'use strict';

  document.querySelectorAll('.compare').forEach(function (compare) {
    var views = compare.querySelector('.compare-views');
    var range = compare.querySelector('.compare-range');
    var divide = compare.querySelector('.compare-divide');

    function update() {
      var shown = Number(range.value);
      views.style.setProperty('--pos', shown + '%');
      views.style.setProperty('--rest', (100 - shown) + '%');
      range.setAttribute('aria-valuetext', shown + '% before, ' + (100 - shown) + '% after');
    }

    range.addEventListener('input', update);
    range.addEventListener('change', update);
    window.addEventListener('pageshow', update);

    compare.classList.add('is-live');
    range.hidden = false;
    divide.hidden = false;
    update();
  });
})();
