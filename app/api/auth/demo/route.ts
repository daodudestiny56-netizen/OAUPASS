import { route, limit, clientIp } from "@/lib/api";
import { env } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { DEMO_EMAILS } from "@/lib/seed";
import { createSession } from "@/lib/session";
import { upsertUser } from "@/lib/services/users";
import { demoLoginSchema } from "@/lib/validation";

/** Passwordless demo accounts. Disabled unless DEMO_MODE=true. */
export const POST = route({ auth: "none", body: demoLoginSchema }, async ({ req, db, body }) => {
  if (!env.demoMode) throw new AppError(404, "NOT_FOUND", "Not found.");
  await limit(db, `demo-login:${clientIp(req)}`, 60, 30);
  const user = await upsertUser(db, {
    email: DEMO_EMAILS[body.persona],
    name: `Demo ${body.persona}`,
    demo: true,
  });
  await createSession(user.id);
  return { next: user.role === "admin" ? "/admin" : body.persona === "merchant" ? "/merchant" : user.role === "checker" ? "/checker" : "/home" };
});
