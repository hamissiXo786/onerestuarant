/* All message text for the site. Pure functions, no DOM, so it can be unit tested. */
(function () {
  'use strict';

  var WHATSAPP = 'https://wa.me/27814892374';
  var DETAILS_LIMIT = 600;

  var QUESTIONS = [
    { id: 'phone', ask: 'Does it work properly on a phone?', label: 'Works on a phone' },
    { id: 'speed', ask: 'Does it load in a few seconds?', label: 'Loads quickly' },
    { id: 'contact', ask: 'Do the contact buttons actually work?', label: 'Contact button works' },
    { id: 'current', ask: 'Is everything on it up to date?', label: 'Up to date' },
    { id: 'google', ask: 'Does it come up when you search for it on Google?', label: 'Shows on Google' }
  ];

  /* encodeURIComponent throws on half of a surrogate pair, so swap any for U+FFFD. */
  function waLink(text) {
    var safe = String(text).replace(
      /[\uD800-\uDBFF][\uDC00-\uDFFF]|([\uD800-\uDFFF])/g,
      function (match, lone) { return lone ? '\uFFFD' : match; }
    );
    return WHATSAPP + '?text=' + encodeURIComponent(safe);
  }

  function oneLine(value) {
    return String(value || '').replace(/\s+/g, ' ').trim();
  }

  /* Keep line breaks, and stop before any character that would pass the limit whole. */
  function paragraph(value) {
    var text = String(value || '').replace(/\r\n?/g, '\n').trim();
    if (text.length <= DETAILS_LIMIT) return text;

    var parts = typeof Intl !== 'undefined' && Intl.Segmenter
      ? Array.from(new Intl.Segmenter().segment(text), function (s) { return s.segment; })
      : Array.from(text);
    var kept = '';
    for (var i = 0; i < parts.length && kept.length + parts[i].length <= DETAILS_LIMIT; i++) {
      kept += parts[i];
    }
    return kept.trim();
  }

  function answerWord(answer) {
    if (answer === 'yes') return 'Yes';
    if (answer === 'no') return 'No';
    return 'Not sure';
  }

  function checkMessage(input) {
    var data = input || {};
    var answers = data.answers || {};
    var business = oneLine(data.business);
    var lines = business ? ['Business: ' + business] : [];
    var answered = QUESTIONS.some(function (q) { return answers[q.id]; });

    if (data.noSite) {
      lines.push("I don't have a website yet.");
    } else if (business || answered) {
      QUESTIONS.forEach(function (q) {
        lines.push(q.label + ': ' + answerWord(answers[q.id]));
      });
    } else {
      lines.push('Hi Hamissi, please check my website.');
    }
    return 'CHECK\n\n' + lines.join('\n');
  }

  function checkResult(answers) {
    var given = answers || {};
    var yes = 0;
    var answered = 0;
    QUESTIONS.forEach(function (q) {
      if (given[q.id] === 'yes') yes++;
      if (given[q.id] === 'yes' || given[q.id] === 'no') answered++;
    });

    var text;
    if (answered === 0) {
      text = 'Answer what you can. Not sure is fine too.';
    } else if (answered < QUESTIONS.length) {
      text = answered + ' of ' + QUESTIONS.length + ' so far.';
    } else if (yes === QUESTIONS.length) {
      text = 'All five. Your site is in good shape. I can still look for what you might have missed.';
    } else if (yes >= 3) {
      text = "Good roots, a few gaps. Send it to me and I'll tell you what to fix first.";
    } else {
      text = "Your site is probably costing you customers. Send it to me and I'll tell you what to fix first.";
    }
    return { yes: yes, answered: answered, text: text };
  }

  function enquiryMessage(input) {
    var data = input || {};
    var fields = [
      ['Name', oneLine(data.name)],
      ['Business', oneLine(data.business)],
      ['I need', oneLine(data.need)],
      ['Details', paragraph(data.details)]
    ];
    var lines = fields
      .filter(function (field) { return field[1]; })
      .map(function (field) { return field[0] + ': ' + field[1]; });

    var greeting = "Hi Hamissi, I'd like to talk about a project.";
    return lines.length ? greeting + '\n\n' + lines.join('\n') : greeting;
  }

  var Juwa = {
    waLink: waLink,
    QUESTIONS: QUESTIONS,
    checkMessage: checkMessage,
    checkResult: checkResult,
    enquiryMessage: enquiryMessage
  };

  if (typeof window !== 'undefined') window.Juwa = Juwa;
  if (typeof module !== 'undefined') module.exports = Juwa;
})();
