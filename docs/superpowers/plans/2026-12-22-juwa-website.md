# Juwa Innovations Website Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build juwa.co.za, a one-page static site that turns Durban business owners into WhatsApp enquiries.

**Architecture:** One `index.html` with a CSS file per area and small classic scripts. All message text comes from one pure, unit-tested file (`js/messages.js`); the other scripts only wire the DOM. Everything has a working no-JS state.

**Tech Stack:** HTML, CSS, vanilla JS (classic scripts, no modules, so it also opens from disk). Tests: `node --test` and the globally available Playwright.

**Spec:** docs/superpowers/specs/2026-12-22-juwa-website-design.md

## Global Constraints

- Site files only in `juwa/`; tests only in `tests/juwa/`. Never touch other files in the repo.
- All asset URLs relative. No third-party requests, no dependencies, no build step.
- WhatsApp: shown as `081 489 2374`, linked as `https://wa.me/27814892374`.
- Business name: `Juwa Innovations`. Prices shown: only `Free` and `From R1,299`.
- Colours only via the CSS variables in Task 1. Gold is only for `.btn-primary` and focus rings.
- Banned: grids of identical rounded cards, icon-in-circle rows, gradient text, glass blur, uppercase kicker labels above headings, emoji, stock photos, invented numbers or testimonials. `border-radius` only on chat bubbles and drawn phone frames; use `var(--cut)` clip-path corners elsewhere.
- Copy given in the plan is verbatim. No em dashes in copy. The two demo businesses are always labelled made-up.
- Text contrast at least 4.5:1. Touch targets at least 44px. No horizontal scroll at 320px. Visible focus.
- Under `prefers-reduced-motion: reduce`: no animation, final states shown.
- No model names in commits or files.

## Review Focus

- Business names with `&`, quotes, emoji or line breaks reach WhatsApp intact (Task 1).
- The check is sent with some questions unanswered: say "Not sure", never "undefined" (Task 1).
- JS disabled or a script fails: all content and WhatsApp links still work (Task 6).
- Switching hero business mid-animation leaves no stray bubbles or timers (Task 2).
- 320px phones and 200% text size: no clipped text or sideways scroll (Task 6).

---

### Task 1: Foundation: messages, page shell, brand

**Files:** Create `juwa/index.html`, `juwa/404.html`, `juwa/css/base.css`, `juwa/js/messages.js`, `juwa/js/main.js`, `juwa/assets/logo.svg`, `juwa/assets/logo-light.svg`, `juwa/assets/favicon.svg`, `juwa/assets/fonts/*.woff2`, `juwa/.htaccess`, `juwa/robots.txt`, `juwa/sitemap.xml`, `tests/juwa/messages.test.cjs`

**Interfaces, produces:** `window.Juwa` (and `module.exports` when `module` exists):
- `waLink(text: string): string`
- `QUESTIONS: {id, ask, label}[]`
- `checkMessage({business?: string, noSite?: boolean, answers?: Record<id, 'yes'|'no'>}): string`
- `checkResult(answers): {yes: number, answered: number, text: string}`
- `enquiryMessage({name?, business?, need?, details?}): string`
- CSS: variables, `.wrap` (max 1180px, side padding `clamp(20px,5vw,56px)`), `.btn`, `.btn-primary` (gold ground, deep text), `.btn-line` (outlined, currentColor), `.leaf-marker`, `.band-deep|emerald|paper|white`, `.visually-hidden`
- Empty `<section>`s in this order with ids: `top`, `check`, `prices`, `roomza`, `demos`, `process`, `about`, `contact`; `<html class="no-js">`, and `main.js` swaps it to `js`.

- [ ] **Step 1: Write `tests/juwa/messages.test.cjs`** using `node:test`, with these cases:

