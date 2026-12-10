import { limit, route } from "@/lib/api";
import { listSettlements, requestSettlement } from "@/lib/services/merchant";
import { settlementRequestSchema } from "@/lib/validation";

export const GET = route({}, async ({ db, user }) => ({ settlements: await listSettlements(db, { ownerId: user.id }) }));

export const POST = route({ body: settlementRequestSchema }, async ({ db, user, body }) => {
  await limit(db, `settle:${user.id}`, 3600, 10);
  return { id: await requestSettlement(db, user.id, body) };
});
