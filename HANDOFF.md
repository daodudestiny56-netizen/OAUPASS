# OAU Pass: Handoff

**Status as of Dec 11, 2026:** the app is built and works end to end in **demo mode** (no real credentials). The main screens have been checked at phone size. What remains is real credentials, verification against real Novac, a test on real phones, a security scan, and deployment.

Repo: https://github.com/daodudestiny56-netizen/OAUPASS.git (branch `main`)
Product spec: `../ShuttlePass-PRD-and-Architecture.md` (sections 1-6 and 12-21 still apply; see "Where the build differs from the PRD" below).

## Deadlines (from the PRD)
| When | What |
|---|---|
| Sat Dec 12 | Switch to **live Novac keys**, make real ₦100 payments, field-test with real vendors |
| Sun Dec 13, 23:59 | Feature freeze |
| Tue Dec 15, **18:00** | Submit and lock (not 23:59) |
| Dec 16-17 | Judging: judges test live Novac payments; keep the app up, no risky deploys |

---

## 1. Run it locally (2 minutes)

```bash
cd OAUPASS
npm install
# .env.local already exists on the original machine; otherwise: cp .env.example .env.local
#   and set DEMO_MODE=true plus SESSION_SECRET, STICKER_SECRET, DAILY_SECRET (any 32+ chars)
npm run dev             # http://localhost:3000
```
- Demo mode uses an **embedded Postgres (PGlite)** stored in `.data/pglite` (git-ignored). Delete `.data/` to reset.
- Landing page has one-click demo accounts: Student, Vendor, Checker, Admin. Judge page: `/demo`.
- Top-ups use a **fake Novac checkout** (`/mock-novac/...`) when no Novac keys are set.

Checks (all passing when this note was written):
```bash
npm test                # 49 unit/integration tests (money SQL functions, services)
npm run typecheck && npm run lint
npm run build && npx next start -p 3100     # then, in another terminal:
BASE_URL=http://localhost:3100 npm run e2e  # 107 HTTP checks across all 4 roles + security assertions
```
Use a clean DB for the e2e run: start the server with `PGLITE_DIR=.data/e2e`.

## 2. What is built (all committed and pushed)
- **Money core** (`db/migrations/001_init.sql`): one atomic `pay_payee()` for buses *and* shops, idempotent `credit_payment()`, reversal, settlement lifecycle, append-only ledger, DB rate limiter, `reconcile` view. All money is integer **kobo**.
- **Backend** (`app/api/**`, `lib/services/**`): Google OAuth + demo login, sessions (signed cookie), top-up (initiate/verify/webhook/virtual account), pay, pass/receipt, checker verification, merchant (apply, feed, charges, sales CSV, settlements), admin (stats, payees, payouts, reports, reversal, roles).
- **Frontend**: landing, onboarding, home, top-up, scanner + deep links (`/p/<sticker>`, `/c/<charge>`), bus confirm and shop keypad, slide-to-pay, **Live Pass** and **Live Receipt**, activity, places, Merchant mode (live feed + chime), checker, admin dashboard + tools, printable stickers, `/demo` judge page.
- **Design**: Ife green / gold / cream, adire pattern. Only two fonts: Aspekta (UI) and Bricolage Grotesque (headings, money). Both are in `public/fonts`; the CSS stack falls back to Bricolage for the ₦ sign because Aspekta has none (see `app/globals.css`).

---

## 3. REMAINING WORK (in priority order)