```js
QUESTIONS.map(q => q.id)            // ['phone','speed','contact','current','google']
QUESTIONS.map(q => q.label)         // ['Works on a phone','Loads quickly','Contact button works','Up to date','Shows on Google']
waLink('a & b\nc')                  // 'https://wa.me/27814892374?text=a%20%26%20b%0Ac'
checkMessage({})                    // 'CHECK\n\nHi Hamissi, please check my website.'
checkMessage({ business: '  Sipho & Sons "Deli" ', answers: { phone: 'yes', google: 'no' } })
// 'CHECK\n\nBusiness: Sipho & Sons "Deli"\nWorks on a phone: Yes\nLoads quickly: Not sure\nContact button works: Not sure\nUp to date: Not sure\nShows on Google: No'
checkMessage({ business: 'Zed', noSite: true })
// 'CHECK\n\nBusiness: Zed\nI don\'t have a website yet.'
checkResult({}).text                // 'Answer what you can. Not sure is fine too.'
checkResult({ phone:'yes' })        // yes 1, answered 1, text '1 of 5 so far.'
// all five answered:
// 5 yes: 'All five. Your site is in good shape. I can still look for what you might have missed.'
// 3-4 yes: 'Good roots, a few gaps. Send it to me and I\'ll tell you what to fix first.'
// 0-2 yes: 'Your site is probably costing you customers. Send it to me and I\'ll tell you what to fix first.'
enquiryMessage({})                  // 'Hi Hamissi, I\'d like to talk about a project.'
enquiryMessage({ name:'Thandi', business:'Glow\nSalon', need:'A new website', details:' Opening in March ' })
// 'Hi Hamissi, I\'d like to talk about a project.\n\nName: Thandi\nBusiness: Glow Salon\nI need: A new website\nDetails: Opening in March'
```
Single-line fields collapse whitespace; `details` keeps line breaks and is cut to 600 characters without splitting an emoji.

- [ ] **Step 2: Run** `node --test tests/juwa/` Expected: FAIL, module not found.
- [ ] **Step 3: Implement `messages.js`.** Question `ask` text: `Does it work properly on a phone?` / `Does it load in a few seconds?` / `Do the contact buttons actually work?` / `Is everything on it up to date?` / `Does it come up when you search for it on Google?`
- [ ] **Step 4: Run again.** Expected: PASS.
- [ ] **Step 5: Fonts and logo.** Get latin variable woff2 from npm tarballs `@fontsource-variable/montserrat` and `@fontsource-variable/hanken-grotesk` (normal, wght) with their OFL licences. Logo source: the `<svg id="juwa-logo">` in the recreation file named in your dispatch. `logo.svg`: mark only (no `<text>`), cropped viewBox `-165 -2 330 354`. `logo-light.svg`: same, green parts `#F3F5F0`, copper parts `#EDB796`. `favicon.svg`: light mark on a deep square. In the header, the mark sits beside live text JUWA / INNOVATIONS in Montserrat.
- [ ] **Step 6: Shell and base.css.** Variables: `--deep #08291E; --emerald #0F4A33; --leaf #22774F; --paper #F3F5F0; --white #FFFFFF; --ink #14201A; --muted #4C5B53; --copper #C47F5B; --copper-light #EDB796; --gold #E2B54A; --cut` (clip-path cutting top-right and bottom-left corners by 14px). Headings Montserrat 800, line-height 1.02 to 1.1, letter-spacing -0.03em, `text-wrap: balance`; h1 `clamp(2.5rem, 6.2vw, 5rem)`, h2 `clamp(2rem, 4.4vw, 3.4rem)`; body Hanken 1.0625rem/1.6. Skip link. Header not sticky, sits on the deep hero; links Free check, Prices, Work, About, and `WhatsApp 081 489 2374`. Below 760px hide the four text links. Title `Juwa Innovations | Websites and apps for Durban businesses`; description `Websites from R1,299, booking and order forms that land on your WhatsApp, and mobile apps. Durban web and app studio. Free website check.`; canonical `https://juwa.co.za/`; Open Graph tags with `https://juwa.co.za/assets/og.png` (made in Task 6); JSON-LD ProfessionalService (name, url, telephone +27814892374, areaServed Durban, founder Hamissi). Footer: `Juwa Innovations, Durban`, number, `This site sets no cookies and stores nothing you type. Forms open WhatsApp on your own phone.`, `© <span data-year>2026</span>` which `main.js` sets to the current year.
- [ ] **Step 7: 404 page** in brand: `This page isn't here.` / `The link may be old or mistyped.` / link `Back to the home page`. Its asset URLs start with `/` because it can be served at any depth. `.htaccess`: `ErrorDocument 404 /404.html`, compression and cache headers inside `<IfModule>`, HTML not cached, and a commented-out HTTPS redirect with a note to enable it once SSL is active.
- [ ] **Step 8: Commit** `Add Juwa site foundation`.

