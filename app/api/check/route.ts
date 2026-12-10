import { limit, route } from "@/lib/api";
import { checkPass } from "@/lib/services/check";
import { checkSchema } from "@/lib/validation";

export const POST = route({ auth: "checker", body: checkSchema }, async ({ db, user, body }) => {
  await limit(db, `check:${user.id}`, 60, 120);
  return checkPass(db, user, body.code);
});
