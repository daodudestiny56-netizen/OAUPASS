import { route } from "@/lib/api";
import { listPayments } from "@/lib/services/admin";

export const GET = route({ auth: "admin" }, async ({ db }) => ({ payments: await listPayments(db) }));
