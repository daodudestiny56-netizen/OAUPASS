import { redirect } from "next/navigation";
import { PageTitle } from "@/components/ui";
import { requirePage } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { listOwnedPayees } from "@/lib/services/merchant";
import { ChargeForm } from "./ChargeForm";

export const metadata = { title: "Charge" };

export default async function ChargePage() {
  const user = await requirePage("/merchant/charge");
  const shops = (await listOwnedPayees(await getDb(), user.id)).filter((p) => p.state === "active");
  if (!shops.length) redirect("/merchant");
  return (
    <div className="animate-rise">
      <PageTitle title="Charge" sub="Type the amount. The student scans, and it's paid." />
      <ChargeForm shops={shops.map((s) => ({ id: s.id, name: s.name }))} />
    </div>
  );
}
