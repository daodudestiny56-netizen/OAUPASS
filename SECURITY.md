# Security

OAU Pass moves real money, so security was reviewed in depth before launch. This page records what was checked, what was found, what was fixed, and what we have knowingly accepted.

## Reporting a vulnerability

Please report privately and do not open a public issue with exploit details. Use GitHub's **Security → Report a vulnerability** on this repository, or contact the team (EngineX) directly. We will acknowledge quickly and fix confirmed issues before disclosing them.

## How it was reviewed (December 2026)

| Method | What it covered |
|---|---|
| Automated | `npm audit` on production dependencies; a secret scan of the working tree **and the full git history**; a check that no env/secret files are tracked |
| Independent code review ×3 | (1) authentication, sessions, authorisation of every API route, CSRF, rate limiting, headers; (2) the money path and database: SQL functions, webhook, Novac client, settlements, reversals, crypto; (3) frontend, privacy, PWA/service worker, configuration and dependencies |
| Verification | Every reported finding was checked against the code before being accepted, then fixed with a regression test |
| Regression tests | 87 unit/integration tests and 120 end-to-end checks (run over real HTTP as student, vendor, checker and admin) |

**What this was not:** a penetration test. No attacks were run against the live or sandbox deployments, and the Novac gateway's behaviour is taken from its documentation and our own test-mode use. A third-party penetration test is recommended before large-scale use.

## Findings and status

| # | Severity | Finding | Status |
|---|---|---|---|
| 1 | Medium | **Open redirect after Google sign-in** via `next=/<TAB>/evil.com` (URL parsers strip tabs, so it resolved to another host) | **Fixed**: control characters, whitespace and backslashes rejected; target must provably stay on our origin. Tested with 13 payloads |
| 2 | Medium | **Demo logins and the mock payment gateway could be live in a real deployment** (passwordless admin, free money) if `DEMO_MODE=true` and a Novac key was missing or mistyped | **Fixed**: demo mode is off in production whenever a real `DATABASE_URL` is set (explicit `ALLOW_DEMO_IN_PROD=true` needed), and the public dev-fallback secrets throw if a real database is configured. The mock top-up also enforces the allowed amount range |
| 3 | Medium | **Spoofable client IP** (`x-real-ip` / first `x-forwarded-for`), defeating the webhook IP allowlist and rate limits off-platform | **Fixed**: prefer `x-vercel-forwarded-for`, then the last proxy-added hop |
| 4 | Medium | **Webhook**: unauthenticated callers could grow the database and trigger Novac calls; a bank-transfer deposit's destination account came from the unauthenticated payload | **Fixed**: IP checked before anything is stored, 64 KB body cap, per-IP rate limit, strict reference pattern, and the destination account must match Novac's own verified record |
| 5 | Medium | **A vendor could withdraw before a reversal landed** (the whole balance moved into a settlement, making the reversal fail) | **Fixed**: sales become withdrawable only after `sale_hold_hours` (default 24) |
| 6 | Medium | **Bank details could be changed right before a withdrawal** (hijacked session) | **Fixed**: withdrawals pause `bank_change_hold_hours` (default 24) after a change; bank name derived from the bank code on the server |
| 7 | Medium | **Admin could double-pay a seller** by rejecting a payout whose transfer had actually been sent | **Fixed**: rejecting a `processing` payout needs explicit confirmation that the transfer failed |
| 8 | Medium | **Public rating could be inflated by spam** (counted unapproved reviews) | **Fixed**: the public score counts approved reviews only; global hourly cap on the review form |
| 9 | Low | Daily-limit race and idempotency edge cases in `pay_payee` (a concurrent retry returned a 500) | **Fixed**: limit checked after the wallet lock; replay must match the payee; concurrent retries return the original transaction |
| 10 | Low | Inspector check had a read-then-write gap (a reversed/expired pass could be marked valid) | **Fixed**: one atomic statement |
| 11 | Low | Novac client failed open on a missing currency/domain; checkout redirect URL was not validated | **Fixed**: missing values are not assumed to be NGN/live; redirect must be `https` and the browser only navigates to http(s) |
| 12 | Low | Admin sub-pages relied on the layout's role check alone | **Fixed**: every admin page checks the role itself |
| 13 | Low | Reviewer names could carry phone numbers/emails into public quotes; a malformed `%` URL crashed the pay page; `audit_log` was mutable | **Fixed** |
| 14 | Info | PostCSS advisories in the copy bundled inside Next.js | **Accepted**: build-time only, we never process untrusted CSS; the fix is a major Next upgrade |

Things checked and found sound include: session cookie signing (HS256 pinned, `__Host-` prefix, `Secure`, `HttpOnly`, `SameSite=Lax`), Google OAuth state/token validation, per-route authorisation and ownership checks (no IDOR found), CSRF origin checks, input validation, parameterised SQL everywhere, `credit_payment` idempotency, `pay_payee` locking and amount rules, no secrets in the tree or history, no server code or secrets in the client bundle, XSS sinks, CSV formula injection guards, and the service worker (it never caches pages or API responses).

## Known limitations (accepted, with reasons)

- **CSP allows `'unsafe-inline'` scripts.** Next.js needs it for its hydration scripts. No XSS sink exists today; a nonce-based CSP is future work.
- **Sessions are stateless 7-day tokens.** Sign-out clears the cookie but cannot revoke a stolen token before it expires. The cookie is `HttpOnly`, and the user's role is read fresh on every request.
- **Typed payee codes skip the sticker signature.** This is the low-data fallback. The confirm screen always shows the shop name and a verified badge; revoking a sticker only blocks scans of that QR.
- **The daily colour/word is a visual cue for drivers**, not a cryptographic check. The cryptographic checks are the rotating inspector code and the server-side pass record.
- **Database TLS is not fully verified by default.** Set `DATABASE_SSL_VERIFY=true` (should work with providers that use a public CA, such as Neon; test it before enabling in production) or provide `DATABASE_SSL_CA`.
- **Stored value.** Holding balances may be regulated in Nigeria; wallet and daily caps limit exposure. Confirm the structure with Novac before scaling.

## Security-relevant deployment checklist

- `REQUIRE_LIVE_DOMAIN=true` on the live app (only the sandbox with test keys uses `false`).
- `DEMO_MODE=false`, and never set `ALLOW_DEMO_IN_PROD` on a deployment with real money.
- `SESSION_SECRET`, `STICKER_SECRET`, `DAILY_SECRET`: three different random values, 32+ characters (`node scripts/generate-secrets.mjs`).
- `APP_URL` must be the real `https://` address (it controls the secure cookie name and HSTS).
- Host behind a platform that overwrites forwarded-IP headers (Vercel does); keep `NOVAC_WEBHOOK_IP` correct.
- Set `DATABASE_SSL_VERIFY=true`.
- If the database is exposed through Supabase's PostgREST, revoke `EXECUTE` on the SQL functions and enable row-level security; the app itself uses one server-side role.
- Payout policy lives in the `settings` table: `sale_hold_hours`, `bank_change_hold_hours`, `settlement_min_age_hours`, `min_settlement_kobo`.
