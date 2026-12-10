import { redirect } from "next/navigation";
import { requirePage } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { listOwnedPayees, merchantFeed } from "@/lib/services/merchant";
import { MerchantConsole } from "./MerchantConsole";

export const metadata = { title: "My shop" };

export default async function MerchantPage() {
  const user = await requirePage("/merchant");
  const db = await getDb();
  const [payees, feed] = await Promise.all([listOwnedPayees(db, user.id), merchantFeed(db, user.id)]);
  if (payees.length === 0) redirect("/merchant/apply");
  return <MerchantConsole initial={{ payees, feed, serverTime: new Date().toISOString() }} />;
}
