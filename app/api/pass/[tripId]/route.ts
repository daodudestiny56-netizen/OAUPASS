import { route } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { getPass, todaysCode } from "@/lib/services/pay";

export const GET = route({}, async ({ db, user, params }) => {
  if (!/^[0-9a-f-]{36}$/.test(params.tripId)) throw new AppError(404, "NOT_FOUND", "Pass not found.");
  const [pass, code] = await Promise.all([getPass(db, user, params.tripId), todaysCode()]);
  return { pass, code: { colour: code.colour.name, hex: code.colour.hex, word: code.word }, now: new Date().toISOString() };
});
