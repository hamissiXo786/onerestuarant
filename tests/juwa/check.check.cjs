'use strict';

// Browser checks for the website check. Run with: node tests/juwa/check.check.cjs
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { serve } = require('./serve.cjs');
const { waLink, checkMessage, checkResult, QUESTIONS } = require('../../juwa/js/messages.js');

const IDS = QUESTIONS.map((q) => q.id);
const every = (value) => Object.fromEntries(IDS.map((id) => [id, value]));

async function main() {
  const server = await serve();
  const browser = await chromium.launch();
  const errors = [];
  const foreign = [];
  let failed = 0;

  async function open(options = {}) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...options });
    const page = await context.newPage();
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

  const answer = (page, id, value) =>
    page.locator(`#check label:has(input[name="check-${id}"][value="${value}"])`).click();
  const href = (page) => page.locator('#check .btn-primary').getAttribute('href');
  const result = (page) => page.locator('#check [aria-live="polite"]').innerText();
  // Every drawing of the tree (the big one and the small one) must agree.
  const grown = (page) => page.evaluate(() => {
    const state = {};
    for (const el of document.querySelectorAll('#check [data-leaf]')) {
      const on = el.classList.contains('is-grown');
      const id = el.dataset.leaf;
      if (id in state && state[id] !== on) state[id] = 'mismatch';
      else state[id] = on;
    }
    return state;
  });

  await check('five yes grows every group; one No takes its group back', async () => {
    const page = await open();
    assert.deepEqual(await grown(page), every(false));
    assert.equal(await result(page), checkResult({}).text);
    for (const id of IDS) await answer(page, id, 'yes');
    assert.deepEqual(await grown(page), every(true));
    assert.equal(await result(page), checkResult(every('yes')).text);
    await answer(page, 'contact', 'no');
    assert.deepEqual(await grown(page), { ...every(true), contact: false });
    assert.equal(await result(page), checkResult({ ...every('yes'), contact: 'no' }).text);
  });

  await check('the WhatsApp link follows every change, business name included', async () => {
    const page = await open();
    const answers = {};
    let business = '';
    const same = async () => assert.equal(await href(page), waLink(checkMessage({ business, answers })));
    await same();
    business = 'Sipho & Sons';
    await page.getByLabel('Business name (optional)').fill(business);
    await same();
    for (const [id, value] of [['phone', 'yes'], ['speed', 'no'], ['google', 'yes'], ['speed', 'yes']]) {
      answers[id] = value;
      await answer(page, id, value);
      await same();
    }
  });

  await check('no website yet hides the questions and empties the tree; unticking restores', async () => {
    const page = await open();
    await answer(page, 'phone', 'yes');
    await answer(page, 'speed', 'no');
    const box = page.getByLabel("I don't have a website yet");
    await box.check();
    assert.equal(await page.locator('#check fieldset:visible').count(), 0);
    assert.equal(await page.locator('#check [aria-live="polite"]:visible').count(), 0);
    assert.deepEqual(await grown(page), every(false));
    assert.equal(await href(page), waLink(checkMessage({ noSite: true })));
    await box.uncheck();
    assert.equal(await page.locator('#check fieldset:visible').count(), 5);
    assert.deepEqual(await grown(page), { ...every(false), phone: true });
    assert.ok(await page.locator('input[name="check-speed"][value="no"]').isChecked());
    assert.equal(await href(page), waLink(checkMessage({ answers: { phone: 'yes', speed: 'no' } })));
  });

  await check('a slow mouse click near the top of a narrow window still selects', async () => {
    const page = await open({ viewport: { width: 800, height: 900 } });
    const yes = page.locator('#check label:has(input[name="check-contact"][value="yes"])');
    await yes.evaluate((el) => window.scrollBy({ top: el.closest('fieldset').getBoundingClientRect().top - 38, behavior: 'instant' }));
    await page.waitForTimeout(100);
    const box = await yes.boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height - 6);
    await page.mouse.down();
    await page.waitForTimeout(120);
    await page.mouse.up();
    assert.equal(await page.locator('input[name="check-contact"][value="yes"]').isChecked(), true);
  });

  await check('answers survive going away and back', async () => {
    const page = await open();
    await page.locator('#check-business').fill('Sipho & Sons');
    await answer(page, 'phone', 'yes');
    await page.goto(server.url + '404.html');
    await page.goBack();
    await page.waitForTimeout(300);
    assert.equal(await href(page), waLink(checkMessage({ business: 'Sipho & Sons', answers: { phone: 'yes' } })));
    assert.equal((await grown(page)).phone, true);
  });

  await check('radios work by keyboard and show focus', async () => {
    const page = await open();
    await page.getByLabel("I don't have a website yet").focus();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Space');
    assert.equal((await grown(page)).phone, true);
    await page.keyboard.press('ArrowRight');
    assert.equal((await grown(page)).phone, false);
    assert.ok(await page.locator('input[name="check-phone"][value="no"]').isChecked());
    const ring = await page.evaluate(() => getComputedStyle(document.activeElement.nextElementSibling).outlineStyle);
    assert.equal(ring, 'solid');
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement.name), 'check-speed');
  });

  await check('a full tree is drawn exactly like the logo', async () => {
    const page = await open({ reducedMotion: 'reduce' });
    for (const id of IDS) await answer(page, id, 'yes');
    const { logo, tree, hidden } = await page.evaluate(async () => {
      const source = await (await fetch('assets/logo.svg')).text();
      const parsed = new DOMParser().parseFromString(source, 'image/svg+xml');
      const sign = (el) => [el.tagName, ...['points', 'd', 'fill', 'stroke', 'stroke-width', 'fill-rule']
        .map((a) => (el.getAttribute(a) || '').replace('url(#check-', 'url(#'))].join('|');
      const shapes = 'polygon, polyline, path';
      const svg = document.querySelector('#check .check-tree svg');
      const drawn = [...svg.querySelectorAll(shapes)].filter((el) => !el.closest('.bare'));
      return {
        logo: [...parsed.querySelectorAll(shapes)].map(sign).sort(),
        tree: drawn.map(sign).sort(),
        hidden: {
          bare: [...svg.querySelectorAll('.bare')].map((el) => getComputedStyle(el).opacity),
          grow: [...svg.querySelectorAll('.grow')].map((el) => `${getComputedStyle(el).opacity} ${getComputedStyle(el).transform}`),
        },
      };
    });
    assert.deepEqual(tree, logo);
    assert.deepEqual(hidden, { bare: Array(5).fill('0'), grow: Array(5).fill('1 none') });
  });

  await check('without JavaScript a CHECK link works and no dead controls show', async () => {
    const page = await open({ javaScriptEnabled: false });
    assert.equal(await href(page), waLink(checkMessage({})));
    assert.ok(await page.locator('#check .btn-primary').isVisible());
    assert.equal(await page.locator('#check input:visible, #check button:visible, #check fieldset:visible').count(), 0);
    assert.doesNotMatch(await page.locator('#check').innerText(), /Five quick questions/);
  });

  await check('phones: the small tree only shows while answering, and never hides the focused control', async () => {
    for (const viewport of [{ width: 390, height: 844 }, { width: 320, height: 568 }]) {
      const page = await open({ viewport, reducedMotion: 'reduce' });
      const dock = page.locator('.check-dock');
      await page.locator('#check h2').scrollIntoViewIfNeeded();
      assert.equal(await dock.isVisible(), false, 'shown beside the big tree');
      await page.locator('input[name="check-current"][value="yes"]').evaluate((el) => el.closest('fieldset').scrollIntoView());
      await page.waitForTimeout(200);
      assert.ok(await dock.isVisible(), 'no tree in sight while answering');
      const height = (await dock.boundingBox()).height;
      assert.ok(height <= viewport.height * 0.18, `dock is ${height}px tall`);

      // Walk back up with the keyboard: each control must come out from under the dock.
      await page.locator('input[name="check-google"][value="yes"]').focus();
      for (let i = 0; i < 6; i++) {
        await page.keyboard.press('Shift+Tab');
        await page.waitForTimeout(100);
        const covered = await page.evaluate(() => {
          const el = document.activeElement;
          const box = (el.nextElementSibling || el).getBoundingClientRect();
          const bar = document.querySelector('.check-dock').getBoundingClientRect();
          return bar.height > 0 && box.top < bar.bottom || box.top < -1 || box.bottom > innerHeight + 1
            ? `${el.name || el.id} at ${box.top}` : '';
        });
        assert.equal(covered, '', `${viewport.width}px`);
      }

      await page.locator('#check .check-result').evaluate((el) => el.scrollIntoView());
      await page.waitForTimeout(200);
      assert.equal(await dock.isVisible(), false, 'still shown past the questions');
      await page.context().close();
    }
  });

  await check('desktop: the tree stays put while the questions scroll', async () => {
    const page = await open({ reducedMotion: 'reduce' });
    const top = async (name) => {
      await page.locator(`input[name="check-${name}"][value="yes"]`).evaluate((el) => el.closest('fieldset').scrollIntoView({ block: 'center' }));
      await page.waitForTimeout(100);
      return (await page.locator('#check .check-tree svg').boundingBox()).y;
    };
    const first = await top('speed');
    const second = await top('contact');
    assert.ok(Math.abs(first - second) < 1 && first >= 0, `tree moved from ${first} to ${second}`);
    assert.equal(await page.locator('.check-dock').isVisible(), false);
  });

  await check('no sideways scroll, 44px targets and clear of the hero from 320px up', async () => {
    for (const width of [320, 390, 768, 1024, 1440]) {
      const page = await open({ viewport: { width, height: 800 }, reducedMotion: 'reduce' });
      const found = await page.evaluate(() => ({
        wide: document.documentElement.scrollWidth - innerWidth,
        small: [...document.querySelectorAll('#check a, #check input[type=text], #check label:has(input)')]
          .filter((el) => el.getBoundingClientRect().height < 44 || el.getBoundingClientRect().width < 44)
          .map((el) => el.textContent.trim() || el.id),
        overlap: document.querySelector('#top .demo-frame').getBoundingClientRect().bottom -
          Math.min(...[...document.querySelectorAll('#check h2, #check .check-tree')].map((el) => el.getBoundingClientRect().top)),
      }));
      assert.ok(found.wide <= 0, `${width}px scrolls sideways`);
      assert.deepEqual(found.small, [], `${width}px has small targets`);
      assert.ok(found.overlap <= 0, `${width}px: hero demo covers the check by ${found.overlap}px`);
      await page.context().close();
    }
  });

  await check('200% text size: no sideways scroll, no clipped words', async () => {
    for (const width of [320, 390, 1024]) {
      const page = await open({ viewport: { width, height: 800 }, reducedMotion: 'reduce' });
      await page.addStyleTag({ content: 'html { font-size: 200% }' });
      const found = await page.evaluate(() => {
        const walker = document.createTreeWalker(document.querySelector('#check'), NodeFilter.SHOW_TEXT);
        const range = document.createRange();
        const clipped = [];
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          if (!node.textContent.trim() || !node.parentElement.offsetParent) continue;
          range.selectNodeContents(node);
          const box = range.getBoundingClientRect();
          if (box.right > innerWidth + 0.5 || box.left < -0.5) clipped.push(node.textContent.trim());
        }
        return { clipped, wide: document.documentElement.scrollWidth - innerWidth };
      });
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
