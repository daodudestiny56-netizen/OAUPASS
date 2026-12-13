import { ulid } from "ulid";
import type { Db } from "../db";
import type { User } from "../auth";
import { env } from "../env";
import { AppError } from "../errors";
import { formatNaira } from "../money";
import * as novac from "../novac";
import { walletBalance } from "./users";

type Payment = {
  id: string;
  user_id: string;
  reference: string;
  amount_kobo: number;
  status: string;
  flagged: boolean;
  flag_reason: string | null;
  channel: string | null;
  source: string;
  created_at: string;
};

async function setting(db: Db, key: string): Promise<number> {
  return (await db.query<{ value: number }>("select value from settings where key = $1", [key])).rows[0].value;
}

export async function initiateTopup(db: Db, user: User, amountKobo: number): Promise<{ redirectUrl: string; reference: string }> {
  const [min, max, cap, bal] = await Promise.all([
    setting(db, "min_topup_kobo"),
    setting(db, "max_topup_kobo"),
    setting(db, "max_wallet_kobo"),
    walletBalance(db, user.id),
  ]);
  if (amountKobo < min || amountKobo > max) {
    throw new AppError(400, "AMOUNT_OUT_OF_RANGE", `Top up between ${formatNaira(min)} and ${formatNaira(max)}.`);
  }
  if (bal + amountKobo > cap) {
    throw new AppError(400, "WALLET_CAP", `Your wallet can hold at most ${formatNaira(cap)}.`);
  }
  const reference = `OPX${ulid()}`; // 29 chars, unique
  await db.query("insert into payments (user_id, reference, amount_kobo) values ($1,$2,$3)", [user.id, reference, amountKobo]);
  const [firstName, ...rest] = user.full_name.split(/\s+/);
  try {
    const { redirectUrl } = await novac.initiate(db, {
      reference,
      amountKobo,
      email: user.email,
      firstName,
      lastName: rest.join(" ") || firstName,
      phone: user.phone,
      userId: user.id,
    });
    return { redirectUrl, reference };
  } catch (e) {
    await db.query("update payments set status = 'failed' where reference = $1 and status = 'pending'", [reference]);
    if (e instanceof AppError) throw e;
    console.error("[topup] initiate failed:", e);
    throw new AppError(502, "NOVAC_UNAVAILABLE", "We couldn't reach the payment provider. Please try again.");
  }
}

export type TopupResult = { status: "successful" | "pending" | "failed"; amountKobo: number; flagged: boolean };

/** Apply a Novac verification result to our payment row. Idempotent; never downgrades a success. */
export async function applyVerification(db: Db, reference: string, v: novac.Verification): Promise<TopupResult> {
  const pay = (await db.query<Payment>("select * from payments where reference = $1", [reference])).rows[0];
  if (!pay) throw new AppError(404, "PAYMENT_NOT_FOUND", "We couldn't find that payment.");

  if (v.status === "successful") {
    if (v.currency !== "NGN") {
      await flag(db, reference, `unexpected currency ${v.currency}`);
      return { status: "pending", amountKobo: pay.amount_kobo, flagged: true };
    }
    if (env.requireLiveDomain && v.domain !== "live") {
      await flag(db, reference, `payment domain is ${v.domain}, live required`);
      return { status: "pending", amountKobo: pay.amount_kobo, flagged: true };
    }
    const r = await db.query<{ s: string }>("select credit_payment($1,$2,$3,$4,$5::jsonb) as s", [
      reference,
      v.amountKobo,
      v.domain,
      v.channel,
      JSON.stringify(v.raw ?? {}),
    ]);
    return r.rows[0].s === "FLAGGED"
      ? { status: "pending", amountKobo: pay.amount_kobo, flagged: true }
      : { status: "successful", amountKobo: pay.amount_kobo, flagged: false };
  }

  if (v.status === "failed" || v.status === "abandoned") {
    // only a still-pending payment can fail; a successful one is never downgraded
    await db.query("update payments set status = $2, novac_domain = $3 where reference = $1 and status = 'pending'", [
      reference,
      v.status,
      v.domain,
    ]);
    const cur = (await db.query<{ status: string }>("select status from payments where reference = $1", [reference])).rows[0];
    return { status: cur.status === "successful" ? "successful" : "failed", amountKobo: pay.amount_kobo, flagged: pay.flagged };
  }

  if (v.status === "reversed") await flag(db, reference, "reversed at gateway after crediting");
  return { status: pay.status === "successful" ? "successful" : "pending", amountKobo: pay.amount_kobo, flagged: pay.flagged };
}

async function flag(db: Db, reference: string, reason: string) {
  await db.query("update payments set flagged = true, flag_reason = $2 where reference = $1", [reference, reason]);
}

