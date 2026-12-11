import { beforeAll, describe, expect, it } from "vitest";
import type { User } from "@/lib/auth";
import { createTestDb, type Db } from "@/lib/db";
import { env } from "@/lib/env";
import * as novac from "@/lib/novac";
import { DEMO_EMAILS, seedDemo } from "@/lib/seed";
import { getStats, listPayees, markSettlementPaid, sendSettlement, updatePayee } from "@/lib/services/admin";
import { checkPass } from "@/lib/services/check";
import { cancelCharge, createCharge, getCharge, listOwnedPayees, merchantFeed, requestSettlement } from "@/lib/services/merchant";
import { getPass, getReceipt, listActivity, payNow, resolvePayee } from "@/lib/services/pay";
import { handleWebhook, initiateTopup, verifyTopup } from "@/lib/services/topup";
import { ensureVirtualAccount, walletBalance } from "@/lib/services/users";
import { currentWindow, rotatingCode, signSticker } from "@/lib/signing";

let db: Db;
let student: User, merchant: User, admin: User, checker: User;

const userByEmail = async (email: string) =>
  (await db.query<User>("select id, email, full_name, phone, matric_no, role, onboarded, is_demo from profiles where email = $1", [email])).rows[0];

const key = () => crypto.randomUUID();

async function completeCheckout(reference: string, outcome: "successful" | "failed" = "successful") {
  await db.query("update mock_novac set status = $2, channel = 'card' where reference = $1", [reference, outcome]);
  await handleWebhook(db, "1.2.3.4", { notify: "transaction", notifyType: outcome, data: { transactionReference: reference } });
}

beforeAll(async () => {
  db = await createTestDb();
  await seedDemo(db);
  student = await userByEmail(DEMO_EMAILS.student);
  merchant = await userByEmail(DEMO_EMAILS.merchant);
  admin = await userByEmail(DEMO_EMAILS.admin);
  checker = await userByEmail(DEMO_EMAILS.checker);
}, 120_000);

describe("demo seed", () => {
  it("creates users, buses, shops and a funded student", async () => {
    expect(novac.novacMode()).toBe("mock");
    expect(admin.role).toBe("admin");
    expect(checker.role).toBe("checker");
    expect(await walletBalance(db, student.id)).toBe(500000 - 10000 - 120000);
    const payees = await listPayees(db);
    expect(payees.filter((p) => p.kind === "transport")).toHaveLength(4);
    expect(payees.filter((p) => p.kind === "merchant").length).toBeGreaterThanOrEqual(6);
  });
  it("is idempotent", async () => {
    await seedDemo(db);
    expect((await listPayees(db)).filter((p) => p.code === "BUS-14")).toHaveLength(1);
  });
});

