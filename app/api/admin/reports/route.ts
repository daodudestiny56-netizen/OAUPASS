import { route } from "@/lib/api";
import { listReports, resolveReport, reverse } from "@/lib/services/admin";
import { adminReportSchema, adminReverseSchema } from "@/lib/validation";

export const GET = route({ auth: "admin" }, async ({ db }) => ({ reports: await listReports(db) }));

export const PATCH = route({ auth: "admin", body: adminReportSchema }, async ({ db, user, body }) => {
  await resolveReport(db, user, body.reportId, body.action);
  return { ok: true };
});

/** Reverse a payment: money goes back from the seller to the student. */
export const POST = route({ auth: "admin", body: adminReverseSchema }, async ({ db, user, body }) => {
  await reverse(db, user, body.transactionId, body.reason);
  return { ok: true };
});
