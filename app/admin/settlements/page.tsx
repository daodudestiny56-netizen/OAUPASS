import { getDb } from "@/lib/db";
import { requirePage } from "@/lib/auth";
import { listSettlements } from "@/lib/services/merchant";
import { SettlementsTable } from "./SettlementsTable";

export const metadata = { title: "Payouts" };
export const dynamic = "force-dynamic";

export default async function AdminSettlements() {
  await requirePage("/admin/settlements", ["admin"]);
  return <SettlementsTable rows={await listSettlements(await getDb(), {})} />;
}
