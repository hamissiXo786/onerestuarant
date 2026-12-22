/* Hero demo: an order chat piles up, folds away, and one tidy message lands.
   Without this script the finished message is already on the page. */
(function () {
  'use strict';

  var root = document.getElementById('top');
  var stage = root && root.querySelector('.stage');
  if (!stage) return;

  /* C is the customer, Y is you, the business. */
  var CHATS = {
    bakery: [
      ['C', 'Hi do u make cakes'],
      ['Y', 'Hi! Yes we do. For when?'],
      ['C', 'Saturday'],
      ['C', 'Or Sunday actually'],
      ['Y', 'How many people?'],
      ['C', '20ish. Maybe 25'],
      ['Y', 'Which flavour?'],
      ['C', 'What do u have']
    ],
    driving: [
      ['C', 'Hi how much for lessons'],
      ['Y', 'Hi, manual or automatic?'],
      ['C', 'Manual i think'],
      ['Y', "Do you have your learner's?"],
      ['C', 'Yes'],
      ['C', 'Can i start tomorrow'],
      ['Y', 'What time suits you?'],
      ['C', 'After work']
    ]
  };

  /* When each message arrives (ms): it starts politely and speeds up. */
  var ARRIVE = [0, 1000, 1900, 2500, 3050, 3550, 4000, 4400];
  var FOLD_AFTER = 1000;
  var FOLD_TIME = 520;
  var LAND_TIME = 900;

  /* How untidy each bubble sits: tilt in degrees, and how far in from its own side in px. */
  var MESS = [[-3.5, 4], [2.5, 2], [-1.5, 34], [4, 10], [-4, 30], [3, 40], [-4.5, 4], [3.5, 18]];

  var chat = stage.querySelector('.stage-chat');
  var count = root.querySelector('.demo-count');
  var switcher = root.querySelector('.hero-switch');
  var replay = root.querySelector('.hero-replay');
  var motion = window.matchMedia('(prefers-reduced-motion: reduce)');

  var business = 'bakery';
  var run = null;
  var watcher = null;

  /* One button: it ends the chat while it plays, and plays it again after. */
  function setPlaying(on) {
    replay.textContent = on ? 'Skip' : 'Play again';
  }

  function setCount(n) {
    count.textContent = n + (n === 1 ? ' message' : ' messages');
  }

  /* One token per run. Cancelling it clears every timer that run started. */
  function newRun() {
    var timers = [];
    return {
      after: function (ms, step) { timers.push(window.setTimeout(step, ms)); },
      cancel: function () { timers.forEach(window.clearTimeout); }
    };
  }

  function stop() {
    if (run) run.cancel();
    run = null;
    if (watcher) watcher.disconnect();
    watcher = null;
  }

  /* The finished state: one message, the ticket. */
  function finish() {
    stop();
    chat.textContent = '';
    stage.classList.remove('is-chatting', 'is-landing');
    setCount(1);
    setPlaying(false);
  }

  function bubble(message, i) {
    var el = document.createElement('p');
    el.className = message[0] === 'Y' ? 'bubble you' : 'bubble';
    el.textContent = message[1];
    el.style.setProperty('--tilt', MESS[i][0] + 'deg');
    el.style.setProperty('--x', (message[0] === 'Y' ? -MESS[i][1] : MESS[i][1]) + 'px');
    return el;
  }

  /* Point every bubble at the middle of the stage, then let the styles move it there. */
  function fold(bubbles) {
    var middle = chat.offsetTop + chat.offsetHeight / 2;
    var centre = chat.offsetLeft + chat.offsetWidth / 2;
    bubbles.forEach(function (el) {
      el.style.setProperty('--fold-x', (centre - el.offsetLeft - el.offsetWidth / 2) + 'px');
      el.style.setProperty('--fold-y', (middle - el.offsetTop - el.offsetHeight / 2) + 'px');
      el.classList.remove('is-in');
      el.classList.add('is-folding');
    });
  }

  function start() {
    stop();
    if (motion.matches) {
      finish();
      return;
    }

    chat.textContent = '';
    stage.classList.remove('is-landing');
    stage.classList.add('is-chatting');
    setPlaying(true);
    var bubbles = CHATS[business].map(bubble);
    bubbles.forEach(function (el) { chat.appendChild(el); });
    /* The first one is there from the start, so a waiting stage is never empty. */
    bubbles[0].classList.add('is-in');
    setCount(1);

    var token = run = newRun();
    function play() {
      bubbles.slice(1).forEach(function (el, n) {
        var i = n + 1;
        token.after(ARRIVE[i], function () {
          el.classList.add('is-in');
          setCount(i + 1);
        });
      });
      var folds = ARRIVE[bubbles.length - 1] + FOLD_AFTER;
      token.after(folds, function () { fold(bubbles); });
      token.after(folds + FOLD_TIME, function () {
        chat.textContent = '';
        stage.classList.remove('is-chatting');
        stage.classList.add('is-landing');
        setCount(1);
      });
      token.after(folds + FOLD_TIME + LAND_TIME, finish);
    }

    whenOnScreen(play);
  }

  /* Start now if the stage is showing, otherwise when it first scrolls into view. */
  function whenOnScreen(play) {
    if (!('IntersectionObserver' in window)) {
      play();
      return;
    }
    watcher = new IntersectionObserver(function (entries) {
      if (!entries[entries.length - 1].isIntersecting) return;
      watcher.disconnect();
      watcher = null;
      play();
    }, { threshold: 0.3 });
    watcher.observe(stage);
  }

  function choose(name) {
    business = name;
    switcher.querySelectorAll('button').forEach(function (button) {
      button.setAttribute('aria-pressed', String(button.dataset.biz === name));
    });
    root.querySelectorAll('.demo-name, .ticket').forEach(function (el) {
      el.classList.toggle('is-off', el.dataset.biz !== name);
    });
    start();
  }

  switcher.addEventListener('click', function (event) {
    var button = event.target.closest('button');
    if (button) choose(button.dataset.biz);
  });
  replay.addEventListener('click', function () {
    if (stage.classList.contains('is-chatting') || stage.classList.contains('is-landing')) finish();
    else start();
  });

  /* Replaying means nothing when motion is off. */
  function followMotionSetting() {
    replay.hidden = motion.matches;
    if (motion.matches) finish();
  }
  if (motion.addEventListener) motion.addEventListener('change', followMotionSetting);

  switcher.hidden = false;
  followMotionSetting();
  start();
})();
