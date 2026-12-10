import { limit, route } from "@/lib/api";
import { updateBank } from "@/lib/services/merchant";
import { bankUpdateSchema } from "@/lib/validation";

export const POST = route({ body: bankUpdateSchema }, async ({ db, user, body }) => {
  await limit(db, `bank:${user.id}`, 3600, 10);
  await updateBank(db, user.id, body);
  return { ok: true };
});
