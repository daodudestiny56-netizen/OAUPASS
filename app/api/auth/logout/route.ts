import { route } from "@/lib/api";
import { clearSession } from "@/lib/session";

export const POST = route({ auth: "none" }, async () => {
  await clearSession();
  return { ok: true };
});
