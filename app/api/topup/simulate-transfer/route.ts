import { ulid } from "ulid";
import { clientIp, limit, route } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { novacMode } from "@/lib/novac";
import { handleWebhook } from "@/lib/services/topup";
import { ensureVirtualAccount } from "@/lib/services/users";
import { topupInitiateSchema } from "@/lib/validation";

/** Demo-only: pretend the student sent a bank transfer to their personal account number. */
export const POST = route({ body: topupInitiateSchema }, async ({ req, db, user, body }) => {
  if (novacMode() !== "mock") throw new AppError(404, "NOT_FOUND", "Not found.");
  await limit(db, `sim-transfer:${user.id}`, 60, 10);
  const va = await ensureVirtualAccount(db, user);
  if (!va) throw new AppError(503, "NO_ACCOUNT", "Your account number isn't ready yet. Try again shortly.");
  const reference = `OPT${ulid()}`;
  await db.query("insert into mock_novac (reference, amount_kobo, status, channel, email) values ($1,$2,'successful','bank_transfer',$3)", [
    reference, body.amountKobo, user.email,
  ]);
  await handleWebhook(db, clientIp(req), {
    notify: "banktransfer",
    notifyType: "successful",
    data: { transactionReference: reference, accountNumber: va.account_number },
  });
  return { reference };
});
