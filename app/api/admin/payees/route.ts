import { route } from "@/lib/api";
import { createPayee, listPayees, updatePayee } from "@/lib/services/admin";
import { adminPayeeSchema, adminPayeeUpdateSchema } from "@/lib/validation";

export const GET = route({ auth: "admin" }, async ({ db }) => ({ payees: await listPayees(db) }));

export const POST = route({ auth: "admin", body: adminPayeeSchema }, async ({ db, user, body }) => createPayee(db, user, body));

export const PATCH = route({ auth: "admin", body: adminPayeeUpdateSchema }, async ({ db, user, body }) => {
  await updatePayee(db, user, body);
  return { ok: true };
});
