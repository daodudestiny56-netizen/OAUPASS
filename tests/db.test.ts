import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { createTestDb, resetTestDb, type Db } from "@/lib/db";

let db: Db;

async function user(name: string): Promise<string> {
  const r = await db.query<{ id: string }>(
    "insert into profiles (email, full_name, onboarded) values ($1, $2, true) returning id",
    [`${name}-${Math.random().toString(36).slice(2)}@t.test`, name],
  );
  await db.query("insert into wallets (owner_kind, owner_id) values ('user', $1)", [r.rows[0].id]);
  return r.rows[0].id;
}

async function topUp(userId: string, kobo: number) {
  const ref = "OPX" + Math.random().toString(36).slice(2).padEnd(20, "0");
  await db.query("insert into payments (user_id, reference, amount_kobo) values ($1,$2,$3)", [userId, ref, kobo]);
  await db.query("select credit_payment($1,$2,'live','card','{}'::jsonb)", [ref, kobo]);
  return ref;
}

async function payee(opts: {
  kind?: "transport" | "merchant"; code: string; fare?: number | null; owner?: string | null;
  state?: string; feeBps?: number;
}): Promise<string> {
  const r = await db.query<{ id: string }>(
    "select create_payee($1,$2,$3,'food','Mayfair',$4,$5,'Mayfair - Campus',null,$6,false) as id",
    [opts.kind ?? "merchant", opts.code, `Shop ${opts.code}`, opts.owner ?? null, opts.fare ?? null, opts.state ?? "active"],
  );
  if (opts.feeBps) await db.query("update payees set fee_bps=$1 where id=$2", [opts.feeBps, r.rows[0].id]);
  return r.rows[0].id;
}

const balance = async (ownerKind: string, ownerId: string | null) =>
  (await db.query<{ b: number }>(
    "select balance_kobo as b from wallets where owner_kind=$1 and owner_id is not distinct from $2", [ownerKind, ownerId])).rows[0].b;

const pay = (u: string, code: string, amount: number | null, opts: { charge?: string; idem?: string; note?: string } = {}) =>
  db.query<{ r: Record<string, unknown> }>("select pay_payee($1,$2,$3,$4,$5,$6) as r", [
    u, code, amount, opts.charge ?? null, opts.note ?? null, opts.idem ?? crypto.randomUUID(),
  ]).then((x) => x.rows[0].r);

async function expectDbError(p: Promise<unknown>, code: string) {
  await expect(p).rejects.toThrow(code);
}

async function expectBooksBalance() {
  const r = (await db.query<Record<string, number>>("select * from reconcile")).rows[0];
  expect(r.wallets_kobo).toBe(r.topups_kobo - r.settled_kobo);
  expect(r.ledger_kobo).toBe(r.wallets_kobo);
  expect(r.unbalanced_transactions).toBe(0);
  expect(r.wallet_mismatches).toBe(0);
}

beforeAll(async () => {
  db = await createTestDb();
  // the older tests assume money is withdrawable immediately; the hold rules are tested explicitly below
  await db.query("update settings set value = 0 where key in ('sale_hold_hours', 'bank_change_hold_hours')");
}, 120_000);

beforeEach(async () => {
  await resetTestDb(db);
});

describe("credit_payment", () => {
  it("credits once even when called repeatedly", async () => {
    const u = await user("ada");
    const ref = await topUp(u, 50000);
    for (let i = 0; i < 3; i++) {
      const r = await db.query<{ s: string }>("select credit_payment($1,50000,'live','card','{}') as s", [ref]);
      expect(r.rows[0].s).toBe("ALREADY");
    }
    expect(await balance("user", u)).toBe(50000);
    await expectBooksBalance();
  });

  it("flags and does not credit an amount mismatch", async () => {
    const u = await user("ada");
    await db.query("insert into payments (user_id, reference, amount_kobo) values ($1,'OPXMISMATCH0000000001',50000)", [u]);
    const r = await db.query<{ s: string }>("select credit_payment('OPXMISMATCH0000000001',10000,'live','card','{}') as s");
    expect(r.rows[0].s).toBe("FLAGGED");
    expect(await balance("user", u)).toBe(0);
    const p = await db.query("select flagged, status from payments where reference='OPXMISMATCH0000000001'");
    expect(p.rows[0]).toMatchObject({ flagged: true, status: "pending" });
  });

  it("rejects an unknown reference", async () => {
    await expectDbError(db.query("select credit_payment('nope',1,'live','card','{}')"), "PAYMENT_NOT_FOUND");
  });
});

