// Novac Payment API client (https://developer.novacpayment.com).
// Real mode runs when NOVAC_PUBLIC_KEY + NOVAC_SECRET_KEY are set; otherwise a built-in mock
// gateway (table `mock_novac`) lets the whole app work end to end with demo credentials.
// ALL naira/kobo conversion happens here and in lib/money.ts, nowhere else.
import { ulid } from "ulid";
import type { Db } from "./db";
import { env } from "./env";
import { AppError } from "./errors";
import { fromNovacAmount, toNovacAmount } from "./money";

const BASE = "https://api.novacpayment.com/api/v1";

export type NovacMode = "real" | "mock";

export function novacMode(): NovacMode {
  if (env.novacPublicKey && env.novacSecretKey) return "real";
  if (env.demoMode || !env.isProd) return "mock";
  throw new AppError(503, "NOVAC_NOT_CONFIGURED", "Payments are not configured yet.");
}

export type VerifyStatus = "pending" | "verification_pending" | "successful" | "failed" | "abandoned" | "reversed";

export type Verification = {
  status: VerifyStatus;
  amountKobo: number;
  currency: string;
  domain: string; // "live" | "test"
  channel: string | null;
  /** The account a bank transfer was paid into, when Novac reports it. */
  accountNumber: string | null;
  raw: unknown;
};

export class NovacError extends Error {
  constructor(
    public httpStatus: number,
    public body: unknown,
  ) {
    super(`Novac request failed (${httpStatus})`);
  }
}

type Json = Record<string, unknown>;

async function call(path: string, keys: string[], init?: RequestInit): Promise<Json> {
  let last: NovacError | undefined;
  for (const key of keys) {
    const res = await fetch(`${BASE}${path}`, {
      ...init,
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", ...init?.headers },
      signal: AbortSignal.timeout(15_000),
      cache: "no-store",
    });
    const body = (await res.json().catch(() => ({}))) as Json;
    if (res.ok && body.status !== false && body.success !== false) return body;
    last = new NovacError(res.status, body);
    // A 401/403 means this endpoint wants the other key; anything else is final.
    if (res.status !== 401 && res.status !== 403) break;
  }
  throw last!;
}

const isHttps = (u: string) => { try { return new URL(u).protocol === "https:"; } catch { return false; } };
const str = (v: unknown): string | undefined => (typeof v === "string" && v ? v : undefined);
const obj = (v: unknown): Json => (v && typeof v === "object" ? (v as Json) : {});

export type InitiateInput = {
  reference: string;
  amountKobo: number;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string | null;
  userId: string;
};

export async function initiate(db: Db, i: InitiateInput): Promise<{ redirectUrl: string }> {
  if (novacMode() === "mock") {
    await db.query("insert into mock_novac (reference, amount_kobo, email) values ($1,$2,$3)", [
      i.reference,
      i.amountKobo,
      i.email,
    ]);
    return { redirectUrl: `${env.appUrl}/mock-novac/${i.reference}` };
  }
  const body = await call("/initiate", [env.novacPublicKey!, env.novacSecretKey!], {
    method: "POST",
    body: JSON.stringify({
      transactionReference: i.reference,
      amount: toNovacAmount(i.amountKobo),
      currency: "NGN",
      metaData: JSON.stringify({ userId: i.userId }), // must be a JSON *string*
      redirectUrl: `${env.appUrl}/topup/return`,
      allowedPaymentOptions: "CARD,PWBT,USSD,OPAY,PALMPAY",
      checkoutCustomerData: {
        email: i.email,
        firstName: i.firstName,
        lastName: i.lastName,
        phoneNumber: i.phone ?? undefined,
      },
      checkoutCustomizationData: {
        paymentDescription: "OAU Pass top-up",
        checkoutModalTitle: "OAU Pass",
      },
    }),
  });
  const data = obj(body.data);
  const url = str(data.paymentRedirectUrl) ?? str(data.checkoutUrl) ?? str(data.authorizationUrl);
  if (!url || !isHttps(url)) throw new AppError(502, "NOVAC_BAD_RESPONSE", "The payment provider returned an unexpected response.");
  return { redirectUrl: url };
}

