import { route } from "@/lib/api";
import { listOwnedPayees, merchantFeed } from "@/lib/services/merchant";

/** Polled by Merchant mode every few seconds: balances, today's totals and the live payment feed. */
export const GET = route({}, async ({ db, user }) => {
  const [payees, feed] = await Promise.all([listOwnedPayees(db, user.id), merchantFeed(db, user.id)]);
  return { payees, feed, serverTime: new Date().toISOString() };
});
