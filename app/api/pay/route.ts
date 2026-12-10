import { limit, route } from "@/lib/api";
import { payNow } from "@/lib/services/pay";
import { paySchema } from "@/lib/validation";

/** The single payment endpoint for buses and merchants. Atomic and idempotent (see pay_payee). */
export const POST = route({ body: paySchema }, async ({ db, user, body }) => {
  await limit(db, `pay:${user.id}`, 60, 20);
  return payNow(db, user, body);
});
