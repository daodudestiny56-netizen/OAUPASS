import { ulid } from "ulid";
import type { Db } from "../db";
import type { User } from "../auth";
import { AppError } from "../errors";
import * as novac from "../novac";
import { shortName, todaysCode } from "./pay";

const DAY_START = "(date_trunc('day', now() at time zone 'Africa/Lagos') at time zone 'Africa/Lagos')";

export type Stats = {
  today: { tripsCount: number; tripsKobo: number; salesCount: number; salesKobo: number; topupKobo: number; students: number };
  perHour: { hour: number; count: number }[];
  topPayees: { name: string; code: string; kind: string; kobo: number; count: number }[];
  latest: { id: string; kind: string; name: string; amountKobo: number; at: string; payer: string; receiptNo: string }[];
  payments: { reference: string; amountKobo: number; status: string; channel: string | null; domain: string | null; flagged: boolean; at: string; who: string }[];
  code: { colour: string; hex: string; word: string; date: string };
  books: { ok: boolean; topupsKobo: number; settledKobo: number; walletsKobo: number; ledgerKobo: number; unbalanced: number; mismatches: number };
  pending: { settlements: number; reports: number; merchants: number };
};

export async function getStats(db: Db): Promise<Stats> {
  const [t, h, top, latest, pays, rec, pend, code] = await Promise.all([
    db.query<{ trips_n: number; trips_k: number; sales_n: number; sales_k: number; topup_k: number; students: number }>(
      `select
         count(*) filter (where t.kind = 'fare') as trips_n,
         coalesce(sum(t.amount_kobo) filter (where t.kind = 'fare'), 0) as trips_k,
         count(*) filter (where t.kind = 'purchase') as sales_n,
         coalesce(sum(t.amount_kobo) filter (where t.kind = 'purchase'), 0) as sales_k,
         (select coalesce(sum(amount_kobo), 0) from payments where status = 'successful' and verified_at >= ${DAY_START}) as topup_k,
         count(distinct t.payer_user) as students
       from transactions t where t.created_at >= ${DAY_START} and t.kind <> 'reversal'`,
    ),
    db.query<{ hour: number; n: number }>(
      `select extract(hour from created_at at time zone 'Africa/Lagos')::int as hour, count(*) as n
         from transactions where created_at >= ${DAY_START} and kind <> 'reversal' group by 1 order by 1`,
    ),
    db.query<{ name: string; code: string; kind: string; kobo: number; n: number }>(
      `select p.name, p.code, p.kind, sum(t.amount_kobo) as kobo, count(*) as n
         from transactions t join payees p on p.id = t.payee_id
        where t.created_at >= ${DAY_START} and t.kind <> 'reversal'
        group by p.id order by kobo desc limit 6`,
    ),
    db.query<{ id: string; kind: string; name: string; amount_kobo: number; created_at: string; full_name: string; receipt_no: string }>(
      `select t.id, t.kind, p.name, t.amount_kobo, t.created_at, pr.full_name, t.receipt_no
         from transactions t join payees p on p.id = t.payee_id join profiles pr on pr.id = t.payer_user
        order by t.seq desc limit 12`,
    ),
    db.query<{ reference: string; amount_kobo: number; status: string; channel: string | null; novac_domain: string | null; flagged: boolean; created_at: string; full_name: string }>(
      `select pa.reference, pa.amount_kobo, pa.status, pa.channel, pa.novac_domain, pa.flagged, pa.created_at, pr.full_name
         from payments pa join profiles pr on pr.id = pa.user_id order by pa.created_at desc limit 8`,
    ),
    db.query<{ topups_kobo: number; settled_kobo: number; wallets_kobo: number; ledger_kobo: number; unbalanced_transactions: number; wallet_mismatches: number }>(
      "select * from reconcile",
    ),
    db.query<{ s: number; r: number; m: number }>(
      `select (select count(*) from settlements where status in ('requested','processing')) as s,
              (select count(*) from problem_reports where status = 'open') as r,
              (select count(*) from payees where state = 'pending') as m`,
    ),
    todaysCode(),
  ]);
  const a = t.rows[0];
  const r = rec.rows[0];
  const perHour = Array.from({ length: 24 }, (_, hour) => ({ hour, count: h.rows.find((x) => x.hour === hour)?.n ?? 0 }));
  return {
    today: { tripsCount: a.trips_n, tripsKobo: a.trips_k, salesCount: a.sales_n, salesKobo: a.sales_k, topupKobo: a.topup_k, students: a.students },
    perHour,
    topPayees: top.rows.map((x) => ({ name: x.name, code: x.code, kind: x.kind, kobo: x.kobo, count: x.n })),
    latest: latest.rows.map((x) => ({ id: x.id, kind: x.kind, name: x.name, amountKobo: x.amount_kobo, at: x.created_at, payer: shortName(x.full_name), receiptNo: x.receipt_no })),
    payments: pays.rows.map((x) => ({ reference: x.reference, amountKobo: x.amount_kobo, status: x.status, channel: x.channel, domain: x.novac_domain, flagged: x.flagged, at: x.created_at, who: shortName(x.full_name) })),
    code: { colour: code.colour.name, hex: code.colour.hex, word: code.word, date: code.date },
    books: {
      ok: r.wallets_kobo === r.topups_kobo - r.settled_kobo && r.ledger_kobo === r.wallets_kobo && r.unbalanced_transactions === 0 && r.wallet_mismatches === 0,
      topupsKobo: r.topups_kobo, settledKobo: r.settled_kobo, walletsKobo: r.wallets_kobo, ledgerKobo: r.ledger_kobo,
      unbalanced: r.unbalanced_transactions, mismatches: r.wallet_mismatches,
    },
    pending: { settlements: pend.rows[0].s, reports: pend.rows[0].r, merchants: pend.rows[0].m },
  };
}

