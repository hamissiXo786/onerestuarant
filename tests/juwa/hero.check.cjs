'use strict';

// Browser checks for the hero demo. Run with: node tests/juwa/hero.check.cjs
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { serve } = require('./serve.cjs');

const BAKERY = /Ayanda|cake|Saturday|Sunday|flavour|Vanilla|Butter/i;

/* What a visitor can see in the hero right now. */
function look(page) {
  return page.evaluate(() => {
    const seen = (el) => {
      for (let node = el; node; node = node.parentElement) {
        const style = getComputedStyle(node);
        if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) < 0.99) return false;
      }
      return el.getClientRects().length > 0;
    };
    const tickets = [...document.querySelectorAll('#top .ticket')].filter(seen);
    return {
      tickets: tickets.map((t) => t.innerText),
      bubbles: [...document.querySelectorAll('#top .bubble')].filter(seen).length,
      allBubbles: document.querySelectorAll('#top .bubble').length,
      text: document.querySelector('#top').innerText,
      nextTop: document.querySelector('#check').getBoundingClientRect().top + window.scrollY,
    };
  });
}

async function main() {
  const server = await serve();
  const browser = await chromium.launch();
  const errors = [];
  const foreign = [];
  let failed = 0;

  async function open(options = {}, path = '') {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...options });
    const page = await context.newPage();
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
    page.on('request', (request) => request.url().startsWith(server.url) || foreign.push(request.url()));
    await page.goto(server.url + path);
    return page;
  }

  async function check(name, run) {
    try {
      await run();
      console.log(`ok   ${name}`);
    } catch (error) {
      failed++;
      console.log(`FAIL ${name}\n     ${error.message.split('\n').join('\n     ')}`);
    }
  }

  await check('plays the chat, then lands one ticket without moving the page', async () => {
    const page = await open();
    await page.waitForTimeout(2500);
    const mid = await look(page);
    assert.ok(mid.bubbles >= 2, `expected bubbles mid-chat, saw ${mid.bubbles}`);
    assert.equal(mid.tickets.length, 0, 'ticket should wait for the chat');
    await page.waitForTimeout(6500);
    const end = await look(page);
    assert.equal(end.bubbles, 0);
    assert.equal(end.tickets.length, 1);
    assert.match(end.tickets[0], /Ayanda/);
    assert.equal(end.nextTop, mid.nextTop, 'content below the hero moved');
    await page.context().close();
  });

  await check('switching mid-sequence leaves no bakery bubbles, text or timers', async () => {
    const page = await open();
    await page.waitForTimeout(2500);
    const before = await look(page);
    await page.getByRole('button', { name: 'Driving school' }).click();
    await page.waitForTimeout(600);
    assert.doesNotMatch((await look(page)).text, /cake|Saturday|Sunday|flavour/i);
    await page.waitForTimeout(8400);
    const end = await look(page);
    assert.equal(end.bubbles, 0);
    assert.equal(end.allBubbles, 0);
    assert.equal(end.tickets.length, 1);
    assert.match(end.tickets[0], /Lwazi/);
    assert.doesNotMatch(end.text, BAKERY);
    assert.equal(end.nextTop, before.nextTop, 'content below the hero moved');
    assert.equal(await page.getByRole('button', { name: 'Driving school' }).getAttribute('aria-pressed'), 'true');
    assert.equal(await page.getByRole('button', { name: 'Bakery' }).getAttribute('aria-pressed'), 'false');
    await page.context().close();
  });

  await check('hammering the switch and Play again leaves one run going', async () => {
    const page = await open();
    for (const name of ['Driving school', 'Bakery', 'Driving school', 'Play again', 'Bakery', 'Play again']) {
      await page.getByRole('button', { name }).click();
      await page.waitForTimeout(150);
    }
    await page.waitForTimeout(2000);
    assert.ok((await look(page)).allBubbles <= 8, 'more bubbles than one bakery chat');
    await page.waitForTimeout(7000);
    const end = await look(page);
    assert.equal(end.allBubbles, 0);
    assert.equal(end.tickets.length, 1);
    assert.match(end.tickets[0], /Ayanda/);
    assert.doesNotMatch(end.text, /Lwazi|lesson|Kestrel/);
    await page.context().close();
  });

  await check('Skip ends the chat at once, then offers Play again', async () => {
    const page = await open();
    const button = page.locator('.hero-replay');
    await page.waitForTimeout(1500);
    assert.equal(await button.innerText(), 'Skip');
    await button.click();
    assert.equal(await page.locator('.stage-chat .bubble').count(), 0);
    assert.equal(await button.innerText(), 'Play again');
    await button.click();
    assert.equal(await button.innerText(), 'Skip');
  });

  await check('waits for the stage to be on screen', async () => {
    const page = await open({ viewport: { width: 390, height: 360 } });
    await page.waitForTimeout(8000);
    assert.equal((await look(page)).tickets.length, 0, 'played while off screen');
    await page.locator('#top .stage').scrollIntoViewIfNeeded();
    await page.waitForTimeout(9000);
    assert.equal((await look(page)).tickets.length, 1);
    await page.context().close();
  });

  await check('reduced motion shows the ticket at once', async () => {
    const page = await open({ reducedMotion: 'reduce' });
    await page.waitForTimeout(300);
    let now = await look(page);
    assert.equal(now.tickets.length, 1);
    assert.match(now.tickets[0], /Ayanda/);
    assert.equal(now.allBubbles, 0);
    await page.getByRole('button', { name: 'Driving school' }).click();
    now = await look(page);
    assert.equal(now.tickets.length, 1);
    assert.match(now.tickets[0], /Lwazi/);
    await page.context().close();
  });

  await check('without JavaScript the ticket is there and dead controls are not', async () => {
    const page = await open({ javaScriptEnabled: false });
    const now = await look(page);
    assert.equal(now.tickets.length, 1);
    assert.match(now.tickets[0], /Ayanda/);
    assert.match(now.text, /Demo\. Both businesses are made up\./);
    assert.equal(await page.locator('#top button:visible').count(), 0);
    await page.context().close();
  });

  await check('no sideways scroll or clipped ticket from 320px up', async () => {
    for (const width of [320, 390, 768, 1024, 1440]) {
      const page = await open({ viewport: { width, height: 800 }, reducedMotion: 'reduce' });
      const wide = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      assert.ok(wide <= 0, `${width}px scrolls sideways by ${wide}px`);
      const small = await page.evaluate(() => [...document.querySelectorAll('#top a, #top button')]
        .filter((el) => el.offsetParent && el.getBoundingClientRect().height < 44).map((el) => el.textContent));
      assert.deepEqual(small, [], `${width}px has small targets`);
      await page.context().close();
    }
  });

  await check('the whole pile fits the stage on every width', async () => {
    for (const width of [320, 360, 390, 768, 900, 960, 1024, 1440]) {
      const page = await open({ viewport: { width, height: 1400 } });
      await page.getByRole('button', { name: 'Driving school' }).click();
      await page.waitForFunction(() => document.querySelectorAll('#top .bubble.is-in').length === 8);
      await page.waitForTimeout(350);
      const clipped = await page.evaluate(() => {
        const chat = document.querySelector('#top .stage-chat').getBoundingClientRect();
        return [...document.querySelectorAll('#top .bubble')].filter((el) => {
          const box = el.getBoundingClientRect();
          return box.top < chat.top - 0.5 || box.bottom > chat.bottom + 0.5 ||
            box.left < chat.left - 0.5 || box.right > chat.right + 0.5;
        }).map((el) => el.textContent);
      });
      assert.deepEqual(clipped, [], `${width}px clips bubbles`);
      await page.context().close();
    }
  });

  await check('a focused tab sits above its neighbours', async () => {
    const page = await open({ reducedMotion: 'reduce' });
    await page.getByRole('button', { name: 'Bakery' }).focus();
    await page.keyboard.press('Tab');
    const z = await page.evaluate(() => getComputedStyle(document.activeElement).zIndex);
    assert.equal(z, '1');
    await page.context().close();
  });

  await check('200% text size: no sideways scroll, no broken or clipped words', async () => {
    for (const width of [320, 390, 900, 1024, 1440]) {
      const page = await open({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
      await page.addStyleTag({ content: 'html { font-size: 200% }' });
      const found = await page.evaluate(() => {
        const broken = [];
        const walker = document.createTreeWalker(document.querySelector('#top'), NodeFilter.SHOW_TEXT);
        const range = document.createRange();
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          if (!node.parentElement.offsetParent) continue;
          for (const word of node.textContent.matchAll(/\S+/g)) {
            if (word[0].includes('-')) continue;
            range.setStart(node, word.index);
            range.setEnd(node, word.index + word[0].length);
            const box = range.getBoundingClientRect();
            const lines = new Set([...range.getClientRects()].map((r) => Math.round(r.top)));
            if (lines.size > 1 || box.right > window.innerWidth) broken.push(word[0]);
          }
        }
        return { broken, wide: document.documentElement.scrollWidth - window.innerWidth };
      });
      assert.deepEqual(found, { broken: [], wide: 0 }, `${width}px`);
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
