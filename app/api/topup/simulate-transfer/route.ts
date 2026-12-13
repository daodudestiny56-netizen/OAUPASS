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
  const range = (await db.query<{ key: string; value: number }>("select key, value from settings where key in ('min_topup_kobo','max_topup_kobo')")).rows;
  const min = range.find((r) => r.key === "min_topup_kobo")?.value ?? 0, max = range.find((r) => r.key === "max_topup_kobo")?.value ?? 0;
  if (body.amountKobo < min || body.amountKobo > max) throw new AppError(400, "AMOUNT_OUT_OF_RANGE", "That amount is outside the allowed range.");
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
