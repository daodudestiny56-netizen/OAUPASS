import { limit, route } from "@/lib/api";
import { applyMerchant } from "@/lib/services/merchant";
import { merchantApplySchema } from "@/lib/validation";

export const POST = route({ body: merchantApplySchema }, async ({ db, user, body }) => {
  await limit(db, `apply:${user.id}`, 3600, 5);
  return applyMerchant(db, user.id, body);
});