### A. Needs the owner's credentials (blocking for go-live)
| # | Task | Where | Notes |
|---|---|---|---|
| A1 | **Postgres database** (Supabase or any Postgres) | `DATABASE_URL` | Migrations run automatically on first request. Use the pooled connection string on Vercel. Optional `DATABASE_SSL_CA` to verify TLS. |
| A2 | **Google OAuth client** | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Authorised redirect URI: `<APP_URL>/api/auth/google/callback` |
| A3 | **Novac keys** (test first, then live) | `NOVAC_PUBLIC_KEY`, `NOVAC_SECRET_KEY` | Test checkout verified locally: entering ₦100 showed ₦100 in Novac and credited the wallet after setting local `REQUIRE_LIVE_DOMAIN=false`; test virtual-account creation also works. Keep `REQUIRE_LIVE_DOMAIN=true` in production. Live keys still need KYC approval (the big schedule risk). |
| A4 | **Production secrets** | `SESSION_SECRET`, `STICKER_SECRET`, `DAILY_SECRET` | Random 32+ bytes each. The app refuses to start in production without them. **Changing `STICKER_SECRET` invalidates all printed stickers.** |
| A5 | **First admin** | `ADMIN_EMAILS=you@gmail.com` | That email becomes admin on first Google sign-in; then add checkers at `/admin/people`. |
| A6 | **Deploy** (Vercel) | env: `APP_URL=https://<domain>`, `DEMO_MODE=false`, `REQUIRE_LIVE_DOMAIN=true` | Set `APP_URL` before printing stickers (the QR encodes it). Do **not** run PGlite on Vercel (not persistent): production needs `DATABASE_URL`. |
| A7 | **Webhook URL in the Novac dashboard** | `<APP_URL>/api/webhooks/novac` (test and live) | Source IP allowlist is `NOVAC_WEBHOOK_IP` (default `18.233.137.110`). |

### B. Must be verified against the real Novac (unverified guesses in the code)
The Novac client was written from the OpenAPI spec and PRD, never run against real Novac. Check each, fix in `lib/novac.ts` / `lib/money.ts` / `lib/services/topup.ts`:
1. **Amount unit: naira or kobo?** Send `amount: 100` and see whether checkout shows ₦100 or ₦1. Set `NOVAC_AMOUNT_UNIT` in `lib/money.ts` (currently `"naira"`). Highest-risk item.
2. **Which key each endpoint accepts.** Code tries public then secret on 401/403; confirm and simplify.
3. **`/initiate` response shape**: code reads `data.paymentRedirectUrl` (falls back to `checkoutUrl`/`authorizationUrl`).
4. **Redirect query**: which param carries the reference on return to `/topup/return` (the page accepts `reference`, `transactionReference`, `trxref`, `ref`, and falls back to the latest payment).
5. **Webhook payload fields** (`extractEvent` in `topup.ts`): `notify`, `notifyType`, `data.transactionReference`, and especially which field identifies a **virtual-account deposit** (`accountNumber`?). The handler logs every event to `webhook_events` (check `error`/`processed` columns).
6. **Virtual account** (`createVirtualAccount`): response field names and any required body fields (the spec lists `bankCode`, `amount`).
7. **Payouts** (`/transfers`): bank codes in `lib/banks.ts` are NIBSS codes; compare with Novac's `GET /api/v1/banks/NG`. Live payouts may need **IP whitelisting**, which Vercel cannot provide. Fallback already built: admin pays from the bank and uses "Mark paid".
8. Fees: who pays Novac's fee, and is a flat minimum making small top-ups uneconomic? (Chips start at ₦500.)
9. **Test keys:** set `REQUIRE_LIVE_DOMAIN=false` while testing with Novac test keys, or successful test top-ups stay `pending`. Set it back to `true` with live keys.

### C. Not done yet, requested by the owner
- **C1. Security scan of the whole codebase** (explicitly requested; not yet performed as a dedicated pass). Done so far: demo logins are now off whenever Novac keys are set, and a basic pattern search of the git history found no keys. Suggested scope:
  - `npm audit`: 2 advisories (1 moderate, 1 high) in **Next's bundled PostCSS** (source-map path traversal, build-time). The suggested fix is a major upgrade to Next 16; evaluate or accept.
  - Secret scan of git history (`gitleaks`/`trufflehog`); confirm `.env.local` never committed (it is git-ignored).
  - Re-review: `lib/api.ts` (origin check, error leakage), `lib/session.ts`, Google callback, webhook handler (IP spoofing via `x-forwarded-for` when not behind Vercel), every SQL call uses parameters (they do), CSV export, `dangerouslySetInnerHTML` (only server-generated QR SVG), rate limits, `typed payee code` bypass (below).
  - Decide on a stricter CSP with nonces (currently `'unsafe-inline'` for scripts because Next needs it).
- **C2. Visual QA.** Done: the main screens were checked in a headless browser at 360px wide (admin also on a laptop width), and cut-off shop names and the hidden keypad button were fixed. Still to check on real phones (include a cheap Android): camera scanning of a printed sticker, vendor chime (needs a tap to enable sound), wake lock, print layout of stickers, Google sign-in, and checker verdict screens. On screens shorter than about 740px the shop keypad's Continue button still needs a scroll.

