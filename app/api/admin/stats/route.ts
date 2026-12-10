import { route } from "@/lib/api";
import { getStats } from "@/lib/services/admin";

export const GET = route({ auth: "admin" }, async ({ db }) => getStats(db));