/** Student redirected back from checkout (or polling): verify with Novac, then credit. */
export async function verifyTopup(db: Db, user: User, reference: string): Promise<TopupResult> {
  const pay = (await db.query<Payment>("select * from payments where reference = $1 and user_id = $2", [reference, user.id])).rows[0];
  if (!pay) throw new AppError(404, "PAYMENT_NOT_FOUND", "We couldn't find that payment.");
  if (pay.status === "successful") return { status: "successful", amountKobo: pay.amount_kobo, flagged: pay.flagged };
  try {
    return await applyVerification(db, reference, await novac.verify(db, reference));
  } catch (e) {
    if (e instanceof novac.NovacError) return { status: "pending", amountKobo: pay.amount_kobo, flagged: pay.flagged };
    throw e;
  }
}

// ---------------------------------------------------------------- webhooks

type NovacEvent = { reference?: string; accountNumber?: string; notify?: string; notifyType?: string };

const str = (v: unknown): string | undefined => (typeof v === "string" && v ? v : undefined);
const REF = /^[A-Za-z0-9][A-Za-z0-9_.-]{7,79}$/;
const ref = (v: unknown): string | undefined => { const r = str(v); return r && REF.test(r) && !r.includes("..") ? r : undefined; };

/** Novac webhook payloads: be tolerant about where the fields live. */
export function extractEvent(payload: unknown): NovacEvent {
  const p = (payload ?? {}) as Record<string, unknown>;
  const d = (p.data && typeof p.data === "object" ? p.data : {}) as Record<string, unknown>;
  const t = (d.transferDetail && typeof d.transferDetail === "object" ? d.transferDetail : {}) as Record<string, unknown>;
  return {
    notify: str(p.notify),
    notifyType: str(p.notifyType),
    reference: ref(d.transactionReference) ?? ref(p.transactionReference) ?? ref(d.reference) ?? ref(p.reference),
    accountNumber: str(d.accountNumber) ?? str(t.accountNumber) ?? str(p.accountNumber),
  };
}

const CREDIT_EVENTS = new Set(["transaction", "banktransfer", "wallet_funding", "virtual_account"]);

export async function handleWebhook(db: Db, ip: string, payload: unknown): Promise<void> {
  // Novac has no signature header: the source-IP allowlist plus re-verification with Novac is the security.
  // The allowlist is checked FIRST, so strangers can neither write to our database nor trigger Novac calls.
  const real = novac.novacMode() === "real";
  if (real && !env.novacWebhookIps.includes(ip)) {
    console.warn("[webhook] rejected from unexpected ip", ip);
    return;
  }
  const within = await db.query<{ ok: boolean }>("select rate_hit($1, 60, 1200) as ok", [`webhook:${ip}`]);
  if (!within.rows[0].ok) return;

  const ev = extractEvent(payload);
  const stored = await db.query<{ id: number }>(
    "insert into webhook_events (source_ip, payload, reference) values ($1,$2::jsonb,$3) returning id",
    [ip, JSON.stringify(payload ?? {}), ev.reference ?? null],
  );
  const id = stored.rows[0].id;
  const done = (error?: string) =>
    db.query("update webhook_events set processed = $2, error = $3 where id = $1", [id, !error, error ?? null]);

  if (!ev.reference || !ev.notify || !CREDIT_EVENTS.has(ev.notify)) return void (await done("ignored event"));
  // Whatever the event claims, verification with Novac below decides the outcome.
  try {
    let pay = (await db.query<Payment>("select * from payments where reference = $1", [ev.reference])).rows[0];
    if (!pay && ev.accountNumber) {
      // A transfer into a student's personal account number. The destination account must come from Novac's
      // own (verified) record: the webhook payload alone is never trusted to say whose money this is.
      const v = await novac.verify(db, ev.reference);
      if (v.status !== "successful") return void (await done("deposit not successful"));
      if (v.accountNumber && v.accountNumber !== ev.accountNumber) return void (await done("account mismatch"));
      const va = (await db.query<{ user_id: string }>("select user_id from virtual_accounts where account_number = $1", [v.accountNumber ?? ev.accountNumber])).rows[0];
      if (!va) return void (await done("unknown virtual account"));
      await db.query(
        `insert into payments (user_id, reference, amount_kobo, source, channel)
         values ($1,$2,$3,'virtual_account','bank_transfer') on conflict (reference) do nothing`,
        [va.user_id, ev.reference, v.amountKobo],
      );
      pay = (await db.query<Payment>("select * from payments where reference = $1", [ev.reference])).rows[0];
    }
    if (!pay) return void (await done("unknown reference"));
    await applyVerification(db, ev.reference, await novac.verify(db, ev.reference));
    await done();
  } catch (e) {
    console.error("[webhook] processing failed:", e);
    await done(e instanceof Error ? e.message.slice(0, 200) : "error");
  }
}