### Task 2: Hero

**Files:** Modify `juwa/index.html` (`#top`); create `juwa/css/hero.css`, `juwa/js/hero.js`, `tests/juwa/hero.check.cjs`

**Consumes:** `Juwa.waLink`, `Juwa.checkMessage`, base classes.

Copy: h1 `Stop taking orders in 40 messages.` Text: `I build websites and apps for Durban businesses. Your customer fills in one form, and you get one tidy WhatsApp.` Buttons: primary `Get a free website check` to `#check`; line `See prices` to `#prices`. Under the stage: `Demo. Both businesses are made up.` Switch (two real buttons with `aria-pressed`): `Bakery`, `Driving school`. Button `Play again`.

Chat, bakery (customer C, you Y): C `Hi do u make cakes` / Y `Hi! Yes we do. For when?` / C `Saturday` / C `Or Sunday actually` / Y `How many people?` / C `20ish. Maybe 25` / Y `Which flavour?` / C `What do u have` . Tidy: `New cake order` Name Ayanda; Date Sat 16 January; Size 25 people; Flavour Vanilla and lemon; Message on cake Happy 30th Mum.
Chat, driving school: C `Hi how much for lessons` / Y `Hi, manual or automatic?` / C `Manual i think` / Y `Do you have your learner's?` / C `Yes` / C `Can i start tomorrow` / Y `What time suits you?` / C `After work` . Tidy: `New lesson booking` Name Lwazi; Car Manual; Licence Code 08; Learner's Yes; Preferred time Weekdays after 17:00.

Design: deep band filling most of the first screen, headline left (about 7 of 12 columns), tall chat stage right that runs past the band's bottom edge into the next band on desktop. Bubbles pile up fast, slightly overlapping and unruly; then they fold down and one crisp ticket-like message (cut corners, copper rule, label/value rows) lands. The ticket is the visual hero: large, white, sharp. Stage height fixed so nothing below moves. Phones: headline, text, buttons, then stage.

- [ ] **Step 1: Write `hero.check.cjs`** (Playwright on a small static server over `juwa/`): after 9s the ticket shows `Ayanda` and no visible bubbles; clicking `Driving school` mid-sequence then waiting 9s shows `Lwazi`, one ticket, no bakery text; with reduced motion the ticket is visible within 300ms; with JS off the ticket is visible; no console errors.
- [ ] **Step 2: Run, expect FAIL. Step 3: Implement** (one cancel token per run clears all timers; whole sequence 6 to 8s, plays once, pauses if the stage is off screen at load; animated chat is `aria-hidden`, ticket is readable text). **Step 4: Run, expect PASS.**
- [ ] **Step 5: Screenshot** 390x844 and 1440x900 mid-chat and at the end, look at them, fix what looks weak. **Step 6: Commit** `Add Juwa hero demo`.

### Task 3: Website check tree

**Files:** Modify `juwa/index.html` (`#check`); create `juwa/css/check.css`, `juwa/js/check.js`, `tests/juwa/check.check.cjs`

**Consumes:** `Juwa.QUESTIONS`, `checkMessage`, `checkResult`, `waLink`.

Copy: h2 `Is your website doing its job?` Text: `Five quick questions. Every yes grows the tree.` Field `Business name (optional)`. Checkbox `I don't have a website yet`. Button `Send my check on WhatsApp`. Note: `I'll send back a short list of what to fix. It's free, with no obligation.`

