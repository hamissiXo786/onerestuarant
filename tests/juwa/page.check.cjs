'use strict';

// Whole-page browser checks. Run with: node tests/juwa/page.check.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { serve } = require('./serve.cjs');

const ROOT = path.join(__dirname, '../../juwa');
const WIDTHS = [320, 390, 768, 1024, 1440];
const PAGES = ['', '404.html'];
const WA = /^https:\/\/wa\.me\/27814892374(\?text=.*)?$/;
/* Drawings of demo sites and apps: aria-hidden pictures, exempt from the text rules. */
const DRAWINGS = '.compare .page, .compare-bar, .phones, .stage-chat';
const MAX_BYTES = 400 * 1024;

async function main() {
  const server = await serve();
  const browser = await chromium.launch();
  const errors = [];
  const foreign = [];
  const broken = [];
  let failed = 0;

  async function open(options = {}, where = '', before) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...options });
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
    page.on('request', (request) => /^(data|blob):/.test(request.url()) ||
      request.url().startsWith(server.url) || foreign.push(request.url()));
    page.on('response', (response) => response.status() >= 400 && broken.push(`${response.status()} ${response.url()}`));
    if (before) await before(page);
    await page.goto(server.url + where);
    await page.evaluate(() => document.fonts.ready);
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

  /* Page width beyond the window, and any words that start or end outside it. */
  const overflow = (page) => page.evaluate((drawings) => {
    const range = document.createRange();
    const outside = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const el = node.parentElement;
      if (!node.textContent.trim() || el.closest(`script, .visually-hidden, .skip-link, ${drawings}`)) continue;
      if (!el.checkVisibility({ visibilityProperty: true })) continue;
      range.selectNodeContents(node);
      if ([...range.getClientRects()].some((r) => r.left < -0.5 || r.right > innerWidth + 0.5)) {
        outside.push(node.textContent.trim());
      }
    }
    return { wide: document.documentElement.scrollWidth - document.documentElement.clientWidth, outside };
  }, DRAWINGS);

  await check('no sideways scroll or lost words at any width, nor at 200% text', async () => {
    const sizes = [...WIDTHS.map((width) => [width, '100%']), [390, '200%'], [320, '200%']];
    for (const where of PAGES) {
      for (const [width, size] of sizes) {
        const page = await open({ viewport: { width, height: 800 }, reducedMotion: 'reduce' }, where);
        await page.addStyleTag({ content: `html { font-size: ${size} }` });
        assert.deepEqual(await overflow(page), { wide: 0, outside: [] }, `/${where} ${width}px at ${size}`);
        await page.context().close();
      }
    }
  });

  await check('every # link has a target', async () => {
    for (const where of PAGES) {
      const page = await open({}, where);
      const missing = await page.locator('a[href*="#"]').evaluateAll((links) => links
        .map((a) => a.getAttribute('href'))
        .filter((href) => !document.getElementById(href.slice(href.indexOf('#') + 1))));
      assert.deepEqual(missing, [], `/${where}`);
      await page.context().close();
    }
  });

  await check('every local asset, link and social image exists', async () => {
    const wanted = new Set(['robots.txt', 'sitemap.xml', '404.html'].map((file) => server.url + file));
    for (const where of PAGES) {
      const page = await open({}, where);
      const found = await page.evaluate(() => [
        ...[...document.querySelectorAll('[src], [href]')].map((el) => el.src || el.href),
        ...[...document.querySelectorAll('meta[property="og:image"]')]
          .map((el) => new URL(new URL(el.content).pathname, location.href).href),
      ].filter((url) => typeof url === 'string'));
      found.filter((url) => url.startsWith(server.url)).forEach((url) => wanted.add(url.split('#')[0]));
      await page.context().close();
    }
    for (const file of fs.readdirSync(path.join(ROOT, 'css'))) {
      const css = fs.readFileSync(path.join(ROOT, 'css', file), 'utf8');
      for (const [, url] of css.matchAll(/url\(\s*['"]?(?!data:|#)([^'")]+)/g)) {
        wanted.add(new URL(url, `${server.url}css/${file}`).href);
      }
    }
    assert.ok(wanted.size > 10);
    const missing = [];
    for (const url of wanted) if ((await fetch(url)).status !== 200) missing.push(url);
    assert.deepEqual(missing, []);
  });

  await check('og.png is 1200 by 630', async () => {
    const png = fs.readFileSync(path.join(ROOT, 'assets/og.png'));
    assert.equal(png.toString('latin1', 1, 4), 'PNG');
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630]);
  });

  /* Each section shows words, and every WhatsApp link on show goes to the right number. */
  async function stillWorks(page, label) {
    const sections = await page.locator('main section').evaluateAll((items) => items
      .map((el) => [el.id, el.innerText.trim().length]));
    assert.ok(sections.length >= 7, `${label}: sections`);
    sections.forEach(([id, length]) => assert.ok(length > 40, `${label}: #${id} has no visible text`));
    for (const where of ['.site-header', '#check', '#contact', '.site-footer']) {
      assert.ok(await page.locator(`${where} a[href*="wa.me"]:visible`).count() > 0, `${label}: no WhatsApp link in ${where}`);
    }
    const hrefs = await page.locator('a[href*="wa.me"]').evaluateAll((links) => links.map((a) => a.href));
    hrefs.forEach((href) => assert.match(href, WA, label));
  }

  await check('without JavaScript every section reads and WhatsApp links work', async () => {
    for (const width of [390, 1440]) {
      const page = await open({ javaScriptEnabled: false, viewport: { width, height: 844 } });
      await stillWorks(page, `${width}px, no JavaScript`);
      /* Follow one for real, without leaving this machine. */
      await page.context().route('https://wa.me/**', (route) => route.fulfill({ body: 'WhatsApp' }));
      await page.locator('#contact a.btn-primary').click();
      await page.waitForURL(WA);
      /* That one request was ours, and was answered here. */
      const followed = foreign.findIndex((url) => WA.test(url));
      assert.ok(followed >= 0);
      foreign.splice(followed, 1);
      await page.context().close();
    }
  });

  await check('with any one script missing, the page still reads and WhatsApp links work', async () => {
    const kept = errors.length;
    for (const script of fs.readdirSync(path.join(ROOT, 'js'))) {
      const page = await open({ reducedMotion: 'reduce' }, '', (p) => p.route(`**/js/${script}`, (route) => route.abort()));
      await stillWorks(page, `without ${script}`);
      assert.ok(await page.locator('.hero-demo .ticket:visible').count() > 0, `without ${script}: no ticket`);
      const thrown = errors.splice(kept).filter((message) => !/Failed to load resource/.test(message));
      assert.deepEqual(thrown, [], `without ${script}`);
      await page.context().close();
    }
  });

  await check('one h1, and no heading level is skipped', async () => {
    for (const where of PAGES) {
      for (const javaScriptEnabled of [true, false]) {
        const page = await open({ javaScriptEnabled }, where);
        const levels = await page.locator('h1, h2, h3, h4, h5, h6').evaluateAll((items) => items.map((el) => Number(el.tagName[1])));
        assert.equal(levels.filter((level) => level === 1).length, 1, `/${where}`);
        assert.equal(levels[0], 1, `/${where}: starts at h${levels[0]}`);
        levels.forEach((level, i) => i && assert.ok(level <= levels[i - 1] + 1, `/${where}: h${levels[i - 1]} then h${level}`));
        await page.context().close();
      }
    }
  });

  /* Real pixels: note each line of words and its colour, hide all words, photograph the page,
     then lay each colour over the pixels that were behind it. */
  async function lowContrast(page) {
    const words = await page.evaluate((drawings) => {
      const range = document.createRange();
      const found = [];
      const add = (text, el, rects, color) => {
        let alpha = 1;
        for (let at = el; at; at = at.parentElement) alpha *= Number(getComputedStyle(at).opacity);
        for (const r of rects) {
          if (r.width < 2 || r.height < 2 || r.right <= 0 || r.bottom + scrollY <= 0) continue;
          found.push({ text, color, alpha, x: r.x + scrollX, y: r.y + scrollY, w: r.width, h: r.height });
        }
      };
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const el = node.parentElement;
        const text = node.textContent.trim();
        if (!text || el.closest(`script, option, .visually-hidden, ${drawings}`)) continue;
        if (!el.checkVisibility({ visibilityProperty: true })) continue;
        range.selectNodeContents(node);
        add(text, el, range.getClientRects(), getComputedStyle(el).color);
      }
      /* What form controls show is not a text node. */
      for (const el of document.querySelectorAll('input[type="text"], select, textarea')) {
        if (!el.checkVisibility()) continue;
        const r = el.getBoundingClientRect();
        const inner = new DOMRect(r.x + 12, r.y + 8, Math.min(r.width - 48, 80), Math.min(r.height - 16, 24));
        add(`(${el.id})`, el, [inner], getComputedStyle(el).color);
      }
      /* The focused skip link lies over the header: what it covers is not on show. */
      const skip = document.querySelector('.skip-link');
      if (document.activeElement !== skip) return found;
      const over = skip.getBoundingClientRect();
      return found.filter((word) => word.text === skip.textContent.trim() || word.x >= over.right + scrollX ||
        word.x + word.w <= over.left + scrollX || word.y >= over.bottom + scrollY || word.y + word.h <= over.top + scrollY);
    }, DRAWINGS);
    /* Not addStyleTag, which waits for an event that never comes with JavaScript off. */
    await page.evaluate((css) => document.head.append(Object.assign(document.createElement('style'), { textContent: css })),
      `*, *::before, *::after, ::placeholder { transition: none !important; }
      body *, body *::placeholder { color: transparent !important; -webkit-text-fill-color: transparent !important;
      text-decoration-color: transparent !important; text-shadow: none !important; caret-color: transparent !important; }
      .leaf-marker::before { visibility: hidden; }`);
    const shot = (await page.screenshot({ fullPage: true })).toString('base64');
    /* Worked out on a blank page of its own: with JavaScript off, the image would never load. */
    const lab = await (await browser.newContext()).newPage();
    return lab.evaluate(async ({ words, shot }) => {
      const image = new Image();
      image.src = `data:image/png;base64,${shot}`;
      await image.decode();
      const canvas = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height });
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(image, 0, 0);
      const dot = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
      const light = ([r, g, b]) => [r, g, b]
        .map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4))
        .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
      const low = [];
      for (const word of words) {
        const x = Math.max(0, Math.ceil(word.x + 1));
        const y = Math.max(0, Math.ceil(word.y + 2));
        const w = Math.min(image.width - x, Math.floor(word.w - 2));
        const h = Math.min(image.height - y, Math.floor(word.h - 4));
        if (w < 1 || h < 1) continue;
        const data = ctx.getImageData(x, y, w, h).data;
        const behind = new Map();
        for (let i = 0; i < data.length; i += 4) {
          const key = `${data[i]},${data[i + 1]},${data[i + 2]}`;
          behind.set(key, (behind.get(key) || 0) + 1);
        }
        let worst = 21;
        for (const [key, count] of behind) {
          /* A stray pixel or two is an edge, not the ground the word stands on. */
          if (count < (w * h) * 0.02) continue;
          dot.globalAlpha = 1;
          dot.fillStyle = `rgb(${key})`;
          dot.fillRect(0, 0, 1, 1);
          dot.globalAlpha = word.alpha;
          dot.fillStyle = word.color;
          dot.fillRect(0, 0, 1, 1);
          const [a, b] = [light(dot.getImageData(0, 0, 1, 1).data), light(key.split(',').map(Number))];
          worst = Math.min(worst, (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05));
        }
        if (worst < 4.5) low.push(`${worst.toFixed(2)} ${word.text.slice(0, 50)}`);
      }
      return { checked: words.length, low };
    }, { words, shot });
  }

  await check('the contrast measure does catch faint words', async () => {
    const page = await open();
    await page.addStyleTag({ content: '#about p { color: #9aa69f !important; }' });
    assert.ok((await lowContrast(page)).low.length >= 2);
  });

  await check('all words are at least 4.5:1 against what is behind them', async () => {
    const states = {
      'as loaded': async () => {},
      'in use': async (page) => {
        await page.locator('button[data-biz="driving"]').click();
        for (const name of ['phone', 'speed', 'contact', 'current', 'google']) {
          /* A click on the element itself: the phone dock may lie over it. */
          await page.locator(`input[name="check-${name}"][value="${name === 'phone' ? 'no' : 'yes'}"]`).evaluate((el) => el.click());
        }
        await page.locator('#check-business').fill('Sample Shop');
        await page.locator('#contact-name').fill('Sample Name');
        await page.locator('#contact-details').fill('Sample details');
        await page.locator('#contact-need').selectOption('A mobile app');
        await page.locator('.skip-link').focus();
      },
      'no JavaScript': null,
    };
    for (const width of [390, 1440]) {
      for (const [state, act] of Object.entries(states)) {
        const page = await open({ viewport: { width, height: 844 }, reducedMotion: 'reduce', javaScriptEnabled: !!act });
        if (act) await act(page);
        const { checked, low } = await lowContrast(page);
        assert.ok(checked > 80, `${width}px ${state}: only ${checked} lines looked at`);
        assert.deepEqual(low, [], `${width}px ${state}`);
        await page.context().close();
      }
    }
    const page = await open({}, '404.html');
    assert.deepEqual((await lowContrast(page)).low, [], '404');
  });

  await check('the whole page weighs under 400 KB', async () => {
    for (const width of [390, 1440]) {
      const sizes = new Map();
      const pending = [];
      const page = await open({ viewport: { width, height: 844 } }, '', (p) => p.on('response', (response) => {
        pending.push(response.body().then((body) => sizes.set(response.url(), body.length)));
      }));
      /* Bring lazy images in. */
      for (const section of await page.locator('main section, footer').all()) await section.scrollIntoViewIfNeeded();
      await page.waitForLoadState('networkidle');
      await Promise.all(pending);
      sizes.delete(`${server.url}assets/og.png`);
      const total = [...sizes.values()].reduce((sum, size) => sum + size, 0);
      console.log(`     ${width}px: ${(total / 1024).toFixed(1)} KB in ${sizes.size} files, before compression`);
      assert.ok(sizes.size > 10);
      assert.ok(total < MAX_BYTES, `${total} bytes`);
      await page.context().close();
    }
  });

  await check('no console errors, no failed requests and nothing leaves the server', async () => {
    assert.deepEqual(errors.filter((message) => !/Failed to load resource/.test(message)), []);
    assert.deepEqual(broken, []);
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
