import { redirect } from "next/navigation";
import { Money, PageTitle } from "@/components/ui";
import { requirePage } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { listOwnedPayees, listSettlements } from "@/lib/services/merchant";
import { SettleForm } from "./SettleForm";

export const metadata = { title: "Withdraw" };

export default async function SettlePage() {
  const user = await requirePage("/merchant/settle");
  const db = await getDb();
  const [shops, history, minRow, ageRow] = await Promise.all([
    listOwnedPayees(db, user.id),
    listSettlements(db, { ownerId: user.id }),
    db.query<{ value: number }>("select value from settings where key = 'min_settlement_kobo'"),
    db.query<{ value: number }>("select value from settings where key = 'settlement_min_age_hours'"),
  ]);
  if (!shops.length) redirect("/merchant/apply");
  return (
    <div className="animate-rise space-y-5">
      <PageTitle title="Withdraw" sub="Move your earnings to your bank account." />
      <SettleForm shops={shops} history={history} minKobo={minRow.rows[0].value} minAgeHours={ageRow.rows[0].value} />
      <p className="text-center text-xs text-ink/50">
        Total earnings available: <Money kobo={shops.reduce((s, p) => s + p.balanceKobo, 0)} className="text-xs" />
      </p>
    </div>
  );
}
