/* Contact: a live preview of the WhatsApp message, built from the same text that is sent. */
(function () {
  'use strict';

  var Juwa = window.Juwa;
  var section = document.getElementById('contact');
  if (!Juwa || !section) return;

  var form = section.querySelector('.contact-form');
  var need = form.elements.need;
  var send = section.querySelector('.btn-primary');
  var heading = section.querySelector('h2');
  var cells = section.querySelectorAll('[data-preview]');
  var GREETING = Juwa.enquiryMessage({});

  /* The value exactly as the message will carry it: that field alone, less greeting and label. */
  function sent(key, value) {
    var only = {};
    only[key] = value;
    var line = Juwa.enquiryMessage(only).slice(GREETING.length).replace(/^\n+/, '');
    return line.slice(line.indexOf(': ') + 2);
  }

  function update() {
    var values = {};
    cells.forEach(function (cell) {
      var key = cell.dataset.preview;
      values[key] = form.elements[key].value;
      cell.textContent = values[key].trim() ? sent(key, values[key]) : '';
    });
    send.href = Juwa.waLink(Juwa.enquiryMessage(values));
  }

  /* A link such as <a href="#contact" data-need="A mobile app"> fills in the choice. */
  document.addEventListener('click', function (event) {
    var link = event.target.closest('a[data-need]');
    if (!link || link.getAttribute('href') !== '#contact') return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

    var known = Array.prototype.some.call(need.options, function (option) {
      return option.value === link.dataset.need;
    });
    if (known) need.value = link.dataset.need;
    update();

    /* After the jump, which would otherwise take focus away. The heading rather than a field,
       so a phone does not throw up its keyboard; Tab goes on to the first field. */
    window.setTimeout(function () { heading.focus({ preventScroll: true }); }, 0);
  });

  form.addEventListener('input', update);
  form.addEventListener('change', update);
  form.addEventListener('submit', function (event) { event.preventDefault(); });
  window.addEventListener('pageshow', update);

  section.querySelectorAll('[data-contact-js]').forEach(function (el) { el.hidden = false; });
  update();
})();