Tree: inline SVG of the logo mark, large. Trunk always solid. Five groups `data-leaf="phone|speed|contact|current|google"`: phone = top crown diamond; speed = upper-left leaves and their branch; contact = lower-left leaves and branches; current = upper-right (copper); google = lower-right (copper). Empty: thin 2px outline. Yes: fills and scales from its branch end in 500ms. No: stays outline. Five yes makes the exact logo.

- [ ] **Step 1: Write `check.check.cjs`:** answer yes to all five and every group has `is-grown` and the result is the 5-yes text; switch one to No and it loses `is-grown`; button `href` equals `waLink(checkMessage(...))` after each change including a business name `Sipho & Sons`; ticking no-website hides the questions, empties the tree and sends the no-site message; unticking restores answers; radios work by keyboard; JS off leaves a working `CHECK` link and hides the form controls that would do nothing.
- [ ] **Step 2: Run, expect FAIL. Step 3: Implement.** Questions are fieldsets with Yes/No radios styled as two adjoining angular segments in a plain ruled list, no cards. Result in `aria-live="polite"`. Desktop: tree about 5 columns, sticky while questions scroll; phones: tree on top, about 240px, kept visible while answering. **Step 4: Run, expect PASS.**
- [ ] **Step 5: Screenshot** both sizes at 0, 3 and 5 yes; fix. **Step 6: Commit** `Add Juwa website check`.

### Task 4: Prices, process, about, contact

**Files:** Modify `juwa/index.html` (`#prices`, `#process`, `#about`, `#contact`); create `juwa/css/content.css`, `juwa/js/contact.js`, `tests/juwa/contact.check.cjs`

**Consumes:** `enquiryMessage`, `waLink`.

**Prices** h2 `What it costs`; text `Two set prices. Everything else gets a clear quote after the free check, before any work starts.` Set like a restaurant menu: name, leader line, price, description under the name. First two items larger than the rest.
- `Small business website` | `From R1,299` | `A clean, mobile-friendly website with a contact button that goes to your WhatsApp.`
- `Website check` | `Free` | `I look at your website or Google listing and send you a short list of what to fix.`
- then `Quoted` for: `Website refresh` `Bring an outdated site up to date: new look, working menus and buttons, current info.` / `Booking and order forms` `Customers fill in one form and you get one tidy message on WhatsApp.` / `Google Business Profile set-up` `Set up or tidy your Google listing so local customers can find and call you.` / `Mobile apps` `Android and iPhone apps for your business, from idea to launch.`
- `Roomza for landlords` | `Ask for a demo` (link to `#roomza`) | `My rentals app, for listing rooms and keeping tenant enquiries in one place.`

**Process** h2 `From first message to live site`. Ordered list, on desktop each step sits higher than the last along one rising branch with leaf nodes, on phones a vertical trunk: `Check` `I look at what you have now.` / `Call` `A quick call about what you need.` / `Quote` `A clear price before anything starts.` / `Build` `I build it.` / `Review` `You look it over and ask for changes.` / `Live` `It goes online under your name.`

**About** h2 `You deal with me, not a call centre.` Text: `I'm Hamissi. I'm a software developer, and I used to lecture robotics and coding. Now I run Juwa Innovations, a small web and app studio in Durban.` / `I'll explain things in plain language, tell you what you don't need, and build the part that brings in work.` Large cropped logo mark as the picture; no photo or placeholder.