export type AdminPayee = {
  id: string; code: string; kind: string; name: string; category: string | null; location: string | null;
  state: string; fareKobo: number | null; feeBps: number; routeName: string | null; owner: string | null;
  balanceKobo: number; stickerVersion: number; isDemo: boolean; createdAt: string;
};

export async function listPayees(db: Db): Promise<AdminPayee[]> {
  const r = await db.query<{
    id: string; code: string; kind: string; name: string; category: string | null; location: string | null; state: string;
    fare_kobo: number | null; fee_bps: number; route_name: string | null; owner: string | null; balance_kobo: number;
    sticker_version: number; is_demo: boolean; created_at: string;
  }>(
    `select p.id, p.code, p.kind, p.name, p.category, p.location, p.state, p.fare_kobo, p.fee_bps, p.route_name,
            o.email as owner, w.balance_kobo, p.sticker_version, p.is_demo, p.created_at
       from payees p join wallets w on w.id = p.wallet_id left join profiles o on o.id = p.owner_id
      order by (p.state = 'pending') desc, p.kind, p.code`,
  );
  return r.rows.map((p) => ({
    id: p.id, code: p.code, kind: p.kind, name: p.name, category: p.category, location: p.location, state: p.state,
    fareKobo: p.fare_kobo, feeBps: p.fee_bps, routeName: p.route_name, owner: p.owner, balanceKobo: p.balance_kobo,
    stickerVersion: p.sticker_version, isDemo: p.is_demo, createdAt: p.created_at,
  }));
}

