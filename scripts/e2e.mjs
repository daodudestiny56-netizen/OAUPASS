// End-to-end check against a running server (demo mode). Usage:
//   BASE_URL=http://localhost:3100 node scripts/e2e.mjs
// Plays all four roles over real HTTP: top-up (mock Novac), webhook replay, boarding, pass check,
// merchant payment + charge, settlement, reversal, and a set of security assertions.
import { createHmac } from "node:crypto";

const BASE = process.env.BASE_URL ?? "http://localhost:3100";
let passed = 0;
const failures = [];

function check(name, cond, extra = "") {
  if (cond) {
    passed++;
    console.log(`  ok   ${name}`);
  } else {
    failures.push(name);
    console.log(`  FAIL ${name} ${extra}`);
  }
}

class Client {
  jar = new Map();
  async req(path, { method, body, headers = {}, redirect = "manual" } = {}) {
    method ??= body ? "POST" : "GET";
    const res = await fetch(BASE + path, {
      method,
      redirect,
      headers: {
        ...(body ? { "Content-Type": "application/json" } : {}),
        cookie: [...this.jar].map(([k, v]) => `${k}=${v}`).join("; "),
        ...headers,
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    for (const c of res.headers.getSetCookie?.() ?? []) {
      const [pair] = c.split(";");
      const i = pair.indexOf("=");
      const k = pair.slice(0, i), v = pair.slice(i + 1);
      if (/max-age=0|expires=thu, 01 jan 1970/i.test(c) || v === "") this.jar.delete(k);
      else this.jar.set(k, v);
    }
    return res;
  }
  async json(path, opts) {
    const res = await this.req(path, opts);
    let data = null;
    try { data = await res.json(); } catch { /* not json */ }
    return { status: res.status, data, res };
  }
  login(persona) {
    return this.json("/api/auth/demo", { body: { persona } });
  }
}

const b64url = (buf) => buf.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const rotating = (secret, win) => b64url(createHmac("sha256", secret).update(String(win)).digest()).slice(0, 8);

const student = new Client(), merchant = new Client(), admin = new Client(), checker = new Client(), anon = new Client();

console.log("\nAuth & access control");
{
  check("unauthenticated /api/me is 401", (await anon.json("/api/me")).status === 401);
  check("unauthenticated pages redirect to sign-in", (await anon.req("/home")).status === 307);
  const bad = await anon.json("/api/auth/demo", { body: { persona: "root" } });
  check("invalid persona rejected (400)", bad.status === 400);
  const evil = await anon.json("/api/auth/demo", { body: { persona: "student" }, headers: { Origin: "https://evil.example" } });
  check("cross-origin POST blocked (403)", evil.status === 403);
  check("student login works", (await student.login("student")).status === 200);
  check("merchant login works", (await merchant.login("merchant")).status === 200);
  check("admin login works", (await admin.login("admin")).status === 200);
  check("checker login works", (await checker.login("checker")).status === 200);
  check("student blocked from admin API (403)", (await student.json("/api/admin/stats")).status === 403);
  check("student blocked from checker API (403)", (await student.json("/api/check", { body: { code: "x".repeat(20) } })).status === 403);
  check("student blocked from admin pages", (await student.req("/admin")).status === 307);
  const loc = (await student.req("/?next=//evil.example/x")).headers.get("location") ?? "";
  check("open-redirect via ?next is neutralised", !loc.includes("evil"), loc);
  const h = (await anon.req("/")).headers;
  check("CSP header present", /default-src 'self'/.test(h.get("content-security-policy") ?? ""));
  check("clickjacking + sniffing headers present", h.get("x-frame-options") === "DENY" && h.get("x-content-type-options") === "nosniff");
  check("camera allowed only for self", /camera=\(self\)/.test(h.get("permissions-policy") ?? ""));
  check("no X-Powered-By header", !h.get("x-powered-by"));
}

console.log("\nInstallable app (PWA)");
{
  const mf = await anon.json("/manifest.webmanifest");
  check("manifest is served", mf.status === 200 && mf.data?.name === "OAU Pass");
  check("manifest: standalone and opens at the dashboard", mf.data?.display === "standalone" && mf.data?.start_url === "/home");
  check("manifest has 192, 512 and maskable icons", ["192x192", "512x512"].every((s) => mf.data?.icons?.some((i) => i.sizes === s)) && mf.data?.icons?.some((i) => i.purpose === "maskable"));
  for (const p of ["/pwa-icon/192", "/pwa-icon/512", "/pwa-icon/512?maskable=1", "/apple-icon"]) {
    const r = await anon.req(p);
    check(`icon ${p} is a PNG`, r.status === 200 && /image\/png/.test(r.headers.get("content-type") ?? ""));
  }
  check("unknown icon size is a 404", (await anon.req("/pwa-icon/999")).status === 404);
  const sw = await anon.req("/sw.js");
  const swText = await sw.text();
  check("service worker is served, never cached by the browser", sw.status === 200 && /no-cache|no-store/.test(sw.headers.get("cache-control") ?? "") && sw.headers.get("service-worker-allowed") === "/");
  check("service worker never touches API calls or caches pages", swText.includes('"/api/"') && !/cache\.put\(req.*navigate/.test(swText));
  check("offline page exists", (await anon.req("/offline.html")).status === 200);
  const lp = await student.req("/");
  check("signed-in people never see the landing page (redirected to the dashboard)", lp.status === 307 && (lp.headers.get("location") ?? "").endsWith("/home"), lp.headers.get("location") ?? "");
  check("signed-out visitors get the landing page", (await anon.req("/")).status === 200);
}

console.log("\nTop-up through (mock) Novac checkout");
let balance;
{
  const me = await student.json("/api/me");
  balance = me.data.balanceKobo;
  check("demo student starts funded", balance === 370000, String(balance));
  check("personal account number exists", /^99\d{8}$/.test(me.data.virtualAccount?.accountNumber ?? ""));

  check("amount below minimum rejected", (await student.json("/api/topup/initiate", { body: { amountKobo: 5000 } })).status === 400);
  check("float kobo rejected", (await student.json("/api/topup/initiate", { body: { amountKobo: 100.5 } })).status === 400);
  const init = await student.json("/api/topup/initiate", { body: { amountKobo: 100000 } });
  check("initiate returns a checkout url", init.status === 200 && /\/mock-novac\/OPX[A-Z0-9]{26}$/.test(init.data?.redirectUrl ?? ""));
  const ref = init.data.reference;
  check("checkout page renders", (await student.req(`/mock-novac/${ref}`)).status === 200);
  check("other users can't open someone's checkout", (await merchant.req(`/mock-novac/${ref}`)).status === 404);
  check("verify before paying is pending", (await student.json(`/api/topup/verify?reference=${ref}`)).data?.status === "pending");
  check("complete checkout", (await student.json(`/api/mock-novac/${ref}`, { body: { outcome: "success", channel: "card" } })).status === 200);
  const v = await student.json(`/api/topup/verify?reference=${ref}`);
  check("verify says successful", v.data?.status === "successful");
  let now = (await student.json("/api/me")).data.balanceKobo;
  check("balance credited exactly once", now === balance + 100000, `${now}`);

  // replay the webhook a few times, plus a late 'failed' one
  for (let i = 0; i < 3; i++) await anon.json("/api/webhooks/novac", { body: { notify: "transaction", notifyType: "successful", data: { transactionReference: ref } } });
  await anon.json("/api/webhooks/novac", { body: { notify: "transaction", notifyType: "failed", data: { transactionReference: ref } } });
  const w = await anon.json("/api/webhooks/novac", { body: "garbage" });
  check("webhook always answers 200", w.status === 200);
  now = (await student.json("/api/me")).data.balanceKobo;
  check("webhook replays don't double-credit or downgrade", now === balance + 100000, `${now}`);
  balance = now;

  const sim = await student.json("/api/topup/simulate-transfer", { body: { amountKobo: 50000 } });
  check("bank transfer to personal account credits", sim.status === 200 && (await student.json("/api/me")).data.balanceKobo === balance + 50000);
  balance += 50000;

  const failInit = await student.json("/api/topup/initiate", { body: { amountKobo: 20000 } });
  await student.json(`/api/mock-novac/${failInit.data.reference}`, { body: { outcome: "fail" } });
  check("failed payment is reported failed and not credited", (await student.json(`/api/topup/verify?reference=${failInit.data.reference}`)).data?.status === "failed" && (await student.json("/api/me")).data.balanceKobo === balance);
}

console.log("\nBoarding the demo bus");
let tripId, passSecret;
{
  const demoHtml = await (await anon.req("/demo")).text();
  const busSticker = /\/p\/(BUS-99\.v\d+\.[A-Za-z0-9_-]{10})/.exec(demoHtml)?.[1];
  const shopSticker = /\/p\/(M-0001\.v\d+\.[A-Za-z0-9_-]{10})/.exec(demoHtml)?.[1];
  check("judge page shows signed demo stickers", Boolean(busSticker && shopSticker));

  const r = await student.json(`/api/payee?code=${encodeURIComponent(busSticker)}`);
  check("sticker resolves to the bus", r.data?.payee?.name === "BUS 99 (demo)" && r.data.payee.fareKobo === 10000);
  check("tampered sticker rejected", (await student.json(`/api/payee?code=${encodeURIComponent(busSticker.slice(0, -1) + "x")}`)).status === 400);
  check("unknown code rejected", (await student.json("/api/payee?code=NOPE-1")).status === 404);

  const key = crypto.randomUUID();
  const pay = await student.json("/api/pay", { body: { sticker: busSticker, amountKobo: 1, idempotencyKey: key } });
  check("boarding succeeds and charges the real fare", pay.status === 200 && pay.data.amountKobo === 10000);
  tripId = pay.data.tripId;
  const again = await student.json("/api/pay", { body: { sticker: busSticker, idempotencyKey: key } });
  check("double-tap (same key) returns the same trip", again.data?.tripId === tripId && again.data?.replay === true);
  check("balance debited once", (await student.json("/api/me")).data.balanceKobo === balance - 10000);
  balance -= 10000;
  check("live pass page renders", (await student.req(`/pass/${tripId}`)).status === 200);
  check("other users can't open the pass", (await merchant.req(`/pass/${tripId}`)).status === 404);
  const p = await student.json(`/api/pass/${tripId}`);
  passSecret = p.data?.pass?.passSecret;
  check("owner gets the pass secret", typeof passSecret === "string" && passSecret.length === 64);
  check("others can't read the pass API", (await merchant.json(`/api/pass/${tripId}`)).status === 404);

  console.log("\nChecker");
  const win = Math.floor(Date.now() / 1000 / 30);
  const code = `${tripId}.${win}.${rotating(passSecret, win)}`;
  const c1 = await checker.json("/api/check", { body: { code } });
  check("checker validates a live pass", c1.data?.valid === true && c1.data.bus === "BUS 99 (demo)");
  const c2 = await checker.json("/api/check", { body: { code } });
  check("second check is rejected (already checked)", c2.data?.valid === false && c2.data.reason === "ALREADY_CHECKED");
  const pay2 = await student.json("/api/pay", { body: { sticker: busSticker, idempotencyKey: crypto.randomUUID() } });
  balance -= 10000;
  const p2 = (await student.json(`/api/pass/${pay2.data.tripId}`)).data.pass;
  const oldWin = win - 6;
  const shot = await checker.json("/api/check", { body: { code: `${p2.tripId}.${oldWin}.${rotating(p2.passSecret, oldWin)}` } });
  check("screenshot (stale code) is rejected", shot.data?.valid === false && shot.data.reason === "STALE_CODE");
  const fake = await checker.json("/api/check", { body: { code: `${crypto.randomUUID()}.${win}.AAAAAAAA` } });
  check("forged pass is rejected", fake.data?.valid === false);

  console.log("\nPaying a merchant");
  const idem = crypto.randomUUID();
  const m = await student.json("/api/pay", { body: { sticker: shopSticker, amountKobo: 150000, note: "jollof + chicken", idempotencyKey: idem } });
  check("merchant payment succeeds", m.status === 200 && m.data.tripId === null && m.data.amountKobo === 150000);
  balance -= 150000;
  const txId = m.data.transactionId;
  check("receipt page renders for payer", (await student.req(`/receipt/${txId}`)).status === 200);
  check("receipt page renders for the shop owner", (await merchant.req(`/receipt/${txId}`)).status === 200);
  check("receipt hidden from strangers", (await checker.req(`/receipt/${txId}`)).status === 404);
  check("amount below minimum rejected", (await student.json("/api/pay", { body: { sticker: shopSticker, amountKobo: 100, idempotencyKey: crypto.randomUUID() } })).status === 400);
  check("amount above limit rejected", (await student.json("/api/pay", { body: { sticker: shopSticker, amountKobo: 5_000_000, idempotencyKey: crypto.randomUUID() } })).status === 400);
  const broke = await student.json("/api/pay", { body: { sticker: shopSticker, amountKobo: 1_900_000, idempotencyKey: crypto.randomUUID() } });
  check("insufficient funds is a clean 402 with the shortfall", broke.status === 402 && broke.data.error.code === "INSUFFICIENT_FUNDS" && Number(broke.data.error.detail) > 0);
  check("merchant can't pay their own shop", (await merchant.json("/api/pay", { body: { sticker: shopSticker, amountKobo: 10000, idempotencyKey: crypto.randomUUID() } })).data?.error?.code === "SELF_PAYMENT");

  const ov = await merchant.json("/api/merchant/overview");
  check("vendor feed shows the payment with payer first name only", ov.data?.feed?.[0]?.amountKobo === 150000 && ov.data.feed[0].payer === "Ayo A." && ov.data.feed[0].note === "jollof + chicken");
  check("vendor sees today's total", ov.data.payees[0].todayKobo >= 150000);

  console.log("\nSeller charge (locked amount)");
  const shop = ov.data.payees[0];
  const ch = await merchant.json("/api/merchant/charges", { body: { payeeId: shop.id, amountKobo: 230000, note: "Order 14" } });
  check("charge created", ch.status === 200 && ch.data.url.includes("/c/"));
  check("student can't create a charge for someone else's shop", (await student.json("/api/merchant/charges", { body: { payeeId: shop.id, amountKobo: 1000 } })).status === 404);
  const cid = ch.data.id;
  check("charge page renders", (await student.req(`/c/${cid}`)).status === 200);
  const cp = await student.json("/api/pay", { body: { sticker: "M-0001", chargeId: cid, amountKobo: 100, idempotencyKey: crypto.randomUUID() } });
  check("charge pays the locked amount", cp.status === 200 && cp.data.amountKobo === 230000);
  balance -= 230000;
  check("charge can't be paid twice", (await student.json("/api/pay", { body: { sticker: "M-0001", chargeId: cid, idempotencyKey: crypto.randomUUID() } })).data?.error?.code === "CHARGE_USED");
  check("charge status is paid", (await merchant.json(`/api/charge/${cid}`)).data?.charge?.status === "paid");

  console.log("\nPayouts, reports, reversal, books");
  const settle = await merchant.json("/api/merchant/settlements", { body: { payeeId: shop.id, amountKobo: 100000 } });
  check("seller requests a withdrawal", settle.status === 200);
  check("over-withdrawal rejected", (await merchant.json("/api/merchant/settlements", { body: { payeeId: shop.id, amountKobo: 999_999_900 } })).status === 402);
  const sid = settle.data.id;
  check("student can't see admin settlements", (await student.json("/api/admin/settlements")).status === 403);
  const paid = await admin.json("/api/admin/settlements", { body: { settlementId: sid, action: "send_novac" } });
  check("admin sends the payout through Novac; it waits as processing", paid.status === 200 && paid.data.status === "processing");
  const confirmed = await admin.json("/api/admin/settlements", { body: { settlementId: sid, action: "mark_paid", transferRef: paid.data.reference } });
  check("admin marks the confirmed payout paid", confirmed.status === 200);
  check("paying twice is refused", (await admin.json("/api/admin/settlements", { body: { settlementId: sid, action: "mark_paid", transferRef: "x" } })).status === 409);

  const rep = await student.json("/api/report", { body: { transactionId: txId, reason: "I typed the wrong amount" } });
  check("student reports a problem", rep.status === 200);
  check("others can't report my payment", (await merchant.json("/api/report", { body: { transactionId: txId, reason: "nope nope" } })).status === 404);
  const rev = await admin.json("/api/admin/reports", { body: { transactionId: txId, reason: "wrong amount" } });
  check("admin reverses the payment", rev.status === 200);
  balance += 150000;
  check("student refunded", (await student.json("/api/me")).data.balanceKobo === balance);
  check("double reversal refused", (await admin.json("/api/admin/reports", { body: { transactionId: txId, reason: "again" } })).status === 409);

  const stats = await admin.json("/api/admin/stats");
  check("admin dashboard: books balance", stats.data?.books?.ok === true, JSON.stringify(stats.data?.books));
  check("admin dashboard shows today's code", Boolean(stats.data?.code?.word));
  check("admin pages render", (await Promise.all(["/admin", "/admin/payees", "/admin/payments", "/admin/settlements", "/admin/reports", "/admin/stickers", "/admin/people"].map((p) => admin.req(p)))).every((r) => r.status === 200));
  check("sticker printing works", /<svg/.test(await (await admin.req("/admin/stickers")).text()));
  const csv = await merchant.req("/api/merchant/sales?format=csv&days=7");
  check("sales CSV downloads", csv.status === 200 && /text\/csv/.test(csv.headers.get("content-type") ?? "") && (await csv.text()).includes("Receipt,Date"));

  console.log("\nPages");
  const pages = ["/home", "/topup", "/pay", "/places", "/activity", "/merchant", "/merchant/apply", "/merchant/charge", "/merchant/sales", "/merchant/settle", "/merchant/sticker", "/checker"];
  for (const pg of pages) {
    const who = pg.startsWith("/merchant") ? merchant : pg === "/checker" ? checker : student;
    check(`GET ${pg} renders`, (await who.req(pg)).status === 200);
  }
  check("sign-out clears the session", (await student.json("/api/auth/logout", { method: "POST", body: {} })).status === 200 && (await student.json("/api/me")).status === 401);
}

console.log("\nTester reviews");
{
  const good = { name: "Bola", testerRole: "student", ratingOverall: 5, ratingEase: 4, ratingSpeed: 5, ratingTrust: 4, wouldUse: "yes", liked: "Paying took two seconds and the pass looked legit.", improve: "Add dark mode", device: "android", contact: "bola@example.com", quoteOk: true };
  check("review page is public", (await anon.req("/review")).status === 200);
  const r1 = await anon.json("/api/feedback", { body: good });
  check("anonymous tester can submit a review", r1.status === 200);
  check("missing rating rejected", (await anon.json("/api/feedback", { body: { ...good, ratingTrust: 0 } })).status === 400);
  check("invalid role rejected", (await anon.json("/api/feedback", { body: { ...good, testerRole: "hacker" } })).status === 400);
  check("overlong text rejected", (await anon.json("/api/feedback", { body: { ...good, liked: "x".repeat(1001) } })).status === 400);
  const before = (await admin.json("/api/admin/reviews")).data.summary.count;
  await anon.json("/api/feedback", { body: { ...good, name: "Spam", website: "http://spam.example" } });
  check("honeypot submissions are silently dropped", (await admin.json("/api/admin/reviews")).data.summary.count === before);
  check("cross-origin review POST blocked", (await anon.json("/api/feedback", { body: good, headers: { Origin: "https://evil.example" } })).status === 403);
  check("students can't read reviews", (await merchant.json("/api/admin/reviews")).status === 403);
  const list = await admin.json("/api/admin/reviews");
  const mine = list.data.reviews.find((r) => r.name === "Bola");
  check("admin sees review with scores and summary", mine?.overall === 5 && list.data.summary.avg.overall >= 5 && list.data.summary.wouldUse.yes >= 1);
  check("unapproved reviews are not public", !(await (await anon.req("/")).text()).includes("two seconds"));
  check("admin can publish a review", (await admin.json("/api/admin/reviews", { method: "PATCH", body: { id: mine.id, approved: true } })).status === 200);
  const landing = await (await anon.req("/")).text();
  check("approved review appears on the landing page", landing.includes("two seconds"));
  check("contact details never appear publicly", !landing.includes("bola@example.com"));
  const csv = await admin.req("/api/admin/reviews?format=csv");
  check("admin can export reviews as CSV", csv.status === 200 && (await csv.text()).includes("Would use"));
  check("admin reviews page renders", (await admin.req("/admin/reviews")).status === 200);
  for (let i = 0; i < 7; i++) await anon.json("/api/feedback", { body: good });
  check("review spam is rate limited (429)", (await anon.json("/api/feedback", { body: good })).status === 429);
}

console.log(`\n${passed} passed, ${failures.length} failed`);
if (failures.length) {
  console.log("Failed:\n - " + failures.join("\n - "));
  process.exit(1);
}
