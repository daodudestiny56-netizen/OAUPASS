import { limit, route } from "@/lib/api";
import { initiateTopup } from "@/lib/services/topup";
import { topupInitiateSchema } from "@/lib/validation";

export const POST = route({ body: topupInitiateSchema }, async ({ db, user, body }) => {
  await limit(db, `topup:${user.id}`, 60, 10);
  return initiateTopup(db, user, body.amountKobo);
});
