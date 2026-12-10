import type { Db } from "../db";
import type { User } from "../auth";
import { env } from "../env";
import { AppError } from "../errors";
import { dailyColourAndWord, verifySticker } from "../signing";

export type PayeeView = {
  id: string;
  code: string;
  kind: "transport" | "merchant";
  name: string;
  category: string | null;
  location: string | null;
  fareKobo: number | null;
  routeName: string | null;
  isDemo: boolean;
};

type PayeeRow = {
  id: string;
  code: string;
  kind: "transport" | "merchant";
  name: string;
  category: string | null;
  location: string | null;
  fare_kobo: number | null;
  route_name: string | null;
  state: string;
  sticker_version: number;
  is_demo: boolean;
};

const PAYEE_COLS = "id, code, kind, name, category, location, fare_kobo, route_name, state, sticker_version, is_demo";

const toView = (p: PayeeRow): PayeeView => ({
  id: p.id,
  code: p.code,
  kind: p.kind,
  name: p.name,
  category: p.category,
  location: p.location,
  fareKobo: p.fare_kobo,
  routeName: p.route_name,
  isDemo: p.is_demo,
});

/** "Daniel Adeyemi" -> "Daniel A." (merchants never see more than this). */
export function shortName(full: string): string {
  const [first, ...rest] = full.trim().split(/\s+/);
  const last = rest[rest.length - 1];
  return last ? `${first} ${last[0].toUpperCase()}.` : first;
}

/**
 * Resolve a scanned sticker (signed, revocable) or a typed payee code (low-data fallback).
 * Typed codes still show the payee's name on the confirm screen, which is the human check.
 */
export async function resolvePayee(db: Db, input: string): Promise<PayeeView> {
  const raw = input.trim();
  const signed = raw.split(".").length === 3;
  let code: string;
  let version: number | null = null;
  if (signed) {
    const parsed = await verifySticker(env.stickerSecret, raw);
    if (!parsed) throw new AppError(400, "BAD_STICKER", "This isn't an OAU Pass sticker.");
    code = parsed.code;
    version = parsed.version;
  } else {
    code = raw.toUpperCase();
    if (!/^[A-Z0-9-]{2,24}$/.test(code)) throw new AppError(400, "BAD_STICKER", "That code doesn't look right.");
  }
  const r = await db.query<PayeeRow>(`select ${PAYEE_COLS} from payees where code = $1`, [code]);
  const p = r.rows[0];
  if (!p || p.state !== "active") {
    throw new AppError(404, "PAYEE_UNAVAILABLE", "This place isn't accepting OAU Pass payments right now.");
  }
  if (version !== null && version !== p.sticker_version) {
    throw new AppError(410, "STICKER_REVOKED", "This sticker has been replaced. Look for the new one.");
  }
  return toView(p);
}

export type PayInput = {
  sticker: string;
  amountKobo?: number;
  chargeId?: string;
  note?: string;
  idempotencyKey: string;
};

export type PayResult = {
  transactionId: string;
  receiptNo: string;
  amountKobo: number;
  tripId: string | null;
  replay: boolean;
};

export async function payNow(db: Db, user: User, i: PayInput): Promise<PayResult> {
  const payee = await resolvePayee(db, i.sticker);
  const r = await db.query<{ r: Record<string, unknown> }>("select pay_payee($1,$2,$3,$4,$5,$6) as r", [
    user.id,
    payee.code,
    i.amountKobo ?? null,
    i.chargeId ?? null,
    i.note ?? null,
    i.idempotencyKey,
  ]);
  const x = r.rows[0].r;
  return {
    transactionId: x.transaction_id as string,
    receiptNo: x.receipt_no as string,
    amountKobo: x.amount_kobo as number,
    tripId: (x.trip_id as string | null) ?? null,
    replay: x.replay === true,
  };
}

export async function todaysCode() {
  return dailyColourAndWord(env.dailySecret);
}

export type Receipt = {
  id: string;
  receiptNo: string;
  kind: string;
  amountKobo: number;
  feeKobo: number;
  note: string | null;
  createdAt: string;
  payee: { id: string; code: string; name: string; category: string | null; kind: string };
  payer: string;
  isPayer: boolean;
  reversed: boolean;
  tripId: string | null;
  reported: boolean;
};

