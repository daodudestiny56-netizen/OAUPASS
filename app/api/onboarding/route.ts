import { route } from "@/lib/api";
import { completeOnboarding, ensureVirtualAccount } from "@/lib/services/users";
import { onboardingSchema } from "@/lib/validation";

export const POST = route({ allowUnonboarded: true, body: onboardingSchema }, async ({ db, user, body }) => {
  const updated = await completeOnboarding(db, user, body);
  await ensureVirtualAccount(db, updated); // best effort; retried on /api/me
  return { ok: true };
});
