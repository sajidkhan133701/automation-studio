# Automation Studio — storefront + customer dashboard

**Live:** https://automationstudio.online · **Default theme: light** (sun/moon toggle, remembered per browser, no flash on load).

Static site (no build step). Five files do everything:

```
site/
├── index.html          landing / catalog
├── app.html            customer dashboard (hashed panels)
├── assets/site.css     design system + dashboard styles
├── assets/site.js      catalog, checkout modal, demo store
├── assets/app.js       dashboard renderer
└── assets/logo.png     the AS monogram (same file the licence panel uses)
```

Deploy: `npx wrangler pages deploy site --project-name automation-studio` (or drag the folder into
Cloudflare Pages). Fonts load from Google Fonts; everything else is local, so it also runs from `file://`
except the clipboard API.

---

## 1. Design direction

**Positioning:** a licence store, not a chat window. The page has to feel like infrastructure — dark, precise,
fast — because the product is a key that activates software, not a service you negotiate.

| Decision | Why |
|---|---|
| Near-black canvas `#070A16` with a 64px grid and two soft radial glows | depth without the usual purple "AI SaaS" gradient; reads as technical, not decorative |
| One accent: orange `#F26A21` (from the logo), cyan `#2CC7F5` only for tags/links | a second full accent would fight the product photography-free layout |
| Inter for text, JetBrains Mono for labels, keys and numbers | mono labels make the page feel like a console; keys and IDs are monospaced anyway |
| Hairline borders `rgba(255,255,255,.075)` instead of shadows | crisp on dark, no muddiness; shadows only on hover and the console card |
| Section labels `01 / CATALOG` | gives the page a spine and makes it scannable |
| Console card in the hero, tilted 4° | shows the actual mechanic (key + expiry + signature) instead of an abstract illustration |

**Type scale:** h1 clamp 38–62px / -2.4px tracking · h2 27–38px · body 15px · meta 11–12.5px mono.
**Spacing:** 8px base, sections 86px vertical, cards 16–24px padding, radius 16px (10px for controls).
**Motion:** 14px rise + fade on scroll, 26ms character typing in the hero key, 160ms hover lifts.
Everything is disabled under `prefers-reduced-motion`, and `.reveal` is gated behind `html.js` so a script
failure can never leave the page blank.

---

## 2. Page architecture

1. **Header** — logo, four anchors, Sign in, Get started. Sticky with a blur that only gains a border after 8px
   of scroll. On mobile the anchors collapse into a hamburger; Sign in moves into that menu.
2. **Hero** — one promise ("Buy the tool. Get the key in seconds."), one paragraph, two actions, four facts, and
   the console card that types out a real-looking key.
3. **Strip** — 5 products · under 60s · 1–10 machines · 24/7 dashboard. Restates the offer in numbers.
4. **Catalog** — filter chips (All / AI / Productivity / Developer) and five product cards. Each card: category
   tag, stock pill, name, one-line description, delivery + duration + seats, price, Details, Buy now.
5. **How it works** — create account → buy → use the key. Three steps, no fluff.
6. **Platform** — one large card explaining the dashboard (with a mocked licence list) plus four small cards:
   signed licences, hardware binding, instant delivery, receipts. This is where the licence server becomes a
   selling point instead of invisible plumbing.
7. **FAQ** — the five questions that actually block a purchase: speed, seats, payment, expiry, official status.
8. **CTA + footer** — one product to start, WhatsApp fallback, then product/account/company columns.

Copy rules: no "revolutionary", no fake logos, no invented testimonials, no claim of official partnership.
Every price is the real one from the current store (৳300–৳500, 30 days).

---

## 3. Purchase flow (v2)

Account creation and payment are two separate steps, and the whole sale happens inside the dashboard.

```
catalog card ──Buy now──▶ create account (name*, phone*, email*, password)
                              │
                              ▼
                     item is in the cart  ──▶  #checkout inside the dashboard
                                                   │
                                    ┌──────────────┼───────────────┐
                                 bKash           Nagad           WhatsApp
                                    │              │                │
                              paid + key      paid + key      pending order,
                                                              chat opens with
                                                              invoice + amount
                                                   │
                                                   ▼
                                        receipt (licence-server format)
```

- **Buy now never takes money.** It creates the account (or skips it when signed in), puts the single product
  in the cart and lands on `#checkout`.
- **Name, phone and email are mandatory** — validated in the browser and again on the server when live.
  Password is 8+ characters.
- **Everything else is inside the dashboard.** "Buy" in the sidebar opens the catalog; adding a product goes
  straight to checkout with no page reload (verified: one document load, badge updates).
- **Three payment options**: bKash, Nagad, WhatsApp (arrange the payment with 017886609972 — the chat opens
  pre-filled with the invoice number and amount). bKash/Nagad are simulated in demo mode; WhatsApp creates a
  real *pending* order and sends the customer to the chat.
