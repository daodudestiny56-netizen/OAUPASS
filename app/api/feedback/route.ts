import { NextResponse } from "next/server";
import { clientIp, limit, route } from "@/lib/api";
import { getUser } from "@/lib/auth";
import { saveFeedback } from "@/lib/services/feedback";
import { feedbackSchema } from "@/lib/validation";

/** Public: testers don't need an account. Spam is held back by a honeypot and a per-IP rate limit. */
export const POST = route({ auth: "none", body: feedbackSchema }, async ({ req, db, body }) => {
  if (body.website) return NextResponse.json({ ok: true }); // bots: pretend success, store nothing
  await limit(db, `feedback:${clientIp(req)}`, 3600, 6);
  const user = await getUser();
  await saveFeedback(db, user?.id ?? null, body);
  return { ok: true };
});