### D. Product gaps and known limitations
1. **Typed payee codes skip the sticker signature** (the low-data fallback `M-0001`). The confirm screen still shows the shop name, but sticker revocation does not block typed codes. Decide: keep, or require the signed sticker.
2. **Live updates use 3-5 s polling**, not websockets (merchant feed, admin dashboard). Fine at hackathon scale.
3. **Installable app (done, needs real-device confirmation)**: manifest, icons, service worker and an Install button on the landing page are built and pass Chrome's installability check. The landing page is for signed-out visitors only; signing out returns to it. Still to confirm on real phones at https://oaupass.vercel.app: the Android install prompt, iPhone Add to Home Screen, and that the installed app opens on the dashboard. The service worker deliberately caches no pages or API data, so there is no offline mode beyond a friendly offline screen.
4. **Stored-value risk**: holding student balances is likely regulated in Nigeria. Wallet caps are in place (₦50,000). Confirm the structure with Novac before any real launch (PRD section 19, Q9).
5. **Reversal rule**: refused if the seller already withdrew the money (`PAYEE_INSUFFICIENT`); resolve manually. Decide if you want a "debt" model instead.
6. Admin has no UI to edit the limits in the `settings` table (max payment, wallet cap, etc.); change in SQL for now.
7. No email/SMS notifications; no student-to-student transfers; no menus/itemised receipts (PRD stretch items).
8. Settlement "Pay via Novac" always leaves the payout in `processing`, because Novac accepting a transfer does not prove the money arrived. An admin must check Novac and then Mark paid, or Reject only if the transfer failed. Payout webhooks are not handled yet.
9. Single-page demo data is seeded only when `DEMO_MODE=true`. For real judging, an admin should create the demo bus and shop and tick "Show on the judge-mode demo page".

### E. Housekeeping
- Rename the folder `campuspay/` to `oaupass/` (Windows blocked it while the folder was open; nothing depends on the name; the npm package is already `oaupass`).
- Add CI (GitHub Actions: lint, typecheck, `npm test`).
- Update the PRD and regenerate the PDF: product renamed to **OAU Pass**; backend is **plain Postgres via `pg` (Supabase works as a host) + PGlite for demo**, not the Supabase client/Realtime/Auth; `board_bus` is now `pay_payee`; Realtime is polling; Google sign-in is custom OAuth.
- Submission deliverables from the PRD (Appendix B): real live payments (3+ top-ups, 3+ real vendor payments), `docs/test-report.md`, demo video (3 min max), judge instructions, submission form, secret-scan clean.

---

## 4. Where the build differs from the PRD
| PRD | Built |
|---|---|
| Supabase Auth/Realtime/RLS | Plain Postgres (`DATABASE_URL`), own sessions + Google OAuth, polling. Same SQL schema/functions; authorisation is enforced in the API layer (every query is scoped by the signed-in user). |
| `routes` table | Dropped: `payees.route_name` instead |
| `board_bus()` | Replaced by the unified `pay_payee()` |
| Tailwind + Geist (template) | Aspekta + Bricolage Grotesque only |
| Name "ShuttlePass"/"CampusPay" | **OAU Pass** |

## 5. Map of the code
```
db/migrations/001_init.sql     schema + all money functions (read this first)
lib/db.ts                      Postgres/PGlite adapter + migration runner
lib/api.ts                     route wrapper: auth, zod, origin check, rate limit, error mapping
lib/novac.ts                   Novac client + mock gateway   <- verify against real Novac
lib/services/*.ts              business logic (pay, topup, merchant, admin, check, users)
lib/signing.ts                 sticker HMAC, daily colour/word, rotating pass code
lib/seed.ts                    demo data (DEMO_MODE only)
app/api/**                     REST endpoints
app/(app)/**                   student shell: home, topup, pay, p/, c/, places, activity, merchant, checker
app/pass, app/receipt          full-screen Live Pass / Live Receipt
app/admin/**                   admin console
app/demo                       judge mode
tests/ , scripts/e2e.mjs       vitest suites and the HTTP end-to-end script
```
