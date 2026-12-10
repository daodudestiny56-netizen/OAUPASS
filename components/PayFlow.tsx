"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { api, ApiError, newIdempotencyKey } from "@/lib/client";
import { cx } from "@/lib/cx";
import { formatNaira } from "@/lib/money";
import { CategoryIcon, IconShield } from "./icons";
import { SlideToPay } from "./SlideToPay";
import { Alert, Badge, ButtonLink, CATEGORY_LABEL, Card, Input, Money } from "./ui";

export type PayeeProps = {
  code: string;
  kind: "transport" | "merchant";
  name: string;
  category: string | null;
  location: string | null;
  fareKobo: number | null;
  routeName: string | null;
  isDemo: boolean;
};

type Locked = { amountKobo: number; chargeId: string; note: string | null };

const CHIPS = [20000, 50000, 100000, 200000];
const MAX_DIGITS = 6; // up to ₦999,999 typed; the server enforces the real limit

export function PayFlow({
  payee,
  balanceKobo,
  sticker,
  locked,
}: {
  payee: PayeeProps;
  balanceKobo: number;
  sticker: string;
  locked?: Locked;
}) {
  const router = useRouter();
  const isBus = payee.kind === "transport";
  const [digits, setDigits] = useState("");
  const [note, setNote] = useState("");
  const [step, setStep] = useState<"amount" | "confirm">(isBus || locked ? "confirm" : "amount");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const keyRef = useRef(newIdempotencyKey());

  const amountKobo = isBus ? payee.fareKobo! : locked ? locked.amountKobo : digits ? Number(digits) * 100 : 0;
  const after = balanceKobo - amountKobo;
  const short = Math.max(0, amountKobo - balanceKobo);

  function press(k: string) {
    setError(null);
    keyRef.current = newIdempotencyKey(); // a different amount is a different payment
    setDigits((d) => {
      if (k === "del") return d.slice(0, -1);
      const next = (d + k).replace(/^0+/, "");
      return next.length > MAX_DIGITS ? d : next;
    });
  }

  async function pay() {
    if (busy || amountKobo <= 0 || short > 0) return;
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ transactionId: string; tripId: string | null }>("/api/pay", {
        body: {
          sticker,
          amountKobo: isBus || locked ? undefined : amountKobo,
          chargeId: locked?.chargeId,
          note: (locked?.note ?? note) || undefined,
          idempotencyKey: keyRef.current,
        },
      });
      router.replace(r.tripId ? `/pass/${r.tripId}` : `/receipt/${r.transactionId}`);
    } catch (e) {
      setBusy(false);
      if (e instanceof ApiError && e.code === "INSUFFICIENT_FUNDS") {
        setError("Not enough balance for this payment.");
        router.refresh();
      } else {
        setError(e instanceof Error ? e.message : "Payment failed. You were not charged.");
      }
    }
  }

  return (
    <div className="space-y-4 animate-rise">
      <Card className="flex items-center gap-4">
        <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-ife-700 text-white">
          <CategoryIcon category={isBus ? "transport" : payee.category} className="size-7" />
        </span>
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-widest text-ink/50">
            {isBus ? "Shuttle" : (CATEGORY_LABEL[payee.category ?? "other"] ?? "Shop")} · {payee.code}
          </p>
          <h1 className="truncate font-display text-2xl font-extrabold leading-tight">{payee.name}</h1>
          <p className="truncate text-sm text-ink/65">{isBus ? payee.routeName : payee.location}</p>
          <div className="mt-1.5 flex gap-1.5">
            <Badge tone="green"><IconShield className="size-3.5" /> Verified</Badge>
            {payee.isDemo && <Badge tone="gold">Demo</Badge>}
          </div>
        </div>
      </Card>

      {step === "amount" && (
        <>
          <div className="rounded-3xl border border-ink/10 bg-paper p-5 text-center shadow-card">
            <p className="text-sm font-semibold text-ink/60">How much are you paying?</p>
            <p className={cx("tnum mt-1 font-display text-6xl font-extrabold", !digits && "text-ink/25")}>
              {formatNaira((digits ? Number(digits) : 0) * 100)}
            </p>
            <p className="mt-1 text-sm text-ink/60">Balance <Money kobo={balanceKobo} className="text-ink" /></p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {CHIPS.map((c) => (
                <button
                  key={c}
                  onClick={() => { setDigits(String(c / 100)); keyRef.current = newIdempotencyKey(); }}
                  className="rounded-full border border-ink/25 bg-cream px-3.5 py-1.5 text-sm font-bold hover:bg-ife-100"
                >
                  {formatNaira(c)}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2" role="group" aria-label="Amount keypad">
            {["1", "2", "3", "4", "5", "6", "7", "8", "9", "00", "0", "del"].map((k) => (
              <button
                key={k}
                onClick={() => press(k)}
                aria-label={k === "del" ? "Delete" : k}
                className="h-14 rounded-2xl border border-ink/15 bg-paper font-display text-2xl font-bold shadow-card active:bg-ife-100"
              >
                {k === "del" ? (
                  <svg viewBox="0 0 24 24" className="mx-auto size-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                    <path d="M21 5H9l-6 7 6 7h12z" /><path d="M13 9l4 6M17 9l-4 6" />
                  </svg>
                ) : k}
              </button>
            ))}
          </div>

          <Input value={note} onChange={(e) => setNote(e.target.value)} maxLength={80} placeholder="Add a note (optional), e.g. jollof + chicken" aria-label="Note" />
          <button
            disabled={!digits || amountKobo <= 0}
            onClick={() => setStep("confirm")}
            className="h-14 w-full rounded-2xl border border-ink bg-ife-700 font-bold text-white shadow-pop disabled:opacity-40"
          >
            Continue
          </button>
        </>
      )}

      {step === "confirm" && (
        <div className="space-y-4">
          <div className="rounded-3xl border border-ink bg-ife-900 p-5 text-white shadow-[0_4px_0_0_#0f1f17]">
            <p className="text-sm font-semibold text-ife-200">{isBus ? "Fare" : "You are paying"}</p>
            <Money kobo={amountKobo} className="block text-6xl font-extrabold text-white" />
            {(locked?.note || note) && <p className="mt-1 text-ife-100">“{locked?.note ?? note}”</p>}
            <div className="mt-4 flex items-center justify-between border-t border-white/15 pt-3 text-sm">
              <span className="text-ife-200">Balance</span>
              <span className="tnum font-display text-lg font-bold">
                {formatNaira(balanceKobo)} <span className="text-gold-400">to</span> {formatNaira(Math.max(0, after))}
              </span>
            </div>
          </div>

          {error && <Alert>{error}</Alert>}

          {short > 0 ? (
            <div className="space-y-3">
              <Alert tone="gold">You&apos;re short by {formatNaira(short)}. Top up to continue.</Alert>
              <ButtonLink href="/topup" variant="gold" size="lg" className="w-full">Top up</ButtonLink>
            </div>
          ) : (
            <SlideToPay label={`Slide to pay ${formatNaira(amountKobo)}`} onConfirm={pay} busy={busy} />
          )}
          {!isBus && !locked && (
            <button onClick={() => setStep("amount")} disabled={busy} className="block w-full text-center text-sm font-bold text-ife-700">
              Change amount
            </button>
          )}
          <p className="text-center text-xs text-ink/55">
            Wrong shop?{" "}
            <Link href="/pay" className="font-bold underline">Scan again</Link>
          </p>
        </div>
      )}
    </div>
  );
}
