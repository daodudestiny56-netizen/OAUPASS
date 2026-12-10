# OAU Pass

One wallet, one scan, for everything students pay for at OAU Ile-Ife: shuttle rides first, then food, print, provisions and services. Built for Builders Jam 2026 (GDG on Campus OAU) on the Novac Payment API.

- Students top up through Novac (card, transfer, USSD, OPay, PalmPay, or their own account number), then scan a sticker and slide to pay.
- Buses show a **Live Pass** (daily colour and word, ticking clock, rotating inspector QR); shops show a **Live Receipt** and chime on the seller's phone.
- TMC inspectors verify passes; admins see live trips, sales, payouts, and a books-balance check.

**Taking over? Read [HANDOFF.md](./HANDOFF.md).** It has the remaining work, deadlines and credentials checklist.

## Quick start
```bash
npm install
cp .env.example .env.local   # set DEMO_MODE=true and three 32+ char secrets
npm run dev                  # http://localhost:3000 (judge page: /demo)
```

## Stack
Next.js 15 (App Router) · TypeScript · Tailwind v4 · PostgreSQL (`pg`; embedded PGlite in demo mode) · jose sessions · Novac API · Aspekta + Bricolage Grotesque.

## Scripts
`npm run dev` · `npm run build` · `npm test` · `npm run typecheck` · `npm run lint` · `npm run e2e` (needs a running server)

## Money
All amounts are integer **kobo** end to end. Naira conversion happens only at the edges (`lib/money.ts`, `lib/client.ts`).

## Licences
Fonts: Aspekta and Bricolage Grotesque, SIL Open Font License (see `public/fonts`).
