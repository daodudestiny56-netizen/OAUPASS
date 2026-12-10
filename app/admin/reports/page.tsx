import { getDb } from "@/lib/db";
import { listReports } from "@/lib/services/admin";
import { ReportsTable } from "./ReportsTable";

export const metadata = { title: "Reports" };
export const dynamic = "force-dynamic";

export default async function AdminReports() {
  return <ReportsTable rows={await listReports(await getDb())} />;
}