- **Receipt is the licence-server receipt**: brand block, `Tax Invoice`, `INV-2026-000NN`, issued date,
  PAID/UNPAID stamp, billed-to (name · phone · email), description/days/rate/amount, subtotal + VAT + total,
  paid-via, licence key box, terms and signature line. Unpaid receipts show "Issued after payment" and a
  **Complete on WhatsApp** action instead of Print.

### Payment collection (added 2 Dec)

Modelled on the seller's earlier Daraz-clone checkout, which used manual bKash/Nagad with a transaction ID:

- **bKash / Nagad** — the checkout shows *Send exactly ৳X* → *To (Send Money) 017886609972* with a Copy button,
  then requires a **Transaction ID**. Submitting creates a **pending** order (no licence yet) and a receipt
  stamped `PENDING` with the TrxID printed on it.
- **WhatsApp** — no TrxID; opens a chat pre-filled with product, amount and invoice number.
- The pending receipt's primary action is **Send proof on WhatsApp**, pre-filled as
  `Payment proof for INV-2026-00001 — TrxID 9F2K7LQ1XZ — ৳500`, so the seller can verify in the bKash app and
  issue the key from the licence panel.
- A demo shortcut that issues the key without verification is **hidden** and only appears with `?demo=1` on the
  URL. Remove it before launch.

Automated gateways are **not** wired: the old repo's bKash integration was a stub (`status: "structure-ready"`)
and its SSLCommerz code only created a session (no success/fail callback, no order confirmation). Going live
with a gateway needs the customer backend plus merchant credentials — see §4.

### What is demo today

`assets/site.js` writes account, cart, orders and licences into `localStorage` (`as_state_v1`). Keys use the same
`PREFIX-5-5-8` shape as the real server but **activate nothing**. Invoice numbers are sequential per browser.

## 4. Going live — the API contract

The site only needs six endpoints. The licence server already has the key logic; these wrap it with customers.

| Method | Path | Body / returns |
|---|---|---|
| `POST` | `/api/signup` | `{name,email,phone,password}` → `{token, user}` (PBKDF2, same hasher as admin) |
| `POST` | `/api/login` | `{email,password}` → `{token, user}` (JWT or the existing session cookie) |
| `GET` | `/api/me` | `{user, licences[], orders[]}` for the signed-in customer |
| `POST` | `/api/orders` | `{product_id, method}` → `{order, licence}` — **the key is minted server-side** with `keys/issue` logic |
| `POST` | `/api/devices/release` | `{license_key}` → releases the current seat (same code path as `manage.php`) |
| `GET` | `/api/invoices/:order` | invoice JSON (the page can print it as-is) |

Payment: bKash/Nagad checkout returns a `payment_id`; the webhook marks the order paid and calls the same
issuer, so money and key are one transaction. Until that exists, keep the current "confirm on WhatsApp, then
issue manually" path — the dashboard still works as a viewer.

Swap `AS.store` in `site.js` for `fetch()` calls; the dashboard reads the same shapes, so `app.js` does not
change.

---

## 5. Dashboard

| Panel | Contents |
|---|---|
| **Overview** | four stats (active licences, machines, next renewal, spend), up to three licence cards, four recent orders |
| **My licences** | every key with Copy, a burn-down bar to expiry, seats used, Receipt, support link |
| **Orders** | order id, product, date, method, amount, status |
| **Invoices** | invoice list → printable invoice (INV-year-orderid, billed to, paid via, key, total) |
| **Support** | WhatsApp, email, and the "replace a computer" instructions |
| **Settings** | name, email, phone |

Behaviour worth knowing:
- Copy puts the key on the clipboard and confirms with a toast.
- The seats button is a two-state demo: under the limit it registers "this computer", at the limit it releases
  the seat — mirroring the real `max_devices` rule.
- The licence pill turns amber at 5 days left, red at expiry.
- Printing hides the sidebar and chrome (`@media print`).

---

## 6. Responsive & accessibility

- Breakpoints: 1000px (hero stacks, 2-up cards), 900px (dashboard sidebar becomes a horizontal strip), 720px
  (hamburger menu, single column), 420px (full-width hero buttons).
- Verified: 390px has **no horizontal scroll** (`scrollWidth === 390`), every Buy button fully on-screen, the
  key readable without page scroll.
- Focus states, `aria-pressed` on filters, `aria-expanded` on the menu, labelled dialog, `aria-label` on the
  icon close, `prefers-reduced-motion` respected, contrast raised on all meta text.
- Anchor jumps land 86px below the sticky header (`scroll-margin-top`).

---

## 7. Known gaps before launch

1. **No real auth or payments** — see the contract in §4. Everything is `localStorage`.
2. **No product detail pages** — Details is a modal. Fine for five products; add `/p/:slug` when the catalog
   passes ~10.
3. **No cookie/privacy banner** — needed for BD/EU visitors once analytics goes in.
4. **Logo** is the 128px mark from the supplied artwork; a vector (SVG) version would sharpen it on 4K screens.
5. **Bangla version** — the current store has `/bn`; this build is English only. A `data-i18n` pass can add it
   without touching layout.