describe("top-up via mock Novac checkout", () => {
  it("credits exactly once across redirect-verify and repeated webhooks", async () => {
    const before = await walletBalance(db, student.id);
    const { reference, redirectUrl } = await initiateTopup(db, student, 100000);
    expect(redirectUrl).toContain(`/mock-novac/${reference}`);
    expect((await verifyTopup(db, student, reference)).status).toBe("pending");

    await completeCheckout(reference);
    await completeCheckout(reference);
    await handleWebhook(db, "1.2.3.4", { notify: "transaction", notifyType: "successful", data: { transactionReference: reference } });
    expect(await walletBalance(db, student.id)).toBe(before + 100000);
    expect((await verifyTopup(db, student, reference)).status).toBe("successful");
    expect(await walletBalance(db, student.id)).toBe(before + 100000);

    // a late "failed" webhook must never downgrade a successful payment
    await completeCheckout(reference, "failed");
    const p = await db.query<{ status: string }>("select status from payments where reference = $1", [reference]);
    expect(p.rows[0].status).toBe("successful");
  });

  it("marks failed payments failed and credits nothing", async () => {
    const before = await walletBalance(db, student.id);
    const { reference } = await initiateTopup(db, student, 50000);
    await completeCheckout(reference, "failed");
    expect(await walletBalance(db, student.id)).toBe(before);
    expect((await verifyTopup(db, student, reference)).status).toBe("failed");
  });

  it("rejects out-of-range amounts and the wallet cap", async () => {
    await expect(initiateTopup(db, student, 5000)).rejects.toThrow(/between/);
    await expect(initiateTopup(db, student, 5_000_001)).rejects.toThrow();
    await expect(initiateTopup(db, student, 4_999_999)).rejects.toThrow(/at most/);
  });

  it("does not let another user verify someone else's payment", async () => {
    const { reference } = await initiateTopup(db, student, 20000);
    await expect(verifyTopup(db, merchant, reference)).rejects.toThrow(/couldn't find/);
  });

  it("ignores webhooks for unknown references and bad payloads", async () => {
    await handleWebhook(db, "1.2.3.4", { notify: "transaction", notifyType: "successful", data: { transactionReference: "NOPE" + "0".repeat(20) } });
    await handleWebhook(db, "1.2.3.4", { hello: "world" });
    await handleWebhook(db, "1.2.3.4", null);
    const ev = await db.query<{ processed: boolean }>("select processed from webhook_events order by id desc limit 3");
    expect(ev.rows.every((e) => e.processed === false)).toBe(true);
  });
});

describe("bank transfer into a personal account number", () => {
  it("credits the owner through the webhook", async () => {
    const va = (await ensureVirtualAccount(db, student))!;
    expect(va.account_number).toMatch(/^99\d{8}$/);
    expect((await ensureVirtualAccount(db, student))!.account_number).toBe(va.account_number);
    const before = await walletBalance(db, student.id);
    const ref = "OPTTRANSFER0000000000001";
    await db.query("insert into mock_novac (reference, amount_kobo, status, channel) values ($1, 75000, 'successful', 'bank_transfer')", [ref]);
    const ev = { notify: "banktransfer", notifyType: "successful", data: { transactionReference: ref, accountNumber: va.account_number } };
    await handleWebhook(db, "1.2.3.4", ev);
    await handleWebhook(db, "1.2.3.4", ev); // retry
    expect(await walletBalance(db, student.id)).toBe(before + 75000);
  });

  it("ignores deposits to unknown account numbers", async () => {
    const before = await walletBalance(db, student.id);
    await db.query("insert into mock_novac (reference, amount_kobo, status) values ('OPTUNKNOWN000000000001', 99000, 'successful')");
    await handleWebhook(db, "1.2.3.4", { notify: "banktransfer", notifyType: "successful", data: { transactionReference: "OPTUNKNOWN000000000001", accountNumber: "0000000000" } });
    expect(await walletBalance(db, student.id)).toBe(before);
  });
});

describe("stickers and payee resolution", () => {
  it("resolves signed stickers and typed codes, rejects forged and revoked ones", async () => {
    const sticker = await signSticker(env.stickerSecret, "BUS-14", 1);
    expect((await resolvePayee(db, sticker)).name).toBe("Bus 14");
    expect((await resolvePayee(db, "m-0001")).name).toBe("Mama Tolu's Kitchen");
    await expect(resolvePayee(db, sticker.slice(0, -1) + "x")).rejects.toThrow(/isn't an OAU Pass sticker/);
    await expect(resolvePayee(db, "NOPE-1")).rejects.toThrow(/isn't accepting/);
    await expect(resolvePayee(db, "../etc/passwd")).rejects.toThrow();

    const bus = (await listPayees(db)).find((p) => p.code === "BUS-07")!;
    const s1 = await signSticker(env.stickerSecret, "BUS-07", 1);
    await resolvePayee(db, s1);
    await updatePayee(db, admin, { payeeId: bus.id, action: "rotate_sticker" });
    await expect(resolvePayee(db, s1)).rejects.toThrow(/replaced/);
    await resolvePayee(db, await signSticker(env.stickerSecret, "BUS-07", 2));
  });
});

describe("boarding a bus and checking the pass", () => {
  it("issues a pass once per idempotency key, and the checker validates it exactly once", async () => {
    const idem = key();
    const sticker = await signSticker(env.stickerSecret, "BUS-14", 1);
    const before = await walletBalance(db, student.id);
    const a = await payNow(db, student, { sticker, idempotencyKey: idem, amountKobo: 1 });
    const b = await payNow(db, student, { sticker, idempotencyKey: idem });
    expect(b.transactionId).toBe(a.transactionId);
    expect(a.amountKobo).toBe(10000);
    expect(await walletBalance(db, student.id)).toBe(before - 10000);

    const pass = await getPass(db, student, a.tripId!);
    expect(pass.bus.code).toBe("BUS-14");
    await expect(getPass(db, merchant, a.tripId!)).rejects.toThrow(/not found/i); // only the rider can load it

    const w = currentWindow();
    const code = `${pass.tripId}.${w}.${await rotatingCode(pass.passSecret, w)}`;
    expect(await checkPass(db, checker, code)).toMatchObject({ valid: true, bus: "Bus 14", passenger: "Ayo A." });
    expect(await checkPass(db, checker, code)).toMatchObject({ valid: false, reason: "ALREADY_CHECKED" });
  });

  it("flags a screenshot (stale window) and forged codes", async () => {
    const r = await payNow(db, student, { sticker: "BUS-14", idempotencyKey: key() });
    const pass = await getPass(db, student, r.tripId!);
    const old = currentWindow() - 5;
    expect(await checkPass(db, checker, `${pass.tripId}.${old}.${await rotatingCode(pass.passSecret, old)}`)).toMatchObject({ valid: false, reason: "STALE_CODE" });
    expect(await checkPass(db, checker, `${pass.tripId}.${currentWindow()}.AAAAAAAA`)).toMatchObject({ valid: false, reason: "STALE_CODE" });
    expect(await checkPass(db, checker, "not-a-pass")).toMatchObject({ valid: false, reason: "FORGED" });
    expect(await checkPass(db, checker, `${crypto.randomUUID()}.${currentWindow()}.AAAAAAAA`)).toMatchObject({ valid: false, reason: "FORGED" });
  });

  it("rejects an expired pass", async () => {
    const r = await payNow(db, student, { sticker: "BUS-14", idempotencyKey: key() });
    const pass = await getPass(db, student, r.tripId!);
    await db.query("update trips set expires_at = now() - interval '1 second' where transaction_id = $1", [r.tripId]);
    const w = currentWindow();
    expect(await checkPass(db, checker, `${pass.tripId}.${w}.${await rotatingCode(pass.passSecret, w)}`)).toMatchObject({ valid: false, reason: "EXPIRED" });
  });
});

describe("merchant payments, charges, feed and settlement", () => {
  it("lets a student pay a typed amount and the merchant sees it live", async () => {
    const r = await payNow(db, student, { sticker: "M-0001", amountKobo: 150000, note: "jollof rice", idempotencyKey: key() });
    expect(r.tripId).toBeNull();
    const feed = await merchantFeed(db, merchant.id);
    expect(feed[0]).toMatchObject({ amountKobo: 150000, note: "jollof rice", payer: "Ayo A." });
    const receipt = await getReceipt(db, merchant, r.transactionId);
    expect(receipt.payer).toBe("Ayo A.");
    await expect(getReceipt(db, checker, r.transactionId)).rejects.toThrow();
    expect((await getReceipt(db, student, r.transactionId)).isPayer).toBe(true);
    const [shop] = await listOwnedPayees(db, merchant.id);
    expect(shop.todayKobo).toBeGreaterThanOrEqual(150000);
  });

  it("supports one-time seller charges that lock the amount", async () => {
    const [shop] = await listOwnedPayees(db, merchant.id);
    const c = await createCharge(db, merchant.id, { payeeId: shop.id, amountKobo: 230000, note: "Order 14" });
    expect(c.url).toContain(`/c/${c.id}`);
    expect((await getCharge(db, c.id)).status).toBe("open");
    const r = await payNow(db, student, { sticker: "M-0001", chargeId: c.id, amountKobo: 100, idempotencyKey: key() });
    expect(r.amountKobo).toBe(230000);
    expect((await getCharge(db, c.id)).status).toBe("paid");
    await expect(payNow(db, student, { sticker: "M-0001", chargeId: c.id, idempotencyKey: key() })).rejects.toThrow(/CHARGE_USED/);
    await expect(cancelCharge(db, merchant.id, c.id)).rejects.toThrow();
    await expect(createCharge(db, student.id, { payeeId: shop.id, amountKobo: 1000 })).rejects.toThrow(/not found/i);
  });

  it("settles to the bank through Novac (mock) and keeps the books balanced", async () => {
    const [shop] = await listOwnedPayees(db, merchant.id);
    const sid = await requestSettlement(db, merchant.id, { payeeId: shop.id, amountKobo: 100000 });
    const res = await sendSettlement(db, admin, sid);
    expect(res.status).toBe("processing"); // Novac accepting a transfer is not proof of payment
    await markSettlementPaid(db, admin, sid, res.reference);
    await expect(markSettlementPaid(db, admin, sid)).rejects.toThrow(/SETTLEMENT_STATE/);
    const stats = await getStats(db);
    expect(stats.books.ok).toBe(true);
    expect(stats.today.tripsCount).toBeGreaterThan(0);
  });

  it("shows student activity newest first", async () => {
    const items = await listActivity(db, student.id);
    expect(items.length).toBeGreaterThan(5);
    expect(items.some((i) => i.type === "topup")).toBe(true);
    expect(items.some((i) => i.type === "fare" && i.href?.startsWith("/pass/"))).toBe(true);
    const times = items.map((i) => +new Date(i.at));
    expect(times).toEqual([...times].sort((a, b) => b - a));
  });
});
