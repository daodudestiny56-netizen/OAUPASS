import { route } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { cancelCharge, getCharge } from "@/lib/services/merchant";

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Poll a charge's status (seller waits for "paid"). Anyone signed in with the id can see its summary. */
export const GET = route({ allowUnonboarded: true }, async ({ db, params }) => {
  if (!ID.test(params.id)) throw new AppError(404, "CHARGE_INVALID", "This payment request isn't valid.");
  return { charge: await getCharge(db, params.id) };
});

export const DELETE = route({}, async ({ db, user, params }) => {
  if (!ID.test(params.id)) throw new AppError(404, "CHARGE_INVALID", "This payment request isn't valid.");
  await cancelCharge(db, user.id, params.id);
  return { ok: true };
});
