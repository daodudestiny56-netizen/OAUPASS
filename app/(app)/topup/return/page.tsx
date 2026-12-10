import { requirePage } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { ReturnStatus } from "./ReturnStatus";

export const metadata = { title: "Confirming payment" };

export default async function TopupReturn({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const user = await requirePage("/topup");
  // Novac appends the reference on redirect; if it ever doesn't, fall back to our latest pending top-up.
  let reference = sp.reference ?? sp.transactionReference ?? sp.trxref ?? sp.ref ?? "";
  if (!/^[A-Za-z0-9]{16,50}$/.test(reference)) {
    const r = await (await getDb()).query<{ reference: string }>(
      "select reference from payments where user_id = $1 order by created_at desc limit 1",
      [user.id],
    );
    reference = r.rows[0]?.reference ?? "";
  }
  return <ReturnStatus reference={reference} />;
}
