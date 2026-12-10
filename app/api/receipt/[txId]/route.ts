import { route } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { getReceipt, todaysCode } from "@/lib/services/pay";

export const GET = route({}, async ({ db, user, params }) => {
  if (!/^[0-9a-f-]{36}$/.test(params.txId)) throw new AppError(404, "NOT_FOUND", "Receipt not found.");
  const [receipt, code] = await Promise.all([getReceipt(db, user, params.txId), todaysCode()]);
  return { receipt, code: { colour: code.colour.name, hex: code.colour.hex, word: code.word } };
});