export async function createPayee(
  db: Db,
  admin: User,
  i: { kind: "transport" | "merchant"; code: string; name: string; category?: string; location?: string; fareKobo?: number;
       routeName?: string; plate?: string; ownerEmail?: string; feeBps?: number; isDemo?: boolean; state: string },
) {
  if (i.kind === "transport" && !i.fareKobo) throw new AppError(400, "VALIDATION", "Buses need a fare.");
  let ownerId: string | null = null;
  if (i.ownerEmail) {
    const o = await db.query<{ id: string }>("select id from profiles where email = $1", [i.ownerEmail.toLowerCase()]);
    if (!o.rows[0]) throw new AppError(404, "NOT_FOUND", "That owner hasn't signed in to OAU Pass yet.");
    ownerId = o.rows[0].id;
  }
  const exists = await db.query("select 1 from payees where code = $1", [i.code.toUpperCase()]);
  if (exists.rowCount) throw new AppError(409, "CODE_TAKEN", "That code is already in use.");
  const r = await db.query<{ id: string }>("select create_payee($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) as id", [
    i.kind, i.code.toUpperCase(), i.name, i.category ?? null, i.location ?? null, ownerId,
    i.kind === "transport" ? i.fareKobo : null, i.routeName ?? null, i.plate ?? null, i.state, i.isDemo ?? false,
  ]);
  if (i.feeBps) await db.query("update payees set fee_bps = $2 where id = $1", [r.rows[0].id, i.feeBps]);
  await audit(db, admin.id, "create_payee", r.rows[0].id, { code: i.code });
  return { id: r.rows[0].id };
}

export async function updatePayee(
  db: Db,
  admin: User,
  i: { payeeId: string; action: string; feeBps?: number; fareKobo?: number },
) {
  const q = (sql: string, p: unknown[]) => db.query(sql, p);
  switch (i.action) {
    case "approve":
      await q("update payees set state='active', approved_at = coalesce(approved_at, now()) where id=$1", [i.payeeId]);
      break;
    case "reactivate":
      await q("update payees set state='active' where id=$1 and state='suspended'", [i.payeeId]);
      break;
    case "suspend":
      await q("update payees set state='suspended' where id=$1", [i.payeeId]);
      break;
    case "rotate_sticker":
      await q("update payees set sticker_version = sticker_version + 1 where id=$1", [i.payeeId]);
      break;
    case "set_fee":
      await q("update payees set fee_bps=$2 where id=$1", [i.payeeId, i.feeBps ?? 0]);
      break;
    case "set_fare":
      if (!i.fareKobo) throw new AppError(400, "VALIDATION", "Enter a fare.");
      await q("update payees set fare_kobo=$2 where id=$1 and kind='transport'", [i.payeeId, i.fareKobo]);
      break;
  }
  await audit(db, admin.id, `payee_${i.action}`, i.payeeId, {});
}

export async function listReports(db: Db) {
  const r = await db.query<{
    id: number; transaction_id: string; reason: string; status: string; created_at: string;
    full_name: string; receipt_no: string; amount_kobo: number; shop: string; reversed: boolean;
  }>(
    `select pr.id, pr.transaction_id, pr.reason, pr.status, pr.created_at, u.full_name, t.receipt_no, t.amount_kobo, p.name as shop,
            exists (select 1 from transactions x where x.reverses = t.id) as reversed
       from problem_reports pr join transactions t on t.id = pr.transaction_id
       join payees p on p.id = t.payee_id join profiles u on u.id = pr.reporter
      order by (pr.status = 'open') desc, pr.created_at desc limit 100`,
  );
  return r.rows.map((x) => ({
    id: x.id, transactionId: x.transaction_id, reason: x.reason, status: x.status, at: x.created_at,
    reporter: shortName(x.full_name), receiptNo: x.receipt_no, amountKobo: x.amount_kobo, shop: x.shop, reversed: x.reversed,
  }));
}

export async function listPayments(db: Db, limit = 100) {
  const r = await db.query<{
    reference: string; amount_kobo: number; status: string; channel: string | null; novac_domain: string | null;
    flagged: boolean; flag_reason: string | null; source: string; created_at: string; full_name: string; email: string;
  }>(
    `select pa.reference, pa.amount_kobo, pa.status, pa.channel, pa.novac_domain, pa.flagged, pa.flag_reason, pa.source,
            pa.created_at, pr.full_name, pr.email
       from payments pa join profiles pr on pr.id = pa.user_id order by pa.created_at desc limit $1`,
    [limit],
  );
  return r.rows.map((x) => ({
    reference: x.reference, amountKobo: x.amount_kobo, status: x.status, channel: x.channel, domain: x.novac_domain,
    flagged: x.flagged, flagReason: x.flag_reason, source: x.source, at: x.created_at, name: x.full_name, email: x.email,
  }));
}

