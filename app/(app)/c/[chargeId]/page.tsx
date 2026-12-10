import { PayFlow } from "@/components/PayFlow";
import { ScanProblem } from "@/components/ScanProblem";
import { requirePage } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { getCharge } from "@/lib/services/merchant";
import { resolvePayee } from "@/lib/services/pay";
import { walletBalance } from "@/lib/services/users";

export const metadata = { title: "Pay" };

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** A one-time payment request created by a seller: the amount is locked. */
export default async function ChargePage({ params }: { params: Promise<{ chargeId: string }> }) {
  const { chargeId } = await params;
  const user = await requirePage(`/c/${chargeId}`);
  if (!ID.test(chargeId)) return <ScanProblem title="Invalid request" message="This payment request isn't valid." />;
  const db = await getDb();
  try {
    const charge = await getCharge(db, chargeId);
    if (charge.status === "paid") return <ScanProblem title="Already paid" message="This payment request has already been paid." />;
    if (charge.status === "expired" || charge.status === "cancelled") {
      return <ScanProblem title="Request expired" message="Ask the seller to create a new payment request." />;
    }
    const [payee, balance] = await Promise.all([resolvePayee(db, charge.payee.code), walletBalance(db, user.id)]);
    return (
      <PayFlow
        payee={payee}
        balanceKobo={balance}
        sticker={payee.code}
        locked={{ amountKobo: charge.amountKobo, chargeId: charge.id, note: charge.note }}
      />
    );
  } catch (e) {
    if (e instanceof AppError) return <ScanProblem title="Can't use this request" message={e.message} />;
    throw e;
  }
}
