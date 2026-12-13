import { notFound } from "next/navigation";
import { PayFlow } from "@/components/PayFlow";
import { ScanProblem } from "@/components/ScanProblem";
import { requirePage } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { resolvePayee } from "@/lib/services/pay";
import { walletBalance } from "@/lib/services/users";

export const metadata = { title: "Pay" };

/** Landing page for a scanned sticker (phone camera deep link or the in-app scanner). */
export default async function StickerPage({ params }: { params: Promise<{ sticker: string }> }) {
  const { sticker: raw } = await params;
  let sticker: string;
  try {
    sticker = decodeURIComponent(raw);
  } catch {
    notFound(); // a malformed %-escape in the URL is not a payee
  }
  const user = await requirePage(`/p/${raw}`);
  const db = await getDb();
  try {
    const [payee, balance] = await Promise.all([resolvePayee(db, sticker), walletBalance(db, user.id)]);
    if (payee.id && (await db.query("select 1 from payees where id = $1 and owner_id = $2", [payee.id, user.id])).rowCount) {
      return <ScanProblem title="This is your own shop" message="You can't pay yourself. Ask a customer to scan this sticker." />;
    }
    return <PayFlow payee={payee} balanceKobo={balance} sticker={sticker} />;
  } catch (e) {
    if (e instanceof AppError) return <ScanProblem title="Can't use this sticker" message={e.message} />;
    throw e;
  }
}