export async function getReceipt(db: Db, user: User, txId: string): Promise<Receipt> {
  const r = await db.query<{
    id: string; receipt_no: string; kind: string; amount_kobo: number; fee_kobo: number; note: string | null;
    created_at: string; payer_user: string; payer_name: string; owner_id: string | null;
    payee_id: string; code: string; name: string; category: string | null; pkind: string;
    reversed: boolean; trip_id: string | null; reported: boolean;
  }>(
    `select t.id, t.receipt_no, t.kind, t.amount_kobo, t.fee_kobo, t.note, t.created_at, t.payer_user,
            pr.full_name as payer_name, p.owner_id, p.id as payee_id, p.code, p.name, p.category, p.kind as pkind,
            exists (select 1 from transactions x where x.reverses = t.id) as reversed,
            (select transaction_id from trips where transaction_id = t.id) as trip_id,
            exists (select 1 from problem_reports pr2 where pr2.transaction_id = t.id) as reported
       from transactions t
       join payees p on p.id = t.payee_id
       join profiles pr on pr.id = t.payer_user
      where t.id = $1`,
    [txId],
  );
  const t = r.rows[0];
  const allowed = t && (t.payer_user === user.id || t.owner_id === user.id || user.role === "admin");
  if (!allowed) throw new AppError(404, "NOT_FOUND", "Receipt not found.");
  return {
    id: t.id,
    receiptNo: t.receipt_no,
    kind: t.kind,
    amountKobo: t.amount_kobo,
    feeKobo: t.fee_kobo,
    note: t.note,
    createdAt: t.created_at,
    payee: { id: t.payee_id, code: t.code, name: t.name, category: t.category, kind: t.pkind },
    payer: t.payer_user === user.id ? "You" : shortName(t.payer_name),
    isPayer: t.payer_user === user.id,
    reversed: t.reversed,
    tripId: t.trip_id,
    reported: t.reported,
  };
}

export type Pass = {
  tripId: string;
  receiptNo: string;
  amountKobo: number;
  bus: { code: string; name: string; routeName: string | null; plate: string | null };
  boardedAt: string;
  expiresAt: string;
  checkedAt: string | null;
  passSecret: string;
  reversed: boolean;
};

/** Only the rider can load their own pass (the per-trip secret never leaves the owner). */
export async function getPass(db: Db, user: User, tripId: string): Promise<Pass> {
  const r = await db.query<{
    transaction_id: string; receipt_no: string; amount_kobo: number; code: string; name: string;
    route_name: string | null; plate: string | null; boarded_at: string; expires_at: string;
    checked_at: string | null; pass_secret: string; reversed: boolean;
  }>(
    `select tr.transaction_id, t.receipt_no, t.amount_kobo, p.code, p.name, p.route_name, p.plate,
            tr.boarded_at, tr.expires_at, tr.checked_at, tr.pass_secret,
            exists (select 1 from transactions x where x.reverses = t.id) as reversed
       from trips tr
       join transactions t on t.id = tr.transaction_id
       join payees p on p.id = tr.bus_id
      where tr.transaction_id = $1 and t.payer_user = $2`,
    [tripId, user.id],
  );
  const x = r.rows[0];
  if (!x) throw new AppError(404, "NOT_FOUND", "Pass not found.");
  return {
    tripId: x.transaction_id,
    receiptNo: x.receipt_no,
    amountKobo: x.amount_kobo,
    bus: { code: x.code, name: x.name, routeName: x.route_name, plate: x.plate },
    boardedAt: x.boarded_at,
    expiresAt: x.expires_at,
    checkedAt: x.checked_at,
    passSecret: x.pass_secret,
    reversed: x.reversed,
  };
}

export type ActivityItem = {
  id: string;
  type: "topup" | "fare" | "purchase" | "reversal";
  title: string;
  amountKobo: number; // signed: + money in, - money out
  at: string;
  ref: string | null;
  href: string | null;
  status?: string;
};

export async function listActivity(db: Db, userId: string, limit = 50): Promise<ActivityItem[]> {
  const [tx, pays] = await Promise.all([
    db.query<{
      id: string; kind: string; amount_kobo: number; created_at: string; receipt_no: string; name: string; trip_id: string | null;
    }>(
      `select t.id, t.kind, t.amount_kobo, t.created_at, t.receipt_no, p.name,
              (select transaction_id from trips where transaction_id = t.id) as trip_id
         from transactions t join payees p on p.id = t.payee_id
        where t.payer_user = $1 order by t.created_at desc limit $2`,
      [userId, limit],
    ),
    db.query<{ id: string; amount_kobo: number; created_at: string; reference: string; status: string; channel: string | null; source: string }>(
      `select id, amount_kobo, created_at, reference, status, channel, source from payments
        where user_id = $1 and status <> 'abandoned' order by created_at desc limit $2`,
      [userId, limit],
    ),
  ]);
  const items: ActivityItem[] = [
    ...tx.rows.map((t): ActivityItem => ({
      id: t.id,
      type: t.kind as ActivityItem["type"],
      title: t.kind === "reversal" ? `Refund · ${t.name}` : t.kind === "fare" ? `Ride · ${t.name}` : t.name,
      amountKobo: t.kind === "reversal" ? t.amount_kobo : -t.amount_kobo,
      at: t.created_at,
      ref: t.receipt_no,
      href: t.trip_id ? `/pass/${t.trip_id}` : `/receipt/${t.id}`,
    })),
    ...pays.rows.map((p): ActivityItem => ({
      id: p.id,
      type: "topup",
      title: p.source === "virtual_account" ? "Top up · bank transfer" : "Top up",
      amountKobo: p.amount_kobo,
      at: p.created_at,
      ref: p.reference,
      href: null,
      status: p.status,
    })),
  ];
  return items.sort((a, b) => +new Date(b.at) - +new Date(a.at)).slice(0, limit);
}
