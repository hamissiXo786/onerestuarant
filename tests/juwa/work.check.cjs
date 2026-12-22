'use strict';

// Browser checks for the Roomza and before/after sections. Run with: node tests/juwa/work.check.cjs
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const { serve } = require('./serve.cjs');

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

  const ranges = (page) => page.locator('#demos input[type="range"]');
  const clip = (page, i) => page.locator('#demos .page-before').nth(i).evaluate((el) => getComputedStyle(el).clipPath);
  const clipFor = (value) => `inset(0px ${100 - value}% 0px 0px)`;
  const boxes = (page, selector) => page.locator(selector).evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON()));

  await check('Roomza says what the brief says, and its button asks for a demo', async () => {
    const page = await open({ reducedMotion: 'reduce' });
    assert.equal(await page.locator('#roomza h2').textContent(), 'Roomza, my own rentals app');
    assert.deepEqual(await page.locator('#roomza li').allTextContents(), [
      'Tenants find places near them', 'Lease requests arrive with a move-in date and length',
      'Viewings are arranged in the app', 'Landlord and tenant chat in one thread',
    ]);
    assert.equal(await page.locator('#roomza figcaption').textContent(), 'Illustration of the app.');
    assert.match(await page.locator('#roomza figure').textContent(), /Sample listing/);
    await page.getByRole('link', { name: 'Ask for a demo' }).last().click();
    assert.equal(await page.locator('#contact select').inputValue(), 'A Roomza demo');
  });

  await check('each slider starts halfway and the clip follows 0, 50 and 100', async () => {
    const page = await open();
    assert.equal(await ranges(page).count(), 2);
    for (let i = 0; i < 2; i++) {
      assert.equal(await ranges(page).nth(i).inputValue(), '50');
      assert.equal(await clip(page, i), clipFor(50));
      for (const value of [0, 100, 50]) {
        await ranges(page).nth(i).fill(String(value));
        assert.equal(await clip(page, i), clipFor(value), `demo ${i + 1} at ${value}`);
      }
    }
  });

  await check('arrow, Home and End keys move the slider, with visible focus', async () => {
    const page = await open();
    await ranges(page).first().focus();
    await page.keyboard.press('ArrowRight');
    assert.equal(await clip(page, 0), clipFor(51));
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft');
    assert.equal(await clip(page, 0), clipFor(49));
    await page.keyboard.press('End');
    assert.equal(await clip(page, 0), clipFor(100));
    await page.keyboard.press('Home');
    assert.equal(await clip(page, 0), clipFor(0));
    const ring = await page.locator('#demos .compare-knob').first().evaluate((el) => getComputedStyle(el).outlineStyle);
    assert.equal(ring, 'solid');
    assert.match(await ranges(page).first().getAttribute('aria-valuetext'), /before/i);
    assert.ok(await ranges(page).first().getAttribute('aria-label'));
  });

  await check('dragging with the mouse moves the divide to the pointer', async () => {
    const page = await open();
    const views = page.locator('#demos .compare-views').first();
    await views.scrollIntoViewIfNeeded();
    const box = await views.boundingBox();
    const y = box.y + Math.min(box.height / 2, 200);
    await page.mouse.move(box.x + box.width * 0.5, y);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.2, y, { steps: 5 });
    await page.mouse.up();
    assert.ok(Math.abs(Number(await ranges(page).first().inputValue()) - 20) <= 1);
  });

  await check('by touch: a sideways drag moves the divide, a vertical swipe still scrolls', async () => {
    const page = await open({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
    const views = page.locator('#demos .compare-views').first();
    await views.evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + scrollY - 100));
    const cdp = await page.context().newCDPSession(page);
    const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent',
      { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    const swipe = async (xDistance, yDistance) => {
      await touch('touchStart', 195, 600);
      for (let step = 1; step <= 15; step++) {
        await touch('touchMove', 195 + (xDistance * step) / 15, 600 + (yDistance * step) / 15);
        await page.waitForTimeout(16);
      }
      await touch('touchEnd');
    };
    const before = await page.evaluate(() => scrollY);
    await swipe(0, -300);
    await page.waitForTimeout(300);
    assert.ok(await page.evaluate(() => scrollY) > before + 150, 'page did not scroll');
    assert.equal(await ranges(page).first().inputValue(), '50', 'scrolling moved the divide');
    await views.evaluate((el) => window.scrollTo(0, el.getBoundingClientRect().top + scrollY - 100));
    await swipe(120, 0);
    await page.waitForTimeout(300);
    assert.ok(Number(await ranges(page).first().inputValue()) > 65, 'divide did not move');
  });

  await check('the demo pages are pictures: hidden, inert, nothing focusable, described in words', async () => {
    const page = await open();
    const found = await page.locator('#demos .page').evaluateAll((pages) => pages.map((el) => ({
      hidden: el.getAttribute('aria-hidden'),
      inert: el.inert,
      focusable: el.querySelectorAll('a[href], button, input, select, textarea, summary, iframe, [tabindex], [contenteditable]').length,
    })));
    assert.equal(found.length, 4);
    found.forEach((item) => assert.deepEqual(item, { hidden: 'true', inert: true, focusable: 0 }));
    const demos = await page.locator('#demos .compare').evaluateAll((items) => items.map((el) => ({
      name: el.querySelector('h3').textContent,
      label: el.querySelector('.compare-made-up').textContent,
      words: el.querySelector('.compare-words').textContent.length > 80,
    })));
    assert.deepEqual(demos, [
      { name: 'Kestrel Lane Driving School', label: 'Made-up business', words: true },
      { name: 'Butter & Bloom Bakery', label: 'Made-up business', words: true },
    ]);
    const text = await page.locator('#demos').textContent();
    for (const copy of ['Welcome to our website', 'Call us for prices', '© 2021', 'Learn to drive in Durban', 'Manual',
      'Automatic', 'Licence code', 'Preferred time', 'Book on WhatsApp', 'Now learners book a lesson without phoning first.',
      'WhatsApp us to order', 'Order a cake', 'Date', 'Size', 'Flavour', 'Message on cake', 'Send order',
      'Now every order arrives complete.']) assert.ok(text.includes(copy), copy);
  });

  await check('without JavaScript: before sits above after, with no dead slider', async () => {
    for (const width of [390, 1440]) {
      const page = await open({ javaScriptEnabled: false, viewport: { width, height: 844 } });
      const before = await boxes(page, '#demos .page-before');
      const after = await boxes(page, '#demos .page-after');
      before.forEach((box, i) => assert.ok(after[i].y >= box.bottom - 1, `${width}px: demo ${i + 1} overlaps`));
      for (let i = 0; i < 2; i++) assert.equal(await clip(page, i), 'none');
      assert.equal(await page.locator('#demos input:visible, #demos .compare-divide:visible').count(), 0);
      await page.context().close();
    }
  });

  await check('at 50 the After headline is wholly on the After side', async () => {
    for (const width of [320, 390, 768, 1024, 1440]) {
      const page = await open({ viewport: { width, height: 900 } });
      const cut = await page.locator('#demos .page-after .page-headline').evaluateAll((items) => items.filter((el) => {
        const views = el.closest('.compare-views').getBoundingClientRect();
        const range = document.createRange();
        range.selectNodeContents(el);
        return [...range.getClientRects()].some((line) => line.left < views.x + views.width / 2);
      }).map((el) => el.textContent));
      assert.deepEqual(cut, [], `${width}px`);
      await page.context().close();
    }
  });

  await check('no sideways scroll, no clipped words, 44px targets, even at 200% text', async () => {
    for (const width of [320, 390, 768, 1024, 1440]) {
      for (const size of ['100%', '200%']) {
        const page = await open({ viewport: { width, height: 800 }, reducedMotion: 'reduce' });
        await page.addStyleTag({ content: `html { font-size: ${size} }` });
        const found = await page.evaluate(() => {
          const range = document.createRange();
          const clipped = [];
          for (const section of document.querySelectorAll('#roomza, #demos')) {
            const walker = document.createTreeWalker(section, NodeFilter.SHOW_TEXT);
            for (let node = walker.nextNode(); node; node = walker.nextNode()) {
              const el = node.parentElement;
              if (!node.textContent.trim() || el.closest('.visually-hidden, .compare-bar')) continue;
              range.selectNodeContents(node);
              if (!range.getClientRects().length) continue;
              range.selectNodeContents(node);
              const box = range.getBoundingClientRect();
              const frame = (el.closest('.page, .phone-screen') || document.body).getBoundingClientRect();
              if (box.right > frame.right + 0.5 || box.left < frame.left - 0.5 ||
                  (el.closest('.page') && box.bottom > frame.bottom + 0.5)) clipped.push(node.textContent.trim());
            }
          }
          const small = [...document.querySelectorAll('#roomza a, #demos input')]
            .filter((el) => el.getBoundingClientRect().height < 44).length;
          return { clipped, small, wide: document.documentElement.scrollWidth - innerWidth };
        });
        assert.deepEqual(found, { clipped: [], small: 0, wide: 0 }, `${width}px at ${size}`);
        await page.context().close();
      }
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
