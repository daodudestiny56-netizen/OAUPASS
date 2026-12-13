import { getDb } from "@/lib/db";
import { requirePage } from "@/lib/auth";
import { listReports } from "@/lib/services/admin";
import { ReportsTable } from "./ReportsTable";

export const metadata = { title: "Reports" };
export const dynamic = "force-dynamic";

export default async function AdminReports() {
  await requirePage("/admin/reports", ["admin"]);
  return <ReportsTable rows={await listReports(await getDb())} />;
}
