import { getDb } from "@/lib/db";
import { requirePage } from "@/lib/auth";
import { getStats } from "@/lib/services/admin";
import { AdminDashboard } from "./AdminDashboard";

export const metadata = { title: "Admin" };
export const dynamic = "force-dynamic";

export default async function AdminPage() {
  await requirePage("/admin", ["admin"]);
  return <AdminDashboard initial={await getStats(await getDb())} />;
}
