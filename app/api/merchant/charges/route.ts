import { limit, route } from "@/lib/api";
import { createCharge } from "@/lib/services/merchant";
import { chargeSchema } from "@/lib/validation";

export const POST = route({ body: chargeSchema }, async ({ db, user, body }) => {
  await limit(db, `charge:${user.id}`, 60, 30);
  return createCharge(db, user.id, body);
});
