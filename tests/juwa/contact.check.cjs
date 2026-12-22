'use strict';

// Browser checks for prices, process, about and contact. Run with: node tests/juwa/contact.check.cjs
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { serve } = require('./serve.cjs');
const { waLink, enquiryMessage } = require('../../juwa/js/messages.js');

const SECTIONS = '#prices, #process, #about, #contact';
const NEEDS = ['A new website', 'A website refresh', 'A booking or order form',
  'Google Business Profile set-up', 'A mobile app', 'A Roomza demo', 'Not sure yet'];

async function main() {
  const server = await serve();
  const browser = await chromium.launch();
  const errors = [];
  const foreign = [];
  let failed = 0;

  async function open(options = {}) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...options });
    const page = await context.newPage();
    page.setDefaultTimeout(4000);
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
    page.on('request', (request) => request.url().startsWith(server.url) || foreign.push(request.url()));
    await page.goto(server.url);
    return page;
  }

  async function check(name, run) {
    try {
      await run();
      console.log(`ok   ${name}`);
    } catch (error) {
      failed++;
      console.log(`FAIL ${name}\n     ${error.message.split('\n').join('\n     ')}`);
    } finally {
      await Promise.all(browser.contexts().map((context) => context.close()));
    }
  }

  const href = (page) => page.locator('#contact .btn-primary').getAttribute('href');
  const preview = (page) => page.evaluate(() => Object.fromEntries(
    [...document.querySelectorAll('#contact .ticket-rows > div')]
      .map((row) => [row.querySelector('dt').textContent, row.querySelector('dd').textContent])));
  const fields = (page) => ({
    name: page.locator('#contact').getByLabel('Your name'),
    business: page.locator('#contact').getByLabel('Business name'),
    need: page.locator('#contact').getByLabel('What do you need?'),
    details: page.locator('#contact').getByLabel('Anything else?'),
  });
  const EMPTY = { Name: '', Business: '', 'I need': '', Details: '' };

  await check('typing updates the preview and the WhatsApp link', async () => {
    const page = await open();
    const f = fields(page);
    assert.deepEqual(await f.need.locator('option:not([value=""])').allTextContents(), NEEDS);
    await f.name.fill('  Thandi  ');
    assert.deepEqual(await preview(page), { ...EMPTY, Name: 'Thandi' });
    assert.equal(await href(page), waLink(enquiryMessage({ name: 'Thandi' })));
    await f.business.fill('Sipho & "Sons" \u{1F950}');
    await f.need.selectOption('A mobile app');
    await f.details.fill('Line one\nName: not a field');
    assert.deepEqual(await preview(page), {
      Name: 'Thandi', Business: 'Sipho & "Sons" \u{1F950}', 'I need': 'A mobile app', Details: 'Line one\nName: not a field',
    });
    assert.equal(await href(page), waLink(enquiryMessage({
      name: 'Thandi', business: 'Sipho & "Sons" \u{1F950}', need: 'A mobile app', details: 'Line one\nName: not a field',
    })));
    await f.name.fill('');
    assert.equal((await preview(page)).Name, '');
  });

  await check('markup is shown as text and creates no element', async () => {
    const page = await open();
    const text = '<img src=x onerror=alert(1)>';
    let alerted = false;
    page.on('dialog', (dialog) => { alerted = true; dialog.dismiss(); });
    const f = fields(page);
    for (const box of [f.name, f.business, f.details]) await box.fill(text);
    assert.deepEqual(await preview(page), { Name: text, Business: text, 'I need': '', Details: text });
    assert.equal(await page.locator('#contact img').count(), 0);
    assert.equal(alerted, false);
  });

  await check('an empty form still sends the default message', async () => {
    const page = await open();
    assert.equal(await href(page), waLink(enquiryMessage({})));
    assert.deepEqual(await preview(page), EMPTY);
    assert.match(await page.locator('#contact .ticket').innerText(), /What I.ll receive/);
    assert.ok((await page.locator('#contact .ticket').innerText()).includes(enquiryMessage({})));
  });

  await check('a data-need link preselects the need and moves focus to the form', async () => {
    const page = await open({ reducedMotion: 'reduce' });
    await page.evaluate(() => document.querySelector('#roomza')
      .insertAdjacentHTML('beforeend', '<a href="#contact" data-need="A Roomza demo"><span>Get a demo</span></a>'));
    await page.locator('#roomza a[data-need]').focus();
    await page.keyboard.press('Enter');
    await page.waitForTimeout(100);
    assert.equal(await fields(page).need.inputValue(), 'A Roomza demo');
    assert.equal((await preview(page))['I need'], 'A Roomza demo');
    assert.equal(await href(page), waLink(enquiryMessage({ need: 'A Roomza demo' })));
    assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Tell me what you need.');
    assert.ok(page.url().endsWith('#contact'));
    assert.ok(await page.locator('#contact h2').evaluate((el) => {
      const top = el.getBoundingClientRect().top;
      return top >= 0 && top < innerHeight / 2;
    }), 'heading not on screen');
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement.labels[0].textContent), 'Your name');
  });

  await check('without JavaScript there is a plain WhatsApp link and no dead form', async () => {
    const page = await open({ javaScriptEnabled: false });
    assert.equal(await href(page), waLink(enquiryMessage({})));
    assert.ok(await page.locator('#contact .btn-primary').isVisible());
    assert.equal(await page.locator('#contact input:visible, #contact select:visible, #contact textarea:visible, #contact .ticket:visible').count(), 0);
    assert.ok(await page.locator('#contact a[href="https://wa.me/27814892374"]').isVisible());
    assert.ok(await page.locator('#prices h2').isVisible());
  });

  await check('the price list says only what it should', async () => {
    const page = await open();
    const rows = await page.locator('#prices li').evaluateAll((items) => items.map((li) =>
      [li.querySelector('h3').textContent, li.querySelector('.menu-price').textContent.trim()]));
    assert.deepEqual(rows, [
      ['Small business website', 'From R1,299'], ['Website check', 'Free'], ['Website refresh', 'Quoted'],
      ['Booking and order forms', 'Quoted'], ['Google Business Profile set-up', 'Quoted'],
      ['Mobile apps', 'Quoted'], ['Roomza for landlords', 'Ask for a demo'],
    ]);
    assert.equal(await page.locator('#prices a').getAttribute('href'), '#roomza');
  });

  await check('process: each step sits higher on desktop, and runs down the page on phones', async () => {
    for (const width of [900, 1024, 1440]) {
      const page = await open({ viewport: { width, height: 800 } });
      const boxes = await page.locator('#process li').evaluateAll((items) => items.map((li) => li.getBoundingClientRect().toJSON()));
      assert.equal(boxes.length, 6);
      boxes.slice(1).forEach((box, i) => {
        assert.ok(box.x > boxes[i].x && box.y < boxes[i].y, `${width}px: step ${i + 2} does not climb`);
      });
      await page.context().close();
    }
    const page = await open({ viewport: { width: 390, height: 844 } });
    const boxes = await page.locator('#process li').evaluateAll((items) => items.map((li) => li.getBoundingClientRect().toJSON()));
    boxes.slice(1).forEach((box, i) => assert.ok(box.y >= boxes[i].bottom - 1 && box.x === boxes[i].x));
  });

  await check('process: large text never breaks a step name apart', async () => {
    for (const width of [320, 1024, 1440]) {
      const page = await open({ viewport: { width, height: 800 } });
      await page.addStyleTag({ content: 'html { font-size: 200% }' });
      const broken = await page.locator('#process h3').evaluateAll((names) => names
        .filter((h3) => {
          const range = document.createRange();
          range.selectNodeContents(h3);
          return range.getClientRects().length > 1;
        }).map((h3) => h3.textContent));
      assert.deepEqual(broken, [], `${width}px`);
      await page.context().close();
    }
  });

  await check('no sideways scroll and 44px targets from 320px up', async () => {
    for (const width of [320, 390, 768, 1024, 1440]) {
      const page = await open({ viewport: { width, height: 800 }, reducedMotion: 'reduce' });
      const found = await page.evaluate((sections) => ({
        wide: document.documentElement.scrollWidth - innerWidth,
        small: [...document.querySelectorAll(sections)].flatMap((s) => [...s.querySelectorAll('a, input, select, textarea')])
          .filter((el) => el.getBoundingClientRect().height < 44 || el.getBoundingClientRect().width < 44)
          .map((el) => el.textContent.trim() || el.id),
      }), SECTIONS);
      assert.ok(found.wide <= 0, `${width}px scrolls sideways`);
      assert.deepEqual(found.small, [], `${width}px has small targets`);
      await page.context().close();
    }
  });

  await check('200% text size: no sideways scroll, no clipped words', async () => {
    for (const width of [320, 390, 1024, 1440]) {
      const page = await open({ viewport: { width, height: 800 }, reducedMotion: 'reduce' });
      await page.addStyleTag({ content: 'html { font-size: 200% }' });
      await fields(page).details.fill('a'.repeat(120));
      const found = await page.evaluate((sections) => {
        const range = document.createRange();
        const clipped = [];
        for (const section of document.querySelectorAll(sections)) {
          const walker = document.createTreeWalker(section, NodeFilter.SHOW_TEXT);
          for (let node = walker.nextNode(); node; node = walker.nextNode()) {
            if (!node.textContent.trim() || !node.parentElement.offsetParent) continue;
            if (node.parentElement.closest('textarea, select')) continue;
            range.selectNodeContents(node);
            const box = range.getBoundingClientRect();
            if (box.right > innerWidth + 0.5 || box.left < -0.5) clipped.push(node.textContent.trim());
          }
        }
        return { clipped, wide: document.documentElement.scrollWidth - innerWidth };
      }, SECTIONS);
      assert.deepEqual(found, { clipped: [], wide: 0 }, `${width}px`);
      await page.context().close();
    }
  });

  await check('no console errors and no third-party requests', async () => {
    assert.deepEqual(errors, []);
    assert.deepEqual(foreign, []);
  });

  await browser.close();
  await server.close();
  if (failed) process.exit(1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
