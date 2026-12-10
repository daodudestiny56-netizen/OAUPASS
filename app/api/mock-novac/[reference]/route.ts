import { clientIp, route } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { novacMode } from "@/lib/novac";
import { handleWebhook } from "@/lib/services/topup";
import { z } from "zod";

const schema = z.object({ outcome: z.enum(["success", "fail", "abandon"]), channel: z.enum(["card", "bank_transfer", "ussd", "opay", "palmpay"]).default("card") });

/** Demo-only: completes a fake Novac checkout and fires the (fake) webhook, like Novac would. */
export const POST = route({ body: schema }, async ({ req, db, user, body, params }) => {
  if (novacMode() !== "mock") throw new AppError(404, "NOT_FOUND", "Not found.");
  const reference = params.reference;
  const own = await db.query("select 1 from payments where reference = $1 and user_id = $2", [reference, user.id]);
  if (!own.rowCount) throw new AppError(404, "NOT_FOUND", "Payment not found.");
  const status = body.outcome === "success" ? "successful" : body.outcome === "fail" ? "failed" : "abandoned";
  const r = await db.query(
    "update mock_novac set status = $2, channel = $3, completed_at = now() where reference = $1 and status = 'pending'",
    [reference, status, body.channel],
  );
  if (r.rowCount) {
    await handleWebhook(db, clientIp(req), {
      notify: "transaction",
      notifyType: status === "successful" ? "successful" : "failed",
      data: { transactionReference: reference },
    });
  }
  return { status };
});
