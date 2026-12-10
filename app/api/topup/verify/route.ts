import { limit, route } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { verifyTopup } from "@/lib/services/topup";

/** Never trust the redirect's ?status=. We verify with Novac server-side, then credit once. */
export const GET = route({}, async ({ req, db, user }) => {
  const reference = req.nextUrl.searchParams.get("reference") ?? "";
  if (!/^[A-Za-z0-9]{16,50}$/.test(reference)) throw new AppError(400, "VALIDATION", "Invalid payment reference.");
  await limit(db, `verify:${user.id}`, 60, 40);
  return verifyTopup(db, user, reference);
});
