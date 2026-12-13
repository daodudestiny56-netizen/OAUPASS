import type { Db } from "../db";
import type { User } from "../auth";
import { verifyRotatingCode } from "../signing";
import { shortName } from "./pay";

export type CheckVerdict =
  | { valid: true; bus: string; route: string | null; boardedAt: string; passenger: string; receiptNo: string }
  | { valid: false; reason: "FORGED" | "STALE_CODE" | "EXPIRED" | "ALREADY_CHECKED" | "REVERSED"; message: string; at?: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Verifies a pass QR (`tripId.window.code`) and marks the ride as checked, exactly once. */
export async function checkPass(db: Db, checker: User, raw: string): Promise<CheckVerdict> {
  const [tripId, win, code] = raw.trim().split(".");
  const windowNum = Number(win);
  const forged: CheckVerdict = { valid: false, reason: "FORGED", message: "Not a valid OAU Pass." };
  if (!tripId || !UUID.test(tripId) || !Number.isInteger(windowNum) || !code) return forged;

  const r = await db.query<{
    pass_secret: string; expires_at: string; checked_at: string | null; boarded_at: string; receipt_no: string;
    bus: string; route_name: string | null; full_name: string; reversed: boolean; expired: boolean;
  }>(
    `select tr.pass_secret, tr.expires_at, tr.checked_at, tr.boarded_at, t.receipt_no, p.name as bus, p.route_name,
            pr.full_name, tr.expires_at < now() as expired,
            exists (select 1 from transactions x where x.reverses = t.id) as reversed
       from trips tr join transactions t on t.id = tr.transaction_id
       join payees p on p.id = tr.bus_id join profiles pr on pr.id = t.payer_user
      where tr.transaction_id = $1`,
    [tripId],
  );
  const t = r.rows[0];
  if (!t) return forged;
  // The rotating code proves the phone is live. A screenshot's code is stale within ~a minute.
  if (!(await verifyRotatingCode(t.pass_secret, code, windowNum))) {
    return { valid: false, reason: "STALE_CODE", message: "Expired code. This may be a screenshot." };
  }
  if (t.reversed) return { valid: false, reason: "REVERSED", message: "This ride was refunded." };
  if (t.expired) return { valid: false, reason: "EXPIRED", message: "This pass has expired.", at: t.expires_at };
  // One atomic statement: a pass that was reversed or expired in the gap since the read above can no longer be marked valid.
  const marked = await db.query(
    `update trips set checked_at = now(), checked_by = $2
      where transaction_id = $1 and checked_at is null and expires_at > now()
        and not exists (select 1 from transactions x where x.reverses = trips.transaction_id)`,
    [
    tripId, checker.id,
  ]);
  if (!marked.rowCount) {
    return { valid: false, reason: "ALREADY_CHECKED", message: "Already checked.", at: t.checked_at ?? undefined };
  }
  return { valid: true, bus: t.bus, route: t.route_name, boardedAt: t.boarded_at, passenger: shortName(t.full_name), receiptNo: t.receipt_no };
}