export async function setRole(db: Db, admin: User, email: string, role: string) {
  if (email.toLowerCase() === admin.email && role !== "admin") {
    throw new AppError(400, "VALIDATION", "You can't remove your own admin access.");
  }
  const r = await db.query("update profiles set role = $2 where email = $1", [email.toLowerCase(), role]);
  if (!r.rowCount) throw new AppError(404, "NOT_FOUND", "No user with that email has signed in yet.");
  await audit(db, admin.id, "set_role", email, { role });
}

export async function reverse(db: Db, admin: User, transactionId: string, reason: string) {
  await db.query("select reverse_transaction($1,$2,$3)", [transactionId, admin.id, reason]);
}

export async function resolveReport(db: Db, admin: User, reportId: number, action: "resolve" | "reject") {
  await db.query("update problem_reports set status = $2 where id = $1 and status = 'open'", [
    reportId,
    action === "resolve" ? "resolved" : "rejected",
  ]);
  await audit(db, admin.id, `report_${action}`, String(reportId), {});
}

/**
 * Send a settlement through Novac transfers. Novac accepting the request does not prove the money reached
 * the bank, so it stays 'processing' until an admin confirms it and marks it paid (or rejects it).
 */
export async function sendSettlement(db: Db, admin: User, settlementId: string) {
  const ref = `OPS${ulid()}`;
  await db.query("select start_settlement($1,$2)", [settlementId, ref]);
  const s = (
    await db.query<{ amount_kobo: number; bank_snapshot: { bank_code: string; bank_name: string; account_number: string; account_name: string } }>(
      "select amount_kobo, bank_snapshot from settlements where id = $1",
      [settlementId],
    )
  ).rows[0];
  try {
    const res = await novac.transfer({
      reference: ref,
      amountKobo: s.amount_kobo,
      bankCode: s.bank_snapshot.bank_code,
      bankName: s.bank_snapshot.bank_name,
      accountNumber: s.bank_snapshot.account_number,
      accountName: s.bank_snapshot.account_name,
      narration: "OAU Pass settlement",
    });
    if (!res.ok) throw new Error("transfer not accepted");
    await audit(db, admin.id, "settlement_sent", settlementId, { ref, amount_kobo: s.amount_kobo });
    return { status: "processing" as const, reference: ref };
  } catch (e) {
    // Leave it 'processing': the reference is stored so it can be checked at Novac, then marked paid or rejected.
    console.error("[settlement] transfer failed:", e);
    throw new AppError(502, "TRANSFER_FAILED", "The bank transfer didn't go through. Check it in the Novac dashboard, then mark it paid or reject it.");
  }
}

export async function markSettlementPaid(db: Db, admin: User, settlementId: string, ref?: string) {
  await db.query("select finish_settlement($1,$2,$3)", [settlementId, ref ?? null, admin.id]);
}

export async function rejectSettlement(db: Db, admin: User, settlementId: string, reason: string, confirmFailed = false) {
  const cur = (await db.query<{ status: string }>("select status from settlements where id = $1", [settlementId])).rows[0];
  // A "processing" payout may already have reached the seller. Releasing the funds then would let them be withdrawn twice.
  if (cur?.status === "processing" && !confirmFailed) {
    throw new AppError(409, "TRANSFER_UNCONFIRMED", "This payout may already have been sent. Check the transfer in the Novac dashboard, and only reject it if it FAILED.");
  }
  await db.query("select release_settlement($1,$2,$3)", [settlementId, admin.id, reason || "Rejected by admin"]);
}

async function audit(db: Db, actor: string, action: string, target: string, detail: object) {
  await db.query("insert into audit_log (actor, action, target, detail) values ($1,$2,$3,$4::jsonb)", [
    actor, action, target, JSON.stringify(detail),
  ]);
}
