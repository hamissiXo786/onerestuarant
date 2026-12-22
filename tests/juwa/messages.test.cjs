'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { waLink, QUESTIONS, checkMessage, checkResult, enquiryMessage } = require('../../juwa/js/messages.js');

const all = (yes) => Object.fromEntries(QUESTIONS.map((q, i) => [q.id, i < yes ? 'yes' : 'no']));

test('five questions, in order', () => {
  assert.deepEqual(QUESTIONS.map((q) => q.id), ['phone', 'speed', 'contact', 'current', 'google']);
  assert.deepEqual(QUESTIONS.map((q) => q.label),
    ['Works on a phone', 'Loads quickly', 'Contact button works', 'Up to date', 'Shows on Google']);
  assert.deepEqual(QUESTIONS.map((q) => q.ask), [
    'Does it work properly on a phone?',
    'Does it load in a few seconds?',
    'Do the contact buttons actually work?',
    'Is everything on it up to date?',
    'Does it come up when you search for it on Google?',
  ]);
});

test('waLink encodes the whole message', () => {
  assert.equal(waLink('a & b\nc'), 'https://wa.me/27814892374?text=a%20%26%20b%0Ac');
});

test('waLink survives a lone surrogate', () => {
  assert.equal(waLink('a\uD83D'), 'https://wa.me/27814892374?text=a%EF%BF%BD');
});

test('empty check is a plain request', () => {
  assert.equal(checkMessage({}), 'CHECK\n\nHi Hamissi, please check my website.');
  assert.equal(checkMessage(), 'CHECK\n\nHi Hamissi, please check my website.');
});

test('unanswered questions read Not sure', () => {
  assert.equal(
    checkMessage({ business: '  Sipho & Sons "Deli" ', answers: { phone: 'yes', google: 'no' } }),
    'CHECK\n\nBusiness: Sipho & Sons "Deli"\nWorks on a phone: Yes\nLoads quickly: Not sure\n' +
    'Contact button works: Not sure\nUp to date: Not sure\nShows on Google: No');
});

test('business name with emoji and line breaks arrives intact on one line', () => {
  const message = checkMessage({ business: 'Glow 🌿\r\n  Salon', noSite: true });
  assert.equal(message, "CHECK\n\nBusiness: Glow 🌿 Salon\nI don't have a website yet.");
  assert.equal(decodeURIComponent(waLink(message).split('?text=')[1]), message);
});

test('no website yet', () => {
  assert.equal(checkMessage({ business: 'Zed', noSite: true }),
    "CHECK\n\nBusiness: Zed\nI don't have a website yet.");
  assert.equal(checkMessage({ noSite: true, answers: { phone: 'yes' } }),
    "CHECK\n\nI don't have a website yet.");
});

test('check result while answering', () => {
  assert.deepEqual(checkResult({}), { yes: 0, answered: 0, text: 'Answer what you can. Not sure is fine too.' });
  assert.deepEqual(checkResult({ phone: 'yes' }), { yes: 1, answered: 1, text: '1 of 5 so far.' });
  assert.deepEqual(checkResult({ phone: 'no', speed: 'yes' }), { yes: 1, answered: 2, text: '2 of 5 so far.' });
});

test('check result when all five are answered', () => {
  const great = 'All five. Your site is in good shape. I can still look for what you might have missed.';
  const gaps = "Good roots, a few gaps. Send it to me and I'll tell you what to fix first.";
  const losing = "Your site is probably costing you customers. Send it to me and I'll tell you what to fix first.";
  const expected = [losing, losing, losing, gaps, gaps, great];
  expected.forEach((text, yes) => assert.deepEqual(checkResult(all(yes)), { yes, answered: 5, text }));
});

test('empty enquiry is a plain greeting', () => {
  assert.equal(enquiryMessage({}), "Hi Hamissi, I'd like to talk about a project.");
  assert.equal(enquiryMessage({ name: '  ', details: '\n ' }), "Hi Hamissi, I'd like to talk about a project.");
});

test('full enquiry', () => {
  assert.equal(
    enquiryMessage({ name: 'Thandi', business: 'Glow\nSalon', need: 'A new website', details: ' Opening in March ' }),
    "Hi Hamissi, I'd like to talk about a project.\n\nName: Thandi\nBusiness: Glow Salon\n" +
    'I need: A new website\nDetails: Opening in March');
});

test('details keep their line breaks', () => {
  assert.ok(enquiryMessage({ details: 'One\r\nTwo\nThree' }).endsWith('Details: One\nTwo\nThree'));
});

test('details are cut to 600 without splitting an emoji', () => {
  const details = (text) => enquiryMessage({ details: text }).split('Details: ')[1];
  assert.equal(details('a'.repeat(700)), 'a'.repeat(600));
  assert.equal(details('a'.repeat(598) + '😀b'), 'a'.repeat(598) + '😀');
  assert.equal(details('a'.repeat(599) + '😀'), 'a'.repeat(599));
  assert.equal(details('a'.repeat(595) + '👩‍👩‍👧‍👦'), 'a'.repeat(595));
});
