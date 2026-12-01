# Ohm8 Café website

This is a mobile-first website for **Ohm8 Café, Thiruvarur** ("A Sip of Tradition. A Taste of Pure Joy."). It has three pages: **Home**, **Menu** and **Celebration Cakes**. An Express server saves order requests sent from the site.

- HTML5 + Tailwind CSS (CLI build) + vanilla JS (no front-end libraries)
- Node.js + Express serves `public/` and handles `POST /api/enquiry`, saving to `data/enquiries.json`
- Fonts are self-hosted (Baloo 2 + Poppins, SIL OFL). Images are WebP. Also includes Bakery JSON-LD, gzip and security headers.

## Quick start

```bash
npm install
npm run build     # compiles src/input.css → public/css/styles.css (minified)
npm start         # http://localhost:3000
npm run dev       # Tailwind watcher + auto-restarting server, for editing
```

## Where the content came from

The business details, product names and most of the wording were taken from the current ohm8cafe.com:

- **Phones:** +91 63792 48847 (main and WhatsApp), +91 84386 62704 and +91 97511 50720
- **Email:** sales@ohm8cafe.com
- **Outlets:** Mudikondan (address), Pulivalam and Thiruvarur Nagai Road (Maps link)
- **Social:** Instagram and Facebook
- **Products:** all sweets and snacks, bakes, tea blends and Malgudi Filter Coffee

The current site uses an extra number, "+1 555-555-5556", which looks like a leftover template placeholder. It was **not** used here.

## Before going live: confirm or fill these in

None of the following was on the current site, so the new site avoids making claims about them. Fill them in once you have the facts:

| What | Where |
|---|---|
| **Opening hours** | Not shown anywhere yet. Add to the top bar/footer and add `openingHoursSpecification` to the JSON-LD in each page's `<head>`. |
| **Prices** | Cards say "Price on WhatsApp". Add real prices to `index.html` (featured cards) and `menu.html` if you want them shown. |
| **Reviews** | There's a commented-out review template in the Proof section of `index.html`. Paste in 3 **real** reviews, with the customers' permission. |
| **Eggless, delivery area, payment FAQ answers** | `index.html` → FAQ. The current answers say "our team will confirm"; replace them with your actual policy. |
| **Pulivalam address**, Thiruvarur PIN | Footer (all pages) and JSON-LD |
| **Magilancheri branch** | Your poster lists Magilancheri as a branch, but the website's contact page doesn't. Add it to the footer if it's still open. |
| **"80+ sweets & snacks" counter** | Counted from the current product list. Update `data-counter` if that changes. |

## Images

`public/images/` contains:

- **Product photos taken from ohm8cafe.com:** milk-mysore-pak, moti-laddu, kaju-katli, ghee-mysore-pak, gulab-jamun, butter-murukku, traditional-murukku, aval-mixture, special-mixture, paal-bun. Several are small (around 200–300 px wide) and look soft on large screens. Replace them with your own higher-resolution photos (at least 600×450, 4:3) using the same file names. Some look like stock or downloaded photos, so make sure you have the rights to every image you publish.
- **Logo mark** (`ohm8-mark*.webp`, `favicon-32.png`, `apple-touch-icon.png`): cropped from your Tamil poster. If you have the original logo file, replace these at the same sizes.
- **Illustrations (placeholders):** `hero-cake.webp`, `celebration-cake.webp` and `filter-coffee.webp`. Swap in real photos of your cakes and coffee. The cake on your poster has a faint watermark, so it was not used.

To change the WhatsApp number, edit `WHATSAPP_NUMBER` in `public/js/main.js` **and** the `wa.me/916379248847` / `tel:` links in the HTML.

The header and footer are repeated in each HTML page (`index`, `menu`, `custom-cake`, `404`). If you edit them, edit all four.

## Enquiry API

`POST /api/enquiry` (JSON or form-encoded)

| Field | Rule |
|---|---|
| `name` | 2–60 letters |
| `phone` | Indian mobile, 10 digits (optional +91/0 prefix); saved as `+91XXXXXXXXXX` |
| `occasion` | one of the dropdown values |
| `date` | `YYYY-MM-DD`, from tomorrow up to 180 days ahead (IST) |
| `size` | one of the dropdown values |
| `message` | optional, ≤ 500 chars |

Responses:

- `201 {"ok":true,"id":"…","message":"Thank you, Priya! …"}`
- `422 {"ok":false,"message":"…","errors":{"phone":"…"}}`
- `400` malformed body · `429` more than 5 requests per IP in 10 minutes

There is also a hidden honeypot field (`website`) that silently drops spam bots. Writes are queued and atomic, so concurrent submissions can't corrupt the file.

Read enquiries in `data/enquiries.json`. It is git-ignored because it contains customer phone numbers. Don't commit it or serve it publicly, and back it up.

## Deploying

Any Node host works (Render, Railway, a VPS with PM2, etc.):

1. `npm ci && npm run build`
2. `NODE_ENV=production PORT=3000 node server.js`
3. Put it behind HTTPS. `data/` must be on a **persistent** disk: on hosts with ephemeral storage, enquiries are lost on restart.

## Project layout

```
server.js               Express server + /api/enquiry
tailwind.config.js      brand colours, fonts, coloured shadows
src/input.css           Tailwind source + components, animations, reduced-motion rules
scripts/dev.js          runs Tailwind --watch and the server together
public/                 index.html, menu.html, custom-cake.html, 404.html, css/, js/main.js, images/, fonts/
data/enquiries.json     saved enquiries
```

## Accessibility & performance notes

- Brand colours are used for backgrounds and decoration. Text uses darker "ink" shades (`text-pink-ink` etc.) so every pairing passes WCAG AA.
- `prefers-reduced-motion` stops the floating cake, marquee, counter animation and hover lifts.
- The hero image is preloaded and **not** lazy-loaded (it's the LCP element). All other images use `loading="lazy"`.
- Off-screen sections use `content-visibility: auto` to speed up the first paint.
