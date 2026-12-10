import { limit, route } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { resolvePayee } from "@/lib/services/pay";

/** Resolve a scanned sticker or typed code to the payee shown on the confirm screen. */
export const GET = route({}, async ({ req, db, user }) => {
  const code = req.nextUrl.searchParams.get("code") ?? "";
  if (!code || code.length > 80) throw new AppError(400, "VALIDATION", "Missing code.");
  await limit(db, `resolve:${user.id}`, 60, 60);
  return { payee: await resolvePayee(db, code) };
});
