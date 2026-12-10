import { notFound } from "next/navigation";
import { LivePass } from "@/components/LivePass";
import { requirePage } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { getPass, todaysCode } from "@/lib/services/pay";

export const metadata = { title: "Your pass" };
export const dynamic = "force-dynamic";

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export default async function PassPage({ params }: { params: Promise<{ tripId: string }> }) {
  const { tripId } = await params;
  const user = await requirePage(`/pass/${tripId}`);
  if (!ID.test(tripId)) notFound();
  try {
    const [pass, code] = await Promise.all([getPass(await getDb(), user, tripId), todaysCode()]);
    return (
      <LivePass
        tripId={pass.tripId}
        receiptNo={pass.receiptNo}
        amountKobo={pass.amountKobo}
        busCode={pass.bus.code}
        busName={pass.bus.name}
        routeName={pass.bus.routeName}
        boardedAt={pass.boardedAt}
        expiresAt={pass.expiresAt}
        checkedAt={pass.checkedAt}
        reversed={pass.reversed}
        passSecret={pass.passSecret}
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
