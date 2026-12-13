import type { Db } from "../db";
import { env } from "../env";
import { AppError } from "../errors";
import { BANKS } from "../banks";
import { shortName } from "./pay";

const DAY_START = "(date_trunc('day', now() at time zone 'Africa/Lagos') at time zone 'Africa/Lagos')";

function bankNameFor(code: string): string {
  const b = BANKS.find((x) => x.code === code);
  if (!b) throw new AppError(400, "VALIDATION", "Choose your bank from the list.");
  return b.name;
}

export type OwnedPayee = {
  id: string;
  code: string;
  name: string;
  category: string | null;
  location: string | null;
  state: "pending" | "active" | "suspended";
  balanceKobo: number;
  /** What can be withdrawn now: the balance minus recent sales still inside the hold window. */
  withdrawableKobo: number;
  heldKobo: number;
  bankName: string | null;
  bankAccount: string | null;
  bankAccountName: string | null;
  bankCode: string | null;
  approvedAt: string | null;
  todayKobo: number;
  todayCount: number;
};

export async function listOwnedPayees(db: Db, userId: string): Promise<OwnedPayee[]> {
  const r = await db.query<{
    id: string; code: string; name: string; category: string | null; location: string | null; state: OwnedPayee["state"];
    balance_kobo: number; held_kobo: number; withdrawable_kobo: number; bank_name: string | null; bank_account: string | null;
    bank_account_name: string | null; bank_code: string | null; approved_at: string | null;
    today_kobo: number; today_count: number;
  }>(
    `select p.id, p.code, p.name, p.category, p.location, p.state, w.balance_kobo, w.held_kobo, payee_withdrawable(p.id) as withdrawable_kobo,
            p.bank_name, p.bank_account, p.bank_account_name, p.bank_code, p.approved_at,
            coalesce((select sum(case when t.kind = 'reversal' then -(t.amount_kobo - t.fee_kobo) else t.amount_kobo - t.fee_kobo end)
                        from transactions t where t.payee_id = p.id and t.created_at >= ${DAY_START}), 0) as today_kobo,
            (select count(*) from transactions t where t.payee_id = p.id and t.kind <> 'reversal' and t.created_at >= ${DAY_START}) as today_count
       from payees p join wallets w on w.id = p.wallet_id
      where p.owner_id = $1 order by p.created_at`,
    [userId],
  );
  return r.rows.map((p) => ({
    id: p.id, code: p.code, name: p.name, category: p.category, location: p.location, state: p.state,
    balanceKobo: p.balance_kobo, withdrawableKobo: p.withdrawable_kobo, heldKobo: p.held_kobo, bankName: p.bank_name, bankAccount: p.bank_account,
    bankAccountName: p.bank_account_name, bankCode: p.bank_code, approvedAt: p.approved_at,
    todayKobo: p.today_kobo, todayCount: p.today_count,
  }));
}

export async function requireOwnedPayee(db: Db, userId: string, payeeId: string) {
  const r = await db.query<{ id: string; kind: string; state: string; code: string; name: string }>(
    "select id, kind, state, code, name from payees where id = $1 and owner_id = $2",
    [payeeId, userId],
  );
  if (!r.rows[0]) throw new AppError(404, "NOT_FOUND", "Shop not found.");
  return r.rows[0];
}

export type FeedItem = {
  seq: number;
  id: string;
  kind: string;
  amountKobo: number;
  netKobo: number;
  note: string | null;
  receiptNo: string;
  at: string;
  payer: string;
  shop: string;
};

export async function merchantFeed(db: Db, userId: string): Promise<FeedItem[]> {
  const r = await db.query<{
    seq: number; id: string; kind: string; amount_kobo: number; fee_kobo: number; note: string | null;
    receipt_no: string; created_at: string; full_name: string; shop: string;
  }>(
    `select t.seq, t.id, t.kind, t.amount_kobo, t.fee_kobo, t.note, t.receipt_no, t.created_at, pr.full_name, p.name as shop
       from transactions t
       join payees p on p.id = t.payee_id
       join profiles pr on pr.id = t.payer_user
      where p.owner_id = $1
      order by t.seq desc limit 40`,
    [userId],
  );
  return r.rows.map((t) => ({
    seq: t.seq,
    id: t.id,
    kind: t.kind,
    amountKobo: t.amount_kobo,
    netKobo: t.amount_kobo - t.fee_kobo,
    note: t.note,
    receiptNo: t.receipt_no,
    at: t.created_at,
    payer: shortName(t.full_name),
    shop: t.shop,
  }));
}