export async function verify(db: Db, reference: string): Promise<Verification> {
  if (novacMode() === "mock") {
    const r = await db.query<{ status: string; amount_kobo: number; channel: string | null }>(
      "select status, amount_kobo, channel from mock_novac where reference = $1",
      [reference],
    );
    const m = r.rows[0];
    if (!m) throw new NovacError(404, { message: "Transaction not found" });
    return {
      status: m.status as VerifyStatus,
      amountKobo: m.amount_kobo,
      currency: "NGN",
      domain: "test",
      channel: m.channel,
      accountNumber: null,
      raw: { mock: true, reference },
    };
  }
  const body = await call(`/checkout/${encodeURIComponent(reference)}/verify`, [env.novacPublicKey!, env.novacSecretKey!]);
  const d = obj(body.data);
  return {
    status: (str(d.status) as VerifyStatus) ?? "pending",
    amountKobo: fromNovacAmount(Number(d.amount ?? 0)),
    currency: str(d.currency) ?? "",
    domain: str(d.domain) ?? "unknown",
    channel: str(d.channel) ?? null,
    accountNumber: str(obj(d.transferDetail).accountNumber) ?? null,
    raw: body,
  };
}

export type VirtualAccount = { accountNumber: string; bankName: string; accountName: string | null; reference: string };

export async function createVirtualAccount(
  db: Db,
  i: { userId: string; email: string; firstName: string; lastName: string },
): Promise<VirtualAccount> {
  const reference = `OPV${ulid()}`;
  if (novacMode() === "mock") {
    const digits = String(parseInt(i.userId.replace(/-/g, "").slice(0, 10), 16) % 100_000_000).padStart(8, "0");
    return { accountNumber: `99${digits}`, bankName: "Novac Demo Bank", accountName: `${i.firstName} ${i.lastName}`.toUpperCase(), reference };
  }
  void db;
  const bankCode = env.novacVaBankCode;
  if (!bankCode) {
    throw new AppError(500, "NOVAC_CONFIG", "NOVAC_VA_BANK_CODE is not set.");
  }
  const body = await call("/virtual-account", [env.novacSecretKey!, env.novacPublicKey!], {
    method: "POST",
    body: JSON.stringify({
      reference,
      accountType: "reserved",
      accountName: `${i.firstName} ${i.lastName}`.trim(),
      bankCode,
      firstName: i.firstName,
      lastName: i.lastName,
      customerEmail: i.email,
    }),
  });
  const d = obj(body.data);
  const accountNumber = str(d.accountNumber) ?? str(d.account_number);
  const bankName = str(d.bankName) ?? str(d.bank_name) ?? "Novac";
  if (!accountNumber) throw new AppError(502, "NOVAC_BAD_RESPONSE", "The payment provider returned an unexpected response.");
  return { accountNumber, bankName, accountName: str(d.accountName) ?? str(d.account_name) ?? null, reference };
}

export type TransferInput = {
  reference: string;
  amountKobo: number;
  bankCode: string;
  bankName: string;
  accountNumber: string;
  accountName: string;
  narration: string;
};

/** Payout to a bank account (settlement). Idempotent on `reference` at Novac. */
export async function transfer(t: TransferInput): Promise<{ ok: boolean; raw: unknown }> {
  if (novacMode() === "mock") return { ok: true, raw: { mock: true, reference: t.reference } };
  const body = await call("/transfers", [env.novacSecretKey!], {
    method: "POST",
    body: JSON.stringify({
      currency: "NGN",
      amount: toNovacAmount(t.amountKobo),
      bankCode: t.bankCode,
      bankName: t.bankName,
      accountNumber: t.accountNumber,
      accountName: t.accountName,
      narration: t.narration,
      reference: t.reference,
    }),
  });
  return { ok: body.success === true || body.status === true, raw: body };
}
