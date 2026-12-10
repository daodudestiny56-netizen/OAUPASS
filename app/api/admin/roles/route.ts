import { route } from "@/lib/api";
import { setRole } from "@/lib/services/admin";
import { adminRoleSchema } from "@/lib/validation";

/** Promote a signed-in user to checker/admin (or demote back to student). */
export const POST = route({ auth: "admin", body: adminRoleSchema }, async ({ db, user, body }) => {
  await setRole(db, user, body.email, body.role);
  return { ok: true };
});