export async function createCharge(db: Db, userId: string, i: { payeeId: string; amountKobo: number; note?: string }) {
  const p = await requireOwnedPayee(db, userId, i.payeeId);
  if (p.kind !== "merchant" || p.state !== "active") {
    throw new AppError(403, "PAYEE_UNAVAILABLE", "This shop can't create payment requests yet.");
  }
  const max = (await db.query<{ value: number }>("select value from settings where key = 'max_tx_kobo'")).rows[0].value;
  const min = (await db.query<{ value: number }>("select value from settings where key = 'min_tx_kobo'")).rows[0].value;
  if (i.amountKobo < min || i.amountKobo > max) throw new AppError(400, "AMOUNT_OUT_OF_RANGE", "That amount is outside the allowed range.");
  const r = await db.query<{ id: string; expires_at: string }>(
    `insert into charges (payee_id, amount_kobo, note, expires_at)
     values ($1,$2,$3, now() + interval '5 minutes') returning id, expires_at`,
    [i.payeeId, i.amountKobo, i.note || null],
  );
  return { id: r.rows[0].id, expiresAt: r.rows[0].expires_at, url: `${env.appUrl}/c/${r.rows[0].id}` };
}

export type ChargeView = {
  id: string;
  status: "open" | "paid" | "cancelled" | "expired";
  amountKobo: number;
  note: string | null;
  expiresAt: string;
  payee: { code: string; name: string; category: string | null; location: string | null };
};

export async function getCharge(db: Db, chargeId: string): Promise<ChargeView> {
  const r = await db.query<{
    id: string; status: string; amount_kobo: number; note: string | null; expires_at: string; expired: boolean;
    code: string; name: string; category: string | null; location: string | null;
  }>(
    `select c.id, c.status, c.amount_kobo, c.note, c.expires_at, c.expires_at < now() as expired,
            p.code, p.name, p.category, p.location
       from charges c join payees p on p.id = c.payee_id where c.id = $1`,
    [chargeId],
  );
  const c = r.rows[0];
  if (!c) throw new AppError(404, "CHARGE_INVALID", "This payment request isn't valid.");
  const status = c.status === "open" && c.expired ? "expired" : (c.status as ChargeView["status"]);
  return {
    id: c.id, status, amountKobo: c.amount_kobo, note: c.note, expiresAt: c.expires_at,
    payee: { code: c.code, name: c.name, category: c.category, location: c.location },
  };
}

export async function cancelCharge(db: Db, userId: string, chargeId: string) {
  const r = await db.query(
    `update charges set status = 'cancelled'
      where id = $1 and status = 'open' and payee_id in (select id from payees where owner_id = $2)`,
    [chargeId, userId],
  );
  if (!r.rowCount) throw new AppError(404, "NOT_FOUND", "That payment request can't be cancelled.");
}

export async function applyMerchant(
  db: Db,
  userId: string,
  i: { name: string; category: string; location: string; bankCode: string; bankName: string; bankAccount: string; bankAccountName: string },
) {
  const count = (await db.query<{ n: number }>("select count(*) as n from payees where owner_id = $1", [userId])).rows[0].n;
  if (count >= 3) throw new AppError(400, "TOO_MANY_SHOPS", "You can register up to 3 shops.");
  return db.tx(async (q) => {
    const code = (await q.query<{ c: string }>("select 'M-' || lpad(nextval('merchant_code_seq')::text, 4, '0') as c")).rows[0].c;
    const id = (
      await q.query<{ id: string }>("select create_payee('merchant',$1,$2,$3,$4,$5,null,null,null,'pending',false) as id", [
        code, i.name, i.category, i.location, userId,
      ])
    ).rows[0].id;
    await q.query(
      "update payees set bank_code=$2, bank_name=$3, bank_account=$4, bank_account_name=$5 where id=$1",
      [id, i.bankCode, bankNameFor(i.bankCode), i.bankAccount, i.bankAccountName],
    );
    return { id, code };
  });
}

