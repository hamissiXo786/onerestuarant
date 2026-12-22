# Juwa Innovations website: design

Approved by Hamissi on 22 December 2026 ("Go with this design").

## Intent
A one-page site for juwa.co.za that turns Durban small business owners (and landlords, for Roomza) into WhatsApp enquiries. The one next step everywhere: a free website check, by sending CHECK on WhatsApp to 081 489 2374.

## Goals
- A phone visitor understands what Juwa does and can message within one screen.
- The page demonstrates the product: forms that become one tidy WhatsApp message.
- Looks like it belongs to this logo and nobody else.

## Non-goals and anti-goals
No CMS, blog, server code, analytics or cookies. No real client names. No testimonials, statistics, stock photos or client logos. No grids of identical rounded cards, icon-in-circle feature rows, gradient text, glass panels, or small uppercase label above every heading.

## Constraints
Plain HTML, CSS, JS with no build step. Uploads to public_html on DirectAdmin or cPanel. Lives in `juwa/`; the restaurant site at the repo root is untouched. Self-hosted fonts, no third-party requests.

## Approaches considered
1. One long page with interactive demos (picked): one path to one action, quick to upload and maintain.
2. Multi-page site: better for later SEO pages, but thin today with only two set prices and no client work.
3. WordPress/Elementor: easy editing, but slower and it is the look he asked to avoid.

## Look
- **Source:** the J-tree logo. Its faceted leaf (an angular, pointed polygon) is the only decorative motif: list markers, the check tree, process nodes, slider handle. Corners are square or cut at an angle, not pill-rounded; chat bubbles are the exception, as real chat has them.
- **Colour:** emerald leads. deep `#08291E`, emerald `#0F4A33`, leaf `#22774F`, paper `#F3F5F0`, white `#FFFFFF`, ink `#14201A`, muted `#4C5B53`, copper `#C47F5B`, copper light `#EDB796`, gold `#E2B54A` (focus rings and the main button only).
- **Type:** Montserrat Variable (the logo's typeface) for headings, heavy and tightly set; Hanken Grotesk Variable for text.
- **Rhythm:** full-bleed bands: deep (hero), paper (check), white (prices), emerald (Roomza), paper (demos), white (process, about), deep (contact). Left-aligned, asymmetric.
- **Motion:** one hero sequence, leaves growing on the check, nothing else beyond hover and focus. All off under `prefers-reduced-motion`.

## Page
1. **Header:** logo, links (Free check, Prices, Work, About), WhatsApp link. No hamburger; on phones the links are hidden and logo + WhatsApp stay.
2. **Hero:** messy order chat collapses into one tidy message. Switch between Butter & Bloom Bakery and Kestrel Lane Driving School, labelled made-up. Replay button.
3. **Website check:** five questions, Yes/No. Each Yes fills part of the logo tree; five complete the logo. Result line, optional business name, button that opens WhatsApp with CHECK and the answers. A "no website yet" path.
4. **Prices:** set like a menu, seven services. Only "Free" and "From R1,299" are prices; the rest are quoted after the free check.
5. **Work:** Roomza (described only by what the app does today: listings near you, lease requests, viewings, chat; no payments), then two draggable before/after demos of the fictional businesses.
6. **How it works:** check, call, quote, build, review, live.
7. **About:** first person, Hamissi, software developer, former robotics and coding lecturer.
8. **Contact:** a short form with a live preview of the WhatsApp message it will send, proving the pitch.
9. **Footer:** year always current.

## Resilience
Works without JS: every WhatsApp action is a real link with a generic message, demos show their finished state. Keyboard operable, WCAG AA contrast, 320px wide up. Page weight under 400 KB.

## Left to the builder
Exact spacing, breakpoints, illustration detail inside the demos.
