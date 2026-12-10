import { limit, route } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { reportSchema } from "@/lib/validation";

export const POST = route({ body: reportSchema }, async ({ db, user, body }) => {
  await limit(db, `report:${user.id}`, 3600, 10);
  const own = await db.query("select 1 from transactions where id = $1 and payer_user = $2", [body.transactionId, user.id]);
  if (!own.rowCount) throw new AppError(404, "NOT_FOUND", "Transaction not found.");
  await db.query("insert into problem_reports (transaction_id, reporter, reason) values ($1,$2,$3)", [
    body.transactionId, user.id, body.reason,
  ]);
  return { ok: true };
});