export async function updateBank(
  db: Db,
  userId: string,
  i: { payeeId: string; bankCode: string; bankName: string; bankAccount: string; bankAccountName: string },
) {
  await requireOwnedPayee(db, userId, i.payeeId);
  // withdrawals pause for a while after any change (see request_settlement), so a hijacked session cannot redirect a payout
  await db.query(
    "update payees set bank_code=$2, bank_name=$3, bank_account=$4, bank_account_name=$5, bank_changed_at=now() where id=$1",
    [i.payeeId, i.bankCode, bankNameFor(i.bankCode), i.bankAccount, i.bankAccountName],
  );
}

export async function requestSettlement(db: Db, userId: string, i: { payeeId: string; amountKobo: number }) {
  await requireOwnedPayee(db, userId, i.payeeId);
  const r = await db.query<{ id: string }>("select request_settlement($1,$2) as id", [i.payeeId, i.amountKobo]);
  return r.rows[0].id;
}

export type SettlementRow = {
  id: string;
  payeeName: string;
  amountKobo: number;
  status: string;
  transferRef: string | null;
  rejectReason: string | null;
  requestedAt: string;
  paidAt: string | null;
  bank: { bank_name?: string; account_number?: string; account_name?: string };
};

export async function listSettlements(db: Db, opts: { ownerId?: string; status?: string[] }): Promise<SettlementRow[]> {
  const where: string[] = [];
  const params: unknown[] = [];
  if (opts.ownerId) { params.push(opts.ownerId); where.push(`p.owner_id = $${params.length}`); }
  if (opts.status) { params.push(opts.status); where.push(`s.status = any($${params.length})`); }
  const r = await db.query<{
    id: string; name: string; amount_kobo: number; status: string; transfer_ref: string | null;
    reject_reason: string | null; requested_at: string; paid_at: string | null; bank_snapshot: SettlementRow["bank"];
  }>(
    `select s.id, p.name, s.amount_kobo, s.status, s.transfer_ref, s.reject_reason, s.requested_at, s.paid_at, s.bank_snapshot
       from settlements s join payees p on p.id = s.payee_id
      ${where.length ? "where " + where.join(" and ") : ""}
      order by s.requested_at desc limit 100`,
    params,
  );
  return r.rows.map((s) => ({
    id: s.id, payeeName: s.name, amountKobo: s.amount_kobo, status: s.status, transferRef: s.transfer_ref,
    rejectReason: s.reject_reason, requestedAt: s.requested_at, paidAt: s.paid_at, bank: s.bank_snapshot,
  }));
}

export type SalesSummary = {
  days: { day: string; kobo: number; count: number }[];
  items: { id: string; kind: string; amountKobo: number; feeKobo: number; note: string | null; receiptNo: string; at: string; payer: string; shop: string }[];
};

export async function salesSummary(db: Db, userId: string, days = 7): Promise<SalesSummary> {
  const [d, items] = await Promise.all([
    db.query<{ day: string; kobo: number; n: number }>(
      `select to_char(t.created_at at time zone 'Africa/Lagos', 'YYYY-MM-DD') as day,
              sum(case when t.kind = 'reversal' then -(t.amount_kobo - t.fee_kobo) else t.amount_kobo - t.fee_kobo end) as kobo,
              count(*) filter (where t.kind <> 'reversal') as n
         from transactions t join payees p on p.id = t.payee_id
        where p.owner_id = $1 and t.created_at >= now() - make_interval(days => $2)
        group by 1 order by 1 desc`,
      [userId, days],
    ),
    db.query<{
      id: string; kind: string; amount_kobo: number; fee_kobo: number; note: string | null; receipt_no: string;
      created_at: string; full_name: string; shop: string;
    }>(
      `select t.id, t.kind, t.amount_kobo, t.fee_kobo, t.note, t.receipt_no, t.created_at, pr.full_name, p.name as shop
         from transactions t join payees p on p.id = t.payee_id join profiles pr on pr.id = t.payer_user
        where p.owner_id = $1 and t.created_at >= now() - make_interval(days => $2)
        order by t.seq desc limit 500`,
      [userId, days],
    ),
  ]);
  return {
    days: d.rows.map((x) => ({ day: x.day, kobo: x.kobo, count: x.n })),
    items: items.rows.map((t) => ({
      id: t.id, kind: t.kind, amountKobo: t.amount_kobo, feeKobo: t.fee_kobo, note: t.note, receiptNo: t.receipt_no,
      at: t.created_at, payer: shortName(t.full_name), shop: t.shop,
    })),
  };
}