describe("pay_payee (merchant)", () => {
  it("moves money, splits the fee, and keeps the books balanced", async () => {
    const u = await user("ada"); const owner = await user("tolu");
    await topUp(u, 200000);
    const m = await payee({ code: "M-0001", owner, feeBps: 100 });
    const r = await pay(u, "M-0001", 150000, { note: "jollof" });
    expect(r).toMatchObject({ amount_kobo: 150000, fee_kobo: 1500, replay: false, trip_id: null });
    expect(await balance("user", u)).toBe(50000);
    expect(await balance("payee", m)).toBe(148500);
    expect(await balance("platform", null)).toBe(1500);
    await expectBooksBalance();
  });

  it("returns INSUFFICIENT_FUNDS with the shortfall and creates nothing", async () => {
    const u = await user("ada"); await topUp(u, 10000);
    await payee({ code: "M-0001" });
    const err = await pay(u, "M-0001", 25000).catch((e) => e);
    expect(err.message).toContain("INSUFFICIENT_FUNDS");
    expect(err.detail).toBe("15000");
    expect((await db.query("select 1 from transactions")).rowCount).toBe(0);
  });

  it("enforces the amount range", async () => {
    const u = await user("ada"); await topUp(u, 5000000);
    await payee({ code: "M-0001" });
    await expectDbError(pay(u, "M-0001", 100), "AMOUNT_OUT_OF_RANGE");
    await expectDbError(pay(u, "M-0001", 2000100), "AMOUNT_OUT_OF_RANGE");
    await expectDbError(pay(u, "M-0001", null), "AMOUNT_OUT_OF_RANGE");
  });

  it("rejects pending/suspended/unknown payees and self payment", async () => {
    const u = await user("ada"); await topUp(u, 100000);
    await payee({ code: "M-0001", state: "pending" });
    await payee({ code: "M-0002", state: "suspended" });
    await payee({ code: "M-0003", owner: u });
    await expectDbError(pay(u, "M-0001", 10000), "PAYEE_UNAVAILABLE");
    await expectDbError(pay(u, "M-0002", 10000), "PAYEE_UNAVAILABLE");
    await expectDbError(pay(u, "M-9999", 10000), "PAYEE_UNAVAILABLE");
    await expectDbError(pay(u, "M-0003", 10000), "SELF_PAYMENT");
  });

  it("is idempotent: the same key twice debits once", async () => {
    const u = await user("ada"); await topUp(u, 100000);
    await payee({ code: "M-0001" });
    const a = await pay(u, "M-0001", 20000, { idem: "key-1-aaaaaaaaaaaaaaaa" });
    const b = await pay(u, "M-0001", 20000, { idem: "key-1-aaaaaaaaaaaaaaaa" });
    expect(b.transaction_id).toBe(a.transaction_id);
    expect(b.replay).toBe(true);
    expect(await balance("user", u)).toBe(80000);
  });

  it("does not let another user replay someone else's key", async () => {
    const u = await user("ada"); const v = await user("bola");
    await topUp(u, 100000); await topUp(v, 100000);
    await payee({ code: "M-0001" });
    await pay(u, "M-0001", 20000, { idem: "shared-key-aaaaaaaaaaaa" });
    await expectDbError(pay(v, "M-0001", 20000, { idem: "shared-key-aaaaaaaaaaaa" }), "IDEMPOTENCY_CONFLICT");
  });

  it("enforces the daily spend limit", async () => {
    const u = await user("ada"); await topUp(u, 5000000);
    await payee({ code: "M-0001" });
    for (let i = 0; i < 2; i++) await pay(u, "M-0001", 2000000);
    await pay(u, "M-0001", 1000000); // exactly the 5,000,000 cap
    await expectDbError(pay(u, "M-0001", 5000), "DAILY_LIMIT");
  });

  it("20 parallel payments with funds for exactly one: one succeeds", async () => {
    const u = await user("ada"); await topUp(u, 10000);
    await payee({ code: "M-0001" });
    const results = await Promise.allSettled(
      Array.from({ length: 20 }, () => db.tx((q) => q.query("select pay_payee($1,'M-0001',10000,null,null,$2) as r", [u, crypto.randomUUID()]))),
    );
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await balance("user", u)).toBe(0);
    await expectBooksBalance();
  });

  it("many opposite-direction payments never deadlock or leak money", async () => {
    const a = await user("a"); const b = await user("b");
    await topUp(a, 500000); await topUp(b, 500000);
    await payee({ code: "M-0001", owner: b });   // b owns shop 1 (a pays it)
    await payee({ code: "M-0002", owner: a });   // a owns shop 2 (b pays it)
    await Promise.all(Array.from({ length: 20 }, (_, i) =>
      db.tx((q) => q.query("select pay_payee($1,$2,10000,null,null,$3)", [i % 2 ? a : b, i % 2 ? "M-0001" : "M-0002", crypto.randomUUID()]))));
    await expectBooksBalance();
  });
});

