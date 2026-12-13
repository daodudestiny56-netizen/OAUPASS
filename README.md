<div align="center">

# OAU Pass

**One wallet. One scan. Everything you pay for on campus.**

Shuttle rides, buka food, print shops and more around OAU Ile-Ife, paid from your phone through [Novac](https://developer.novacpayment.com).

Built for **Builders Jam 2026** · GDG on Campus OAU · Team **EngineX**

**Live app (real payments): [oaupass.vercel.app](https://oaupass.vercel.app)** · **Sandbox (no real money): [oaupass-sandbox.vercel.app](https://oaupass-sandbox.vercel.app)**

**Demo video (90s): [watch on Google Drive](https://drive.google.com/drive/folders/1l0Mde-zd8tE38VtNK-FieKbcze_ZYXuP)** · **Tester score: 4.8 / 5 overall, 100% would use it** ([details](#what-real-testers-say))

[Live vs sandbox](#live-and-sandbox) · [Demo video](https://drive.google.com/drive/folders/1l0Mde-zd8tE38VtNK-FieKbcze_ZYXuP) · [Tester feedback](#what-real-testers-say) · [Install it](#install-it-as-an-app) · [Try it locally](#getting-started) · [Review it](#for-reviewers-and-testers) · [How the money works](#how-the-money-works) · [Team](#team) · [Handoff notes](./HANDOFF.md)

</div>

<p align="center">
  <img src="docs/screenshots/01-landing.png" alt="OAU Pass landing page" width="230">
  <img src="docs/screenshots/04-home.png" alt="Wallet home screen" width="230">
  <img src="docs/screenshots/11-live-pass.png" alt="Live Pass on a bus" width="230">
</p>

---

## Contents
1. [The problem](#the-problem)
2. [What OAU Pass does](#what-oau-pass-does)
3. [Live and sandbox](#live-and-sandbox)
   - [Install it as an app](#install-it-as-an-app)
4. [Screens](#screens)
5. [Features](#features)
6. [How the money works](#how-the-money-works)
7. [Architecture](#architecture)
8. [Security](#security)
9. [Getting started](#getting-started)
10. [Configuration](#configuration)
11. [Testing](#testing)
12. [For reviewers and testers](#for-reviewers-and-testers) · [What real testers say](#what-real-testers-say)
13. [API overview](#api-overview)
14. [Project structure](#project-structure)
15. [Deployment](#deployment)
16. [Status and roadmap](#status-and-roadmap)
17. [Team](#team)
18. [Credits and licences](#credits-and-licences)

---

## The problem

In 2026 OAU moved students onto 50 donated CNG shuttle buses that use **paper tickets**. Fares are now about **₦400**, up from about ₦300, and the transport crisis was serious enough for the Students' Union to run a **72-hour lecture boycott**. The system has three problems that hit students every day:

1. **The queue.** Students no longer hunt for ticket sellers; they join a line to buy a ticket. Picture 5,000 students arriving on campus in the morning, each needing a ticket before boarding. Everyone waits, lectures start late, and the line is the first thing the day costs you.
2. **Too many transfers, too much time.** A student pays for transport, food, printing and small stalls, and each one is a separate bank transfer: open the bank app, sign in, type the account number, check the name, confirm, wait for the receipt. Doing that all day is a tax on time.
3. **Fake tickets and cash friction.** The Transport Management Commission (TMC) warned about **counterfeit tickets**, and cash withdrawals on campus carry POS charges of 5 to 10%.

OAU Pass answers each one. The ticket is bought in the app before you reach the bus, so there is no queue. One wallet and one scan replace the bank-app routine for every payment. The pass is live and checked by the server, so a fake ticket doesn't work.

| Evidence | Source |
|---|---|
| Fares rose from about ₦300 to about ₦400 | Team figure (corrects the earlier ₦500 to ₦800 draft); source link to be added |
| 72-hour lecture boycott over the transport crisis | Premium Times, Apr 2026 |
| TMC warns of counterfeit shuttle tickets | 21 Jun 2026 |
| POS charges of 5 to 10% on small cash withdrawals | Great Ife SU, Nov 2024 |

*The queue and repeated-transfer pain points come from our own experience as students and from tester feedback. The 5,000 figure is an illustration of scale, not a measured count, and we are still validating the everyday-spending pain points with student and vendor interviews.*

## What OAU Pass does

**The student scans the seller, not the other way round.** Every bus and shop has a printed QR sticker. The student's phone does the scanning and paying, then shows a live proof that is hard to fake.

1. **Top up** once with Novac: card, bank transfer, USSD, OPay, PalmPay, or a transfer to your own personal OAU Pass account number.
2. **Scan** the sticker on the bus, at the buka, at the print shop.
3. **Show your proof.** On a bus, a **Live Pass** the driver reads in a second. At a shop, the vendor's phone chimes and a **Live Receipt** appears on the student's.

| Role | Needs | What they do |
|---|---|---|
| **Student** | Any smartphone browser | Top up, scan to pay, see history |
| **Driver** | Nothing | Looks at the pass: bus name and today's colour |
| **Vendor** | One smartphone (recommended) | Gets a sticker, hears every payment, creates charge QRs, withdraws to their bank |
| **Checker** (TMC inspector) | Smartphone | Scans a pass to confirm it is genuine and unused |
| **Admin** | Laptop | Live dashboard, approves shops, pays out sellers, handles reports |

## Live and sandbox

There are two deployments of the same app. Pick the one that matches what you want to do.

| | **Live app** | **Sandbox** |
|---|---|---|
| Link | **[oaupass.vercel.app](https://oaupass.vercel.app)** | **[oaupass-sandbox.vercel.app](https://oaupass-sandbox.vercel.app)** |
| Payments | **Real Novac payments**: real card payments and **real bank transfers** | **Test payments only. No real money moves.** |
| Use it for | Actual top-ups and spending, and the live demonstration of real Novac payments | Trying every feature, judging, and tester reviews without risk |
| Sign-in | Google | Google |
| Installable | Yes | Yes |

Both run the same code. Everything described in this README works on both; only the payment mode differs. If you just want to explore, **use the sandbox**.

## Install it as an app

OAU Pass is a **Progressive Web App**: there is nothing to download from an app store. The journey is deliberately simple:

1. A new visitor opens **[oaupass.vercel.app](https://oaupass.vercel.app)** and lands on the **landing page**. That page is also where the app is installed.
2. They tap **Install OAU Pass** (Android and desktop Chrome), or on iPhone follow the on-screen steps: Safari, **Share**, **Add to Home Screen**.
3. They open the installed app and sign in. From then on it opens **straight into their own dashboard**.
4. **Signed-in people never see the landing page.** Only **signing out** brings you back to it.

<p align="center">
  <img src="docs/screenshots/01-landing.png" alt="Landing page with the Install button" width="230">
  <img src="docs/screenshots/02-install-ios.png" alt="Add to Home Screen steps on iPhone" width="230">
</p>

What makes it installable and safe:
- A complete web app manifest (standalone display, 192, 512 and maskable icons, an Apple touch icon) plus app shortcuts for **Scan to pay** and **Top up**. Chrome's own installability check reports zero errors.
- A small service worker that gives a friendly **offline page** and caches only fonts and content-hashed static files. It **never** caches pages, API calls, receipts or passes, so nothing personal is stored on shared phones.
- Inside the installed app the install prompts disappear, and **Sign out** does a full reload to the landing page and truly ends the session (including the secure `__Host-` cookie on HTTPS).

## Screens

<p align="center">
  <img src="docs/screenshots/08-shop-amount.png" alt="Pay a shop: amount keypad" width="190">
  <img src="docs/screenshots/09-shop-confirm.png" alt="Confirm and slide to pay" width="190">
  <img src="docs/screenshots/12-live-receipt.png" alt="Live Receipt" width="190">
  <img src="docs/screenshots/14-merchant.png" alt="Vendor live feed" width="190">
</p>

<p align="center">
  <img src="docs/screenshots/18-admin.png" alt="Admin dashboard" width="760">
</p>

## Features

### For students
- Google sign-in and a 30-second onboarding; a **personal Novac account number** is created for you.
- **Top up** by Novac checkout (card, transfer, USSD, OPay, PalmPay) or by transferring to your own account number.
- **One scanner** for buses and shops, plus deep links so the phone's normal camera works too. If the camera fails, type the code on the sticker.
- **Bus boarding:** the server charges the real fare (the client can't lower it), then shows the **Live Pass**.
- **Shop payments:** amount keypad with quick chips, optional note, a confirm screen that always shows the shop name and a **Verified** badge, then **slide to pay**.
- **Seller charge QRs:** the vendor types the amount; you scan; the amount is locked.
- Activity history, a **Places** directory by category, a low-balance nudge, and **Report a problem** on any receipt.

### Installable and always signed-out-aware
- **Install from the landing page** on Android, desktop Chrome and iPhone (see [Install it as an app](#install-it-as-an-app)).
- Installed app opens at the dashboard with shortcuts for **Scan to pay** and **Top up**; offline shows a clear "you're offline, nothing was charged" page.
- Landing page for signed-out visitors only; signed-in users go straight to their dashboard; **Sign out** (student menu and admin header) returns to the landing page.

### Anti-fraud proof screens
- **Live Pass:** full-screen background in **today's colour**, today's code word, a clock that follows *server* time (phones are often wrong), pulse animation, a **15-minute countdown**, and a small **inspector QR that rotates every 30 seconds**. A screenshot is visibly stale.
- **Live Receipt:** the same treatment for shop payments.
- Daily colour and word come from an HMAC of the date, so yesterday's screenshot has the wrong colour.

### For vendors
- Apply in two minutes; an admin verifies and approves each shop.
- **Merchant mode:** live feed of payments with a **chime and vibration**, today's total, balance available to withdraw.
- **Charge** button: one-time QR, valid for 5 minutes, auto-detects when the student has paid.
- Sales by day, **CSV export**, withdrawals to your bank, and a **printable sticker**.

### For TMC and admins
- **Checker mode:** scan a pass; get *valid*, *already checked*, *expired*, *refunded* or *screenshot (stale code)*.
- **Live dashboard:** trips, sales, top-ups, payments per hour, busiest places, today's code for briefing drivers, and a **"Books balance"** check.
- Manage buses and shops, set fares and fees, rotate stickers, **print sticker sheets**, process **payouts** (through Novac or manually), review **problem reports**, **reverse** a payment, assign roles, and read **tester reviews**.

### For judges and testers
- **Judge mode** (`/demo`): on-screen demo bus and demo shop stickers, a six-step test path, Novac test card details.
- **Reviewers page** (`/review`): see [below](#for-reviewers-and-testers).

## How the money works

> All amounts are **integer kobo** end to end (₦1 = 100 kobo). Floats are never used for money. Conversion to naira happens only at the screen edge (`lib/money.ts`, `lib/client.ts`) and in one place for Novac.

```
 Real money in                 Inside OAU Pass (instant, free)             Real money out
 ─────────────                 ───────────────────────────────             ──────────────
 Student ──Novac top-up──▶  Student wallet ──pay_payee()──▶ Shop / bus wallet ──settlement──▶ Seller's bank
                              (verified server-side,         (atomic transfer,                 (Novac transfer or
                               credited exactly once)         double-entry ledger)              admin-recorded)
```

- **One payment path.** A bus is just a payee with a fixed fare; a shop is a payee where the student chooses the amount. Both go through a single SQL function, `pay_payee()`.
- **Atomic.** One transaction validates the payee and amount, locks the wallets in a fixed order (no deadlocks), debits, credits, records the ledger entries and, for buses, issues the pass.
- **Idempotent.** A client key makes double taps and retries safe; Novac webhooks and redirects can arrive in any order and still credit **exactly once**.
- **Append-only, double-entry ledger.** Database triggers forbid editing or deleting ledger rows. Every transaction's entries sum to zero.
- **Provably balanced.** The `reconcile` view (shown live on the admin dashboard) checks: wallets = top-ups − payouts, ledger = wallets, no unbalanced transaction, no wallet mismatch.
- **Limits.** Per-payment cap, daily spend cap, wallet cap, minimum amounts, and a settlement waiting period for new shops. Editable in the `settings` table.
- **Server decides amounts.** Bus fares come from the database. Seller charges lock their amount. The client is never trusted.

### Novac integration

| Flow | Endpoint | What we do |
|---|---|---|
| Top-up checkout | `POST /api/v1/initiate` | Create a pending payment, redirect to Novac's hosted page |
| Confirm payment | `GET /api/v1/checkout/{ref}/verify` | **Always verify server-side**; check status, amount, currency and live/test domain before crediting |
| Webhook | our `POST /api/webhooks/novac` | IP allowlist, store the raw event, re-verify with Novac, credit idempotently, **always answer 200** |
| Personal account number | `POST /api/v1/virtual-account` | One reserved account per student; transfers credit the wallet automatically |
| Seller payouts | `POST /api/v1/transfers` | Send a settlement to the seller's bank. It stays *processing* until an admin confirms the money arrived; manual fallback if payouts need IP whitelisting |

With no Novac keys set, a built-in **mock gateway** stands in so the whole product works end to end (clearly labelled "DEMO CHECKOUT").

## Architecture

```mermaid
flowchart LR
  student["Student app"]
  merchant["Merchant mode"]
  checker["Checker"]
  admin["Admin"]
  api["Route handlers: zod, rate limits, origin check"]
  svc["Services: pay, topup, merchant, admin"]
  novaclib["Novac client"]
  db[("PostgreSQL: pay_payee, credit_payment, reconcile")]
  novac[("Novac API")]
  student --> api
  merchant --> api
  checker --> api
  admin --> api
  api --> svc
  svc --> novaclib
  svc --> db
  novaclib --> novac
  novac --> api
```

| Layer | Choice |
|---|---|
| Framework | Next.js 15 (App Router), React 19, TypeScript |
| Styling | Tailwind CSS v4 with an OAU design system (Ife green, gold, cream, adire pattern) |
| Type | **Aspekta** (UI) and **Bricolage Grotesque** (headings, money). Only these two. |
| Database | PostgreSQL via `pg` (Supabase works as a host); **PGlite** (embedded Postgres) in demo mode, running the *same* SQL |
| Auth | Google OAuth (code flow with `state`), signed HS256 session cookie (`jose`); passwordless demo accounts in demo mode |
| QR | `qr-scanner` (camera), `qrcode` (stickers, pass, charge) |
| Payments | Novac Payment API |
| Live updates | Short polling (3 to 5 s), paused when the tab is hidden |

## Security

A full three-part security review has been done; findings, fixes and accepted limitations are in **[SECURITY.md](./SECURITY.md)**. Report vulnerabilities privately (see that file).

| Threat | Defence |
|---|---|
| Fake top-up (tampered redirect) | Credit only after a **server-side Novac verify** of status, amount, currency and live domain |
| Forged webhook | Source IP allowlist **and** re-verification of every event before crediting |
| Double credit or double charge | Row locks, unique ledger keys, client idempotency keys |
| Negative balance, races, deadlocks | `SELECT … FOR UPDATE` in a fixed order, `CHECK (balance >= 0)`, parallel and opposite-direction payment tests |
| Fake sticker | HMAC-signed, versioned QR; admin can revoke a sticker instantly |
| Sticker-swap scam | Confirm screen always shows the shop name and verified badge; the real vendor's phone does not chime |
| Screenshot or shared pass | Daily colour, server-synced clock, animation, 15-minute expiry, **30-second rotating inspector code** |
| Fare tampering | Bus fares are read from the database; the client amount is ignored |
| Fraudulent merchants | Admin approval, waiting period before the first payout, payout audit trail |
| CSRF | `SameSite=Lax` cookies plus same-origin checks on every mutating request |
| XSS and clickjacking | React escaping, strict CSP (`frame-ancestors 'none'`, `object-src 'none'`), no user HTML ever rendered |
| Open redirects | Only same-site relative `next` paths are honoured |
| Spam | Database-backed rate limits on money, auth, reports and reviews; honeypot on the public review form |
| Payout abuse | Sales are withdrawable only after a hold (so reversals still work), withdrawals pause after a bank-detail change, and rejecting a payout that may have been sent needs explicit confirmation |
| Spoofed IP / forged webhook | Client IP taken from the platform header, never a client-supplied one; the webhook checks the source IP before storing anything and takes a deposit's destination account from Novac's own verified record |
| Secrets | Server-only env vars; the app **refuses to start in production without real secrets**; `.env*` is git-ignored |
| Privacy | Vendors see a payer's first name and initial only; reviewer contact details never leave the admin area |
| CSV injection | Exports neutralise cells starting with `= + - @` |
| Stale session after sign-out | The `__Host-` session cookie is expired with the same `Secure` and `Path=/` attributes it was set with, and sign-out reloads the page, so no cached signed-in page survives |
| Personal data on shared phones | The service worker never caches pages, API responses, receipts or passes |

## Getting started

**Prerequisites:** Node.js 20+ (developed on 24) and npm. No database or API keys are needed for demo mode.

```bash
git clone https://github.com/daodudestiny56-netizen/OAUPASS.git
cd OAUPASS
npm install
cp .env.example .env.local
```

Edit `.env.local`: set `DEMO_MODE=true` and give `SESSION_SECRET`, `STICKER_SECRET` and `DAILY_SECRET` any random strings of 32+ characters (for example `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`).

```bash
npm run dev          # http://localhost:3000
```

Open the app and use the one-click **demo accounts**:

| Account | Lands on | Try |
|---|---|---|
| **Student** (Ayo, ₦3,700) | `/home` | Top up, scan, board, pay |
| **Vendor** (Mama Tolu's Kitchen) | `/merchant` | Live feed with chime, Charge, withdraw |
| **TMC checker** | `/checker` | Scan a pass QR |
| **Admin** | `/admin` | Dashboard, approvals, payouts, reviews |

Judge page: **`/demo`**. Reset all demo data by deleting the `.data/` folder.

> **Hear the chime:** sign in as the vendor in a second window, press *Turn sound on*, then pay as the student.

## Configuration

Copy `.env.example`. Secrets have dev fallbacks only outside production.

| Variable | Required | Purpose |
|---|---|---|
| `DEMO_MODE` | demo | `true` enables demo logins, seeded data and the mock Novac gateway |
| `APP_URL` | prod | Public URL (QR codes and redirects use it). Print stickers *after* setting it |
| `DATABASE_URL` | prod | Pooled Postgres connection string for app queries. Migrations auto-run |
| `DATABASE_URL_UNPOOLED` | optional | Direct Postgres URL for migrations when provided (Neon supplies this) |
| `DATABASE_SSL_CA` | optional | CA certificate to verify the database TLS connection |
| `SESSION_SECRET` | prod | Signs session cookies (32+ chars) |
| `STICKER_SECRET` | prod | Signs sticker QR codes. **Changing it invalidates printed stickers** |
| `DAILY_SECRET` | prod | Derives the daily colour and word |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | prod | Google sign-in. Redirect URI: `<APP_URL>/api/auth/google/callback` |
| `ADMIN_EMAILS` | prod | Comma-separated emails that become admin on first sign-in |
| `NOVAC_PUBLIC_KEY`, `NOVAC_SECRET_KEY` | prod | Novac keys (test or live; the key decides) |
| `NOVAC_WEBHOOK_IP` | optional | Allowed webhook source IP (default `18.233.137.110`) |
| `REQUIRE_LIVE_DOMAIN` | prod | `true` rejects Novac test-mode payments (use `false` only on a sandbox with test keys) |
| `DATABASE_SSL_VERIFY` | recommended | `true` verifies the database's TLS certificate. Test on your provider before enabling in production |
| `ALLOW_DEMO_IN_PROD` | never on a live app | Lets demo mode run in production beside a real database. Leave unset |

## Testing

```bash
npm run typecheck && npm run lint
npm test                                   # 87 tests
npm run build && PGLITE_DIR=.data/e2e npx next start -p 3100
BASE_URL=http://localhost:3100 npm run e2e # 120 HTTP checks (run against a clean database)
```

| Suite | What it proves |
|---|---|
| `tests/db.test.ts` (29) | Idempotent credit; atomic payments; 20 parallel payments with funds for one; opposite-direction payments never deadlock; fee splits; charges are single use; reversals; settlement hold/pay/reject; append-only ledger; books always balance |
| `tests/flow.test.ts` (17) | Mock-Novac top-up, webhook replays, late "failed" events, bank-transfer deposits, sticker signing and revocation, boarding, checker verdicts (valid, repeat, screenshot, forged, expired), charges, settlements, activity |
| `tests/money.test.ts`, `tests/signing.test.ts` (9) | Kobo maths and fee rounding; sticker, daily-code and rotating-code HMACs |
| `tests/security.test.ts` (26) | Open-redirect payloads, spoof-resistant client IP, demo mode and secrets can't front a real database, webhook hardening (unexpected IP never touches the database, strict references) |
| `tests/env.test.ts`, `tests/novac.test.ts` (4) | Production secret rules (32+ characters, demo mode off once Novac keys exist); Novac client behaviour |
| `tests/session.test.ts` (2) | Sign-out expires the `__Host-` cookie with `Secure` and `Path=/` |
| `scripts/e2e.mjs` (120) | Over real HTTP as student, vendor, checker and admin: access control, CSRF, open redirects, security headers, the **installable-app files** (manifest, icons, service worker, signed-in redirect), the full money journey, reversal, payouts, CSV, every page, and the reviews flow |

## Demo video

A 90-second product film made from live recordings of the real app, with a Nigerian-English voice-over: **[watch it on Google Drive](https://drive.google.com/drive/folders/1l0Mde-zd8tE38VtNK-FieKbcze_ZYXuP)**.

## For reviewers and testers

We are putting OAU Pass in front of about **10 testers**. If that is you, thank you.

1. Open the **[sandbox](https://oaupass-sandbox.vercel.app)** (no real money moves) and sign in with Google. The test page at **`/demo`** lists the demo bus and shop stickers.
2. Follow the steps: top up, board the demo bus, pay the demo shop, check the pass, see the books.
3. Open **[`/review`](https://oaupass-sandbox.vercel.app/review)** and tell us how it felt: four star ratings (overall, ease, speed, trust), whether you would use it, what you liked, what to fix. **No account needed.** Contact details are optional and never shown publicly.

<p align="center">
  <img src="docs/screenshots/03-review.png" alt="Reviewers page" width="260">
</p>

For the team, **Admin → Reviews** shows average scores, the would-you-use-it split, who tested, and every comment. Reviews can be **published** to the landing page (only when the tester agreed to be quoted) and exported as CSV.

## What real testers say

The reviewers page has been used by real students. These are the results from the admin dashboard at the time of writing (**6 reviews**, collected through the public review form; the number is growing as more people try it):

| Question | Average |
|---|---|
| Overall | **4.8 / 5** |
| Ease of use | **4.8 / 5** |
| Speed | **4.7 / 5** |
| Trust (would you trust it with your money?) | **4.3 / 5** |

- **Would they use it on campus?** **Yes: 6 of 6 (100%).** Maybe: 0. No: 0.
- **Who tested:** all students (5 on Android, 1 on iPhone). One of the six reviews is from a member of our own team, so the independent sample is five.

**In their words** (first names only, and only from testers who agreed to be quoted):

> "There's finally something like this." *Christiana, student*

> "The ease of navigation." *Pelumi, student*

> "Quick and easy." *Kenn, student*

> "The speed and all." *Lakewise, student*

**What they asked for** (we take this seriously):
- **Make payments faster.** The lowest speed score (3/5) came with "the payment infrastructure should be faster".
- **Show OAU itself.** One tester wants the site to include OAU-related pictures and short videos, so it feels like it belongs to the campus. This is next on our list.
- **Raise trust.** Trust is our lowest average (4.3), which is why the next steps focus on verifying payments end to end and on real-phone testing.

Contact details given with reviews are private to the admin dashboard and are never published here.

## API overview

All endpoints return JSON and use cookie auth. Mutations enforce same-origin and are validated with zod.

| Area | Endpoints |
|---|---|
| Auth | `GET /api/auth/google`, `GET /api/auth/google/callback`, `POST /api/auth/demo`, `POST /api/auth/logout` |
| Account | `GET /api/me`, `POST /api/onboarding`, `GET /api/activity` |
| Top-up | `POST /api/topup/initiate`, `GET /api/topup/verify`, `POST /api/webhooks/novac` |
| Paying | `GET /api/payee`, `POST /api/pay`, `GET /api/pass/:id`, `GET /api/receipt/:id`, `POST /api/report` |
| Inspector | `POST /api/check` |
| Seller | `GET /api/merchant/overview`, `POST /api/merchant/apply`, `POST /api/merchant/charges`, `GET/DELETE /api/charge/:id`, `GET /api/merchant/sales`, `GET/POST /api/merchant/settlements`, `POST /api/merchant/bank` |
| Admin | `/api/admin/stats`, `payees`, `payments`, `settlements`, `reports`, `reviews`, `roles` |
| Reviews | `POST /api/feedback` (public) |
| Demo only | `POST /api/mock-novac/:ref`, `POST /api/topup/simulate-transfer` |

## Project structure

```
db/migrations/        SQL schema and every money function (start with 001_init.sql)
lib/
  db.ts               Postgres / PGlite adapter + migration runner
  api.ts              Route wrapper: auth, validation, origin check, rate limit, error mapping
  novac.ts            Novac client + mock gateway
  signing.ts          Sticker HMAC, daily colour/word, rotating pass code
  money.ts            Kobo helpers
  services/           pay, topup, merchant, admin, check, feedback, users
app/
  (app)/              Student shell: home, topup, pay, p/, c/, places, activity, merchant/*, checker
  pass/, receipt/     Full-screen Live Pass and Live Receipt
  admin/              Admin console
  review/, demo/      Reviewers page and judge mode
  api/                REST endpoints
components/           UI kit, scanner, pay flow, proof screens, stickers, install button, sign-out
app/manifest.ts       Web app manifest (installable app); app/pwa-icon, app/icon, app/apple-icon render the icons
public/sw.js          Service worker (static assets and offline page only); public/offline.html
public/fonts/         Aspekta and Bricolage Grotesque (SIL OFL)
tests/, scripts/      vitest suites and the HTTP end-to-end script
```

## Deployment

1. Create a Postgres database and set its pooled connection string as `DATABASE_URL`. Neon also provides `DATABASE_URL_UNPOOLED`, which the app uses for migrations.
2. Deploy to Vercel. Set every **prod** variable from [Configuration](#configuration), with `APP_URL=https://oaupass.vercel.app`, `DEMO_MODE=false` and `REQUIRE_LIVE_DOMAIN=true` for live payments. Installing the app needs HTTPS, which Vercel provides.
3. Add `<APP_URL>/api/webhooks/novac` as the webhook URL in the Novac dashboard (test and live).
4. Sign in with an address listed in `ADMIN_EMAILS`, then use **Admin → People** to add checkers and **Admin → Buses & shops** to create buses and approve shops.
5. Print stickers from **Admin → Stickers** (choose *Save as PDF* in the print dialog).

Do not use PGlite on serverless hosting: it is not persistent. Production needs `DATABASE_URL`.

## Status and roadmap

**Working today:** the full product described above, deployed as a **live app with real Novac payments** and a **sandbox** for risk-free trying. It is covered by 87 unit and integration tests and 120 end-to-end checks, has had a three-part security review (see **[SECURITY.md](./SECURITY.md)**), plus real-browser checks of sign-out and installation, and has positive results from real student testers (4.8 / 5 overall).

## Roadmap: from prototype to a real campus product

The goal is for OAU Pass to be how an OAU student pays for the shuttle and everyday campus spending, starting with the queue problem because it is the most painful and the easiest to measure. Each phase has a gate: we move on only when the previous one has been shown to work. The dates are targets, not promises.

| Phase | Goal | What we do | Gate to move on |
|---|---|---|---|
| **0. Prove it** (now) | Show it works with real money | Live app with real Novac payments, sandbox, tester reviews (4.8 / 5), full security review | Done. Ten testers; no money incidents |
| **1. Harden** (next 4 to 6 weeks) | Make it safe to trust with students' money | Verify Novac live behaviour (amounts, webhook fields, payout rules); real-phone QA across low-end Android and iPhone; third-party penetration test; set `DATABASE_SSL_VERIFY` and `REQUIRE_LIVE_DOMAIN`; monitoring and alerts; faster payment confirmation | Pen-test criticals closed; a week of reconciliation with zero unexplained kobo |
| **2. Pilot on one route** (about 1 month) | Prove the queue goes away | Agree a pilot with TMC and the drivers on **one or two buses**; print stickers; staff a help desk at the main stops; run beside paper tickets, not instead of them; measure boarding time per student, share of riders using the app, failed payments and support requests | Most pilot riders pay in the app; boarding is measurably faster than the ticket line; no unresolved disputes |
| **3. Whole shuttle fleet** (semester) | Every bus, every stop | Roll out to all 50 buses; split settlement straight to TMC; dispute and refund desk; offline boarding for dead zones; driver and inspector onboarding; clear rules for fares and who changes them | Paper ticket sales fall substantially; TMC adopts it as the standard |
| **4. Campus vendors** (parallel from phase 2) | Everyday spending, not just buses | Onboard cafeterias, stalls, print shops and laundry in hostel-by-hostel batches; vendor training and a sticker kit; staff accounts, menus and itemised receipts; weekly payout reports | Active vendors keep selling on it week after week; payouts reconcile |
| **5. Licensed and sustainable** (before large scale) | Be legal and pay for itself | Confirm the stored-value and regulatory structure with Novac and a licensed partner (holding balances may be regulated); agree a transparent fee model (a small vendor fee instead of student fees, or a TMC service fee); terms, privacy policy and a data-protection review; support and incident process | Written regulatory sign-off; unit economics that cover Novac fees and support |
| **6. Beyond OAU** | Repeat the model | Student-to-student transfers, hostel and school-fee-style payments, a multi-campus admin, and the same kit for other Nigerian universities with shuttle or cash problems | A second campus running on the same codebase |

### What has to be true for it to work

- **TMC and the university say yes.** The product is only a replacement for tickets if the people who run the buses accept it. Pilot data (boarding time, fewer fake tickets) is our case to them.
- **It must work for everyone.** Students without a smartphone or data can still pay with cash and paper tickets during the transition, and the low-data typed-code fallback stays.
- **Money is never lost.** Every naira is in the double-entry ledger and the books-balance check; payouts have holds and reversals, and nothing moves without an audit record.
- **Vendors trust it.** They are paid on time, the chime is instant, and withdrawals are simple. A vendor who is not paid stops using it.

### Risks we are watching

| Risk | Our response |
|---|---|
| Regulation of wallets and held balances | Phase 5 confirmation before scale; keep wallet and daily caps low until then |
| Novac downtime or delayed webhooks | Verify-on-return fallback already built; add monitoring and a status banner |
| Poor network on campus | Small app, offline page, low-data typed-code payment, offline boarding in phase 3 |
| Students and drivers resist change | Run beside paper tickets; help desks; driver needs no device |
| Support load at launch | Report-a-problem on every receipt, an admin reversal tool, and a staffed pilot first |
| Fraud and abuse | Signed stickers, live pass, payout holds; see **[SECURITY.md](./SECURITY.md)** |

The detailed engineering checklist, with owners, is in **[HANDOFF.md](./HANDOFF.md)**.

## Team

**EngineX**

| Name |
|---|
| Daodu Destiny Oluwatobiloba |
| Abiodun Oluwatimilehin |
| Oyewole Caleb |

## Credits and licences

OAU Pass is a **student-built prototype and pilot proposal**. It is **not affiliated with OAU or TMC**; fares, fees and limits are example values set by the admin.

Fonts: [Aspekta](https://github.com/ivodolenc/aspekta) and [Bricolage Grotesque](https://github.com/ateliertriay/bricolage), both under the SIL Open Font License (licence files in `public/fonts`).
