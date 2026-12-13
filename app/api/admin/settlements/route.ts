import { route } from "@/lib/api";
import { markSettlementPaid, rejectSettlement, sendSettlement } from "@/lib/services/admin";
import { listSettlements } from "@/lib/services/merchant";
import { adminSettlementSchema } from "@/lib/validation";

export const GET = route({ auth: "admin" }, async ({ db }) => ({ settlements: await listSettlements(db, {}) }));

export const POST = route({ auth: "admin", body: adminSettlementSchema }, async ({ db, user, body }) => {
  if (body.action === "send_novac") return sendSettlement(db, user, body.settlementId);
  if (body.action === "mark_paid") await markSettlementPaid(db, user, body.settlementId, body.transferRef);
  else await rejectSettlement(db, user, body.settlementId, body.reason ?? "", body.confirmFailed === true);
  return { ok: true };
});
