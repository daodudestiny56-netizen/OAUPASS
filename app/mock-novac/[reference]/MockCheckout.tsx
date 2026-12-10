"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert, Button } from "@/components/ui";
import { api } from "@/lib/client";
import { cx } from "@/lib/cx";
import { formatNaira } from "@/lib/money";

const CHANNELS = [
  { id: "card", label: "Card" },
  { id: "bank_transfer", label: "Bank transfer" },
  { id: "ussd", label: "USSD" },
  { id: "opay", label: "OPay" },
  { id: "palmpay", label: "PalmPay" },
] as const;

export function MockCheckout({ reference, amountKobo, status }: { reference: string; amountKobo: number; status: string }) {
  const router = useRouter();
  const [channel, setChannel] = useState<(typeof CHANNELS)[number]["id"]>("card");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function finish(outcome: "success" | "fail" | "abandon") {
    setBusy(outcome);
    setError(null);
    try {
      await api(`/api/mock-novac/${reference}`, { body: { outcome, channel } });
      router.replace(`/topup/return?reference=${reference}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
      setBusy(null);
    }
  }

  return (
    <div className="mx-auto min-h-dvh max-w-md bg-paper px-5 pb-10 pt-safe">
      <div className="mt-3 rounded-2xl bg-gold-100 px-4 py-2 text-center text-sm font-bold text-gold-700">
        DEMO CHECKOUT · no real money moves
      </div>
      <header className="mt-5 flex items-center justify-between">
        <span className="font-display text-2xl font-extrabold text-ife-800">novac <span className="text-ink/40">checkout</span></span>
      </header>
      <p className="mt-6 text-ink/60">Pay OAU Pass</p>
      <p className="tnum font-display text-5xl font-extrabold">{formatNaira(amountKobo)}</p>

      <p className="mt-6 mb-2 text-sm font-semibold text-ink/70">Pay with</p>
      <div className="grid grid-cols-2 gap-2">
        {CHANNELS.map((c) => (
          <button
            key={c.id}
            onClick={() => setChannel(c.id)}
            className={cx(
              "h-12 rounded-2xl border text-sm font-bold",
              channel === c.id ? "border-ink bg-ife-700 text-white shadow-pop" : "border-ink/25 bg-white",
            )}
          >
            {c.label}
          </button>
        ))}
      </div>

      {status !== "pending" && <div className="mt-4"><Alert tone="gold">This checkout was already completed ({status}).</Alert></div>}
      {error && <div className="mt-4"><Alert>{error}</Alert></div>}

      <div className="mt-6 grid gap-3">
        <Button size="lg" onClick={() => finish("success")} loading={busy === "success"} disabled={status !== "pending" || busy !== null}>
          Pay {formatNaira(amountKobo)}
        </Button>
        <Button variant="outline" onClick={() => finish("fail")} loading={busy === "fail"} disabled={status !== "pending" || busy !== null}>
          Simulate a failed payment
        </Button>
        <Button variant="ghost" onClick={() => finish("abandon")} disabled={status !== "pending" || busy !== null}>
          Cancel
        </Button>
      </div>
      <p className="mt-6 text-center text-xs text-ink/50">Reference {reference}</p>
    </div>
  );
}
