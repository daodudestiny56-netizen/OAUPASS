import { getDb } from "@/lib/db";
import { requirePage } from "@/lib/auth";
import { listPayees } from "@/lib/services/admin";
import { PayeesManager } from "./PayeesManager";

export const metadata = { title: "Buses & shops" };
export const dynamic = "force-dynamic";

export default async function AdminPayees() {
  await requirePage("/admin/payees", ["admin"]);
  return <PayeesManager initial={await listPayees(await getDb())} />;
}
