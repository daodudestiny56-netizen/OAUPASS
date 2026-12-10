import { notFound } from "next/navigation";
import { requirePage } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { novacMode } from "@/lib/novac";
import { MockCheckout } from "./MockCheckout";

export const metadata = { title: "Demo checkout" };

/** A stand-in for Novac's hosted checkout, only reachable when no Novac keys are configured. */
export default async function MockNovacPage({ params }: { params: Promise<{ reference: string }> }) {
  const { reference } = await params;
  const user = await requirePage(`/mock-novac/${reference}`);
  if (novacMode() !== "mock") notFound();
  const r = await (await getDb()).query<{ amount_kobo: number; status: string }>(
    `select m.amount_kobo, m.status from mock_novac m join payments p on p.reference = m.reference
      where m.reference = $1 and p.user_id = $2`,
    [reference, user.id],
  );
  if (!r.rows[0]) notFound();
  return <MockCheckout reference={reference} amountKobo={r.rows[0].amount_kobo} status={r.rows[0].status} />;
}
