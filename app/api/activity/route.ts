import { route } from "@/lib/api";
import { listActivity } from "@/lib/services/pay";

export const GET = route({}, async ({ db, user }) => ({ items: await listActivity(db, user.id) }));
