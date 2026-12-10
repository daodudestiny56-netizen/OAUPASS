import { notFound } from "next/navigation";
import { LiveReceipt } from "@/components/LiveReceipt";
import { requirePage } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { getReceipt, todaysCode } from "@/lib/services/pay";

export const metadata = { title: "Receipt" };
export const dynamic = "force-dynamic";

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export default async function ReceiptPage({ params }: { params: Promise<{ txId: string }> }) {
  const { txId } = await params;
  const user = await requirePage(`/receipt/${txId}`);
  if (!ID.test(txId)) notFound();
  try {
    const [r, code] = await Promise.all([getReceipt(await getDb(), user, txId), todaysCode()]);
    return (
      <LiveReceipt
        txId={r.id}
        receiptNo={r.receiptNo}
        amountKobo={r.amountKobo}
        shopName={r.payee.name}
        note={r.note}
        at={r.createdAt}
        payer={r.payer}
        isPayer={r.isPayer}
        reversed={r.reversed}
        reported={r.reported}
        colour={{ name: code.colour.name, hex: code.colour.hex }}
        word={code.word}
        serverNow={new Date().toISOString()}
      />
    );
  } catch (e) {
    if (e instanceof AppError) notFound();
    throw e;
  }
}