**Contact** (deep band) h2 `Tell me what you need.` Fields: `Your name`, `Business name`, `What do you need?` (select: `A new website`, `A website refresh`, `A booking or order form`, `Google Business Profile set-up`, `A mobile app`, `A Roomza demo`, `Not sure yet`), `Anything else?`. Beside it, a live preview using the hero's ticket look, headed `What I'll receive`. Button `Send on WhatsApp`. Then `Or message 081 489 2374 directly.`

- [ ] **Step 1: Write `contact.check.cjs`:** typing updates the preview and the button `href` to `waLink(enquiryMessage(...))`; text `<img src=x onerror=alert(1)>` appears as text and creates no element; empty form still sends the default message; a link to `#contact` with `data-need="A Roomza demo"` preselects it; JS off leaves a plain WhatsApp link.
- [ ] **Step 2: Run, expect FAIL. Step 3: Implement. Step 4: Run, expect PASS.**
- [ ] **Step 5: Screenshot** both sizes, fix. **Step 6: Commit** `Add Juwa prices, process, about and contact`.

### Task 5: Work: Roomza and before/after demos

**Files:** Modify `juwa/index.html` (`#roomza`, `#demos`); create `juwa/css/work.css`, `juwa/js/compare.js`, `tests/juwa/work.check.cjs`

**Roomza** (emerald band) h2 `Roomza, my own rentals app`. Text: `I built Roomza for landlords and the people renting from them. Rooms and flats are listed in one place, and every enquiry stays with its listing instead of getting lost in a chat.` List with leaf markers: `Tenants find places near them` / `Lease requests arrive with a move-in date and length` / `Viewings are arranged in the app` / `Landlord and tenant chat in one thread`. Button `Ask for a demo` to `#contact` with `data-need="A Roomza demo"`. Beside it, two overlapping phone screens drawn in HTML/CSS (listings, lease request), caption `Illustration of the app.` Rents shown in the drawing must read as sample data (`Sample listing`). No payment features.

**Demos** h2 `Same business, better website`. Text `Two made-up Durban businesses, before and after. Drag the handle.` Two full-width comparisons, stacked, the second offset; each a drawn browser page, "after" beneath and "before" clipped on top, driven by an `<input type="range">` with a leaf-shaped handle, tags `Before` and `After`.
- `Kestrel Lane Driving School`. Before: dated 2010s look, `Welcome to our website`, `Call us for prices`, `© 2021`, no form. After: `Learn to drive in Durban`, form with Manual/Automatic, Licence code, Preferred time, `Book on WhatsApp`. Line: `Now learners book a lesson without phoning first.`
- `Butter & Bloom Bakery`. Before: `WhatsApp us to order`, cramped, no menu. After: `Order a cake`, form with Date, Size, Flavour, Message on cake, `Send order`. Line: `Now every order arrives complete.`
Demo pages are pictures: `aria-hidden`, `inert`, with a text description for screen readers. Each has its own small palette so they look like different businesses, not like Juwa.

- [ ] **Step 1: Write `work.check.cjs`:** setting the range to 0, 50, 100 changes the clip to match; arrow keys move it; nothing inside a demo is focusable; JS off shows before and after one above the other; no console errors.
- [ ] **Step 2: Run, expect FAIL. Step 3: Implement. Step 4: Run, expect PASS.**
- [ ] **Step 5: Screenshot** both sizes, fix. On phones the demos use a phone-width layout, not a shrunken desktop. **Step 6: Commit** `Add Juwa work section`.

### Task 6: Whole-page checks and upload package

**Files:** Create `tests/juwa/page.check.cjs`, `juwa/assets/og.png` (1200x630), `docs/juwa-upload.md`

- [ ] **Step 1: Write and run `page.check.cjs`:** at 320, 390, 768, 1024, 1440: no horizontal scroll; at 390 with root font 200%: none either; every `#` link has a target; every local asset returns 200; no request leaves the server; with JS off every section has visible text and a WhatsApp link works; one h1, no skipped heading levels; all text at least 4.5:1; total transfer under 400 KB excluding og.png. Fix what fails.
- [ ] **Step 2: og.png** from a Playwright screenshot of a branded layout: mark, `Websites and apps for Durban businesses`, `juwa.co.za`.
- [ ] **Step 3: `docs/juwa-upload.md`:** short DirectAdmin and cPanel upload steps, enabling SSL, then the HTTPS redirect.
- [ ] **Step 4: Run everything**, commit `Add Juwa page checks and upload guide`.