describe("pay_payee (bus fare)", () => {
  it("always charges the stored fare and issues a 15 minute pass", async () => {
    const u = await user("ada"); await topUp(u, 50000);
    await payee({ kind: "transport", code: "BUS-14", fare: 10000 });
    const r = await pay(u, "BUS-14", 1); // client tries to pay 1 kobo
    expect(r).toMatchObject({ amount_kobo: 10000 });
    expect(r.trip_id).toBeTruthy();
    expect(await balance("user", u)).toBe(40000);
    const t = await db.query<{ mins: number; secret: string }>(
      "select extract(epoch from (expires_at - boarded_at))/60 as mins, pass_secret as secret from trips");
    expect(Math.round(t.rows[0].mins)).toBe(15);
    expect(t.rows[0].secret).toHaveLength(64);
    await expectBooksBalance();
  });
});

describe("charges", () => {
  it("are single use, locked to their amount, and expire", async () => {
    const u = await user("ada"); const v = await user("bola"); const owner = await user("tolu");
    await topUp(u, 500000); await topUp(v, 500000);
    const m = await payee({ code: "M-0001", owner });
    const c = await db.query<{ id: string }>(
      "insert into charges (payee_id, amount_kobo, expires_at) values ($1, 230000, now() + interval '5 minutes') returning id", [m]);
    const r = await pay(u, "M-0001", 1, { charge: c.rows[0].id });   // client amount ignored
    expect(r.amount_kobo).toBe(230000);
    await expectDbError(pay(v, "M-0001", null, { charge: c.rows[0].id }), "CHARGE_USED");

    const old = await db.query<{ id: string }>(
      "insert into charges (payee_id, amount_kobo, expires_at) values ($1, 10000, now() - interval '1 minute') returning id", [m]);
    await expectDbError(pay(v, "M-0001", null, { charge: old.rows[0].id }), "CHARGE_EXPIRED");

    const other = await payee({ code: "M-0002" });
    const wrong = await db.query<{ id: string }>(
      "insert into charges (payee_id, amount_kobo, expires_at) values ($1, 10000, now() + interval '5 minutes') returning id", [other]);
    await expectDbError(pay(v, "M-0001", null, { charge: wrong.rows[0].id }), "CHARGE_INVALID");
  });

  it("only one of two parallel payers wins", async () => {
    const u = await user("ada"); const v = await user("bola");
    await topUp(u, 100000); await topUp(v, 100000);
    const m = await payee({ code: "M-0001" });
    const c = await db.query<{ id: string }>(
      "insert into charges (payee_id, amount_kobo, expires_at) values ($1, 50000, now() + interval '5 minutes') returning id", [m]);
    const res = await Promise.allSettled([u, v].map((p) =>
      db.tx((q) => q.query("select pay_payee($1,'M-0001',null,$2,null,$3)", [p, c.rows[0].id, crypto.randomUUID()]))));
    expect(res.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(await balance("payee", m)).toBe(50000);
  });
});

describe("reverse_transaction", () => {
  it("returns money to the student once, and expires a bus pass", async () => {
    const u = await user("ada"); const admin = await user("admin"); const owner = await user("tolu");
    await topUp(u, 200000);
    await payee({ code: "M-0001", owner, feeBps: 100 });
    const r = await pay(u, "M-0001", 100000);
    await db.query("select reverse_transaction($1,$2,'wrong amount')", [r.transaction_id, admin]);
    expect(await balance("user", u)).toBe(200000);
    expect(await balance("platform", null)).toBe(0);
    await expectDbError(db.query("select reverse_transaction($1,$2,'again')", [r.transaction_id, admin]), "ALREADY_REVERSED");
    await expectBooksBalance();

    await payee({ kind: "transport", code: "BUS-1", fare: 10000 });
    const bus = await pay(u, "BUS-1", null);
    await db.query("select reverse_transaction($1,$2,'oops')", [bus.transaction_id, admin]);
    const t = await db.query<{ ok: boolean }>("select expires_at <= now() as ok from trips");
    expect(t.rows[0].ok).toBe(true);
  });

  it("refuses when the seller has already withdrawn the money", async () => {
    const u = await user("ada"); const admin = await user("admin"); const owner = await user("tolu");
    await topUp(u, 200000);
    const m = await payee({ code: "M-0001", owner });
    const r = await pay(u, "M-0001", 100000);
    await db.query("update wallets set balance_kobo = 0 where owner_id = $1", [m]); // simulate payout drift
    await expectDbError(db.query("select reverse_transaction($1,$2,'x')", [r.transaction_id, admin]), "PAYEE_INSUFFICIENT");
  });
});

describe("settlements", () => {
  async function seeded() {
    const u = await user("ada"); const admin = await user("admin"); const owner = await user("tolu");
    await topUp(u, 500000);
    const m = await payee({ code: "M-0001", owner });
    await db.query("update payees set bank_code='058', bank_name='GTBank', bank_account='0123456789', bank_account_name='Tolu', approved_at = now() - interval '2 days' where id=$1", [m]);
    await pay(u, "M-0001", 300000);
    return { m, admin };
  }

  it("holds, pays out, and keeps the books balanced", async () => {
    const { m, admin } = await seeded();
    const s = (await db.query<{ id: string }>("select request_settlement($1, 200000) as id", [m])).rows[0].id;
    const w = (await db.query<{ balance_kobo: number; held_kobo: number }>("select * from wallets where owner_id=$1", [m])).rows[0];
    expect(w).toMatchObject({ balance_kobo: 100000, held_kobo: 200000 });
    await expectBooksBalance();
    await db.query("select finish_settlement($1,'BANKREF1',$2)", [s, admin]);
    const w2 = (await db.query<{ balance_kobo: number; held_kobo: number }>("select * from wallets where owner_id=$1", [m])).rows[0];
    expect(w2).toMatchObject({ balance_kobo: 100000, held_kobo: 0 });
    await expectBooksBalance();
    await expectDbError(db.query("select finish_settlement($1,'x',$2)", [s, admin]), "SETTLEMENT_STATE");
  });

  it("releases the hold when rejected", async () => {
    const { m, admin } = await seeded();
    const s = (await db.query<{ id: string }>("select request_settlement($1, 200000) as id", [m])).rows[0].id;
    await db.query("select release_settlement($1,$2,'bad account')", [s, admin]);
    const w = (await db.query<{ balance_kobo: number; held_kobo: number }>("select * from wallets where owner_id=$1", [m])).rows[0];
    expect(w).toMatchObject({ balance_kobo: 300000, held_kobo: 0 });
    await expectBooksBalance();
  });

  it("rejects over-withdrawal, too-small amounts, missing bank and brand-new sellers", async () => {
    const { m } = await seeded();
    await expectDbError(db.query("select request_settlement($1, 999999999)", [m]), "INSUFFICIENT_FUNDS");
    await expectDbError(db.query("select request_settlement($1, 500)", [m]), "AMOUNT_OUT_OF_RANGE");
    await db.query("update payees set approved_at = now() where id=$1", [m]);
    await expectDbError(db.query("select request_settlement($1, 200000)", [m]), "SETTLEMENT_TOO_EARLY");
    await db.query("update payees set approved_at = now() - interval '2 days', bank_account = null where id=$1", [m]);
    await expectDbError(db.query("select request_settlement($1, 200000)", [m]), "BANK_REQUIRED");
  });
});

describe("integrity", () => {
  it("makes the ledger and transactions append-only", async () => {
    const u = await user("ada"); await topUp(u, 10000);
    await expectDbError(db.query("update wallet_ledger set amount_kobo = 1"), "APPEND_ONLY");
    await expectDbError(db.query("delete from wallet_ledger"), "APPEND_ONLY");
  });

  it("never allows a negative balance", async () => {
    const u = await user("ada");
    await expect(db.query("update wallets set balance_kobo = -1 where owner_id = $1", [u])).rejects.toThrow();
  });

  it("rate limiter counts per window", async () => {
    const hits: boolean[] = [];
    for (let i = 0; i < 5; i++) hits.push((await db.query<{ ok: boolean }>("select rate_hit('k', 60, 3) as ok")).rows[0].ok);
    expect(hits).toEqual([true, true, true, false, false]);
  });
});

describe("security hardening (migration 003)", () => {
  const setSetting = (k: string, v: number) => db.query("update settings set value = $2 where key = $1", [k, v]);
  async function vendorWithSales(sale = 300000) {
    const u = await user("ada"); const owner = await user("tolu"); const admin = await user("admin");
    await topUp(u, 500000);
    const m = await payee({ code: "M-0001", owner });
    await db.query("update payees set bank_code='058', bank_name='GTBank', bank_account='0123456789', bank_account_name='Tolu', approved_at = now() - interval '2 days' where id=$1", [m]);
    const r = await pay(u, "M-0001", sale);
    return { u, owner, admin, m, r };
  }

  it("holds fresh sales: not withdrawable inside the window, and a reversal still works", async () => {
    const { m, admin, r } = await vendorWithSales();
    await setSetting("sale_hold_hours", 24);
    try {
      const w = await db.query<{ w: number }>("select payee_withdrawable($1) as w", [m]);
      expect(w.rows[0].w).toBe(0);
      await expectDbError(db.query("select request_settlement($1, 100000)", [m]), "INSUFFICIENT_FUNDS");
      // the money is still there to claw back, so the admin can reverse a dubious payment
      await db.query("select reverse_transaction($1,$2,'dubious')", [r.transaction_id, admin]);
      expect((await db.query<{ w: number }>("select payee_withdrawable($1) as w", [m])).rows[0].w).toBe(0);
      await expectBooksBalance();
    } finally {
      await setSetting("sale_hold_hours", 0);
    }
  });

  it("releases funds once the hold is over", async () => {
    const { m } = await vendorWithSales();
    expect((await db.query<{ w: number }>("select payee_withdrawable($1) as w", [m])).rows[0].w).toBe(300000);
    await db.query("select request_settlement($1, 100000)", [m]);
    expect((await db.query<{ w: number }>("select payee_withdrawable($1) as w", [m])).rows[0].w).toBe(200000);
  });

  it("pauses withdrawals after a bank change, then allows them again", async () => {
    const { m } = await vendorWithSales();
    await setSetting("bank_change_hold_hours", 24);
    try {
      await db.query("update payees set bank_changed_at = now() where id = $1", [m]);
      await expectDbError(db.query("select request_settlement($1, 100000)", [m]), "BANK_CHANGED_RECENTLY");
      await db.query("update payees set bank_changed_at = now() - interval '2 days' where id = $1", [m]);
      await db.query("select request_settlement($1, 100000)", [m]);
    } finally {
      await setSetting("bank_change_hold_hours", 0);
    }
  });

  it("enforces the daily limit under concurrency (checked after the wallet lock)", async () => {
    const u = await user("ada"); await topUp(u, 100000);
    await payee({ code: "M-0001" });
    await setSetting("max_daily_spend_kobo", 15000);
    try {
      const res = await Promise.allSettled(Array.from({ length: 6 }, () =>
        db.tx((q) => q.query("select pay_payee($1,'M-0001',5000,null,null,$2)", [u, crypto.randomUUID()]))));
      expect(res.filter((r) => r.status === "fulfilled")).toHaveLength(3); // 3 x 5000 = the 15000 cap
      expect(await balance("user", u)).toBe(100000 - 15000);
    } finally {
      await setSetting("max_daily_spend_kobo", 5000000);
    }
  });

  it("a replayed key must match the payee; parallel retries of one key charge once", async () => {
    const u = await user("ada"); await topUp(u, 100000);
    await payee({ code: "M-0001" }); await payee({ code: "M-0002" });
    await pay(u, "M-0001", 10000, { idem: "key-aaaaaaaaaaaaaaaaaaaa" });
    await expectDbError(pay(u, "M-0002", 10000, { idem: "key-aaaaaaaaaaaaaaaaaaaa" }), "IDEMPOTENCY_CONFLICT");

    const key = "key-bbbbbbbbbbbbbbbbbbbb";
    const both = await Promise.all([1, 2].map(() => db.tx((q) => q.query<{ r: Record<string, unknown> }>("select pay_payee($1,'M-0001',10000,null,null,$2) as r", [u, key]))));
    expect(both[0].rows[0].r.transaction_id).toBe(both[1].rows[0].r.transaction_id);
    expect(await balance("user", u)).toBe(100000 - 20000); // 10000 earlier + 10000 once
  });

  it("makes the audit log append-only", async () => {
    await db.query("insert into audit_log (action) values ('test')");
    await expectDbError(db.query("update audit_log set action = 'x'"), "APPEND_ONLY");
    await expectDbError(db.query("delete from audit_log"), "APPEND_ONLY");
  });
});
