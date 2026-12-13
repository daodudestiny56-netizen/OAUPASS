"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert, Button, Card, Input, Label, Money } from "@/components/ui";
import { api, parseNairaToKobo } from "@/lib/client";
import { cx } from "@/lib/cx";
import { formatNaira } from "@/lib/money";

const CHIPS = [50000, 100000, 200000, 500000];

type Account = { number: string; bank: string; name: string | null };

export function TopupForm({ balanceKobo, mock, account }: { balanceKobo: number; mock: boolean; account: Account | null }) {
  const router = useRouter();
  const [chip, setChip] = useState<number | null>(100000);
  const [custom, setCustom] = useState("");
  const [busy, setBusy] = useState<"pay" | "sim" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const amount = custom ? parseNairaToKobo(custom) : chip;

  async function payNow() {
    if (!amount) return setError("Enter a valid amount in naira.");
    setBusy("pay");
    setError(null);
    try {
      const r = await api<{ redirectUrl: string }>("/api/topup/initiate", { body: { amountKobo: amount } });
      // only ever navigate to a real web address (never javascript:/data: or anything unexpected)
      const target = new URL(r.redirectUrl, window.location.origin);
      if (target.protocol !== "https:" && target.protocol !== "http:") throw new Error("Unexpected payment link.");
      window.location.href = target.href;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not start the payment.");
      setBusy(null);
    }
  }

  async function simulate() {
    if (!amount) return setError("Enter a valid amount in naira.");
    setBusy("sim");
    setError(null);
    try {
      await api("/api/topup/simulate-transfer", { body: { amountKobo: amount } });
      setDone(`${formatNaira(amount)} arrived by bank transfer.`);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not simulate the transfer.");
    } finally {
      setBusy(null);
    }
  }

  async function copy() {
    if (!account) return;
    await navigator.clipboard?.writeText(account.number).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="space-y-5">
      <Card className="flex items-center justify-between">
        <span className="text-sm font-semibold text-ink/70">Current balance</span>
        <Money kobo={balanceKobo} className="text-2xl" />
      </Card>

      <section>
        <h2 className="mb-2 text-lg font-bold">How much?</h2>
        <div className="grid grid-cols-4 gap-2">
          {CHIPS.map((c) => (
            <button
              key={c}
              onClick={() => { setChip(c); setCustom(""); }}
              className={cx(
                "h-12 rounded-2xl border text-sm font-bold transition",
                !custom && chip === c ? "border-ink bg-ife-700 text-white shadow-pop" : "border-ink/25 bg-paper hover:bg-ife-50",
              )}
            >
              {formatNaira(c)}
            </button>
          ))}
        </div>
        <div className="mt-3">
          <Label htmlFor="custom">Or type an amount (₦)</Label>
          <Input id="custom" inputMode="numeric" placeholder="e.g. 1500" value={custom} onChange={(e) => setCustom(e.target.value.replace(/[^\d,]/g, ""))} />
        </div>
      </section>

      {error && <Alert>{error}</Alert>}
      {done && <Alert tone="green">{done}</Alert>}

      <Button size="lg" className="w-full" onClick={payNow} loading={busy === "pay"} disabled={!amount}>
        Pay {amount ? formatNaira(amount) : ""} with Novac
      </Button>
      <p className="-mt-2 text-center text-xs text-ink/55">Card, bank transfer, USSD, OPay or PalmPay. Secured by Novac.</p>

      <Card className="space-y-3">
        <div>
          <h2 className="text-lg font-bold">Or transfer to your OAU Pass account</h2>
          <p className="text-sm text-ink/65">Send from any bank app. Your balance updates by itself.</p>
        </div>
        {account ? (
          <div className="rounded-2xl bg-ife-900 p-4 text-white">
            <p className="text-xs font-semibold uppercase tracking-widest text-ife-200">{account.bank}</p>
            <p className="tnum font-display text-3xl font-extrabold tracking-wider">{account.number}</p>
            <p className="text-sm text-ife-100/90">{account.name}</p>
            <Button variant="gold" size="sm" className="mt-3" onClick={copy}>{copied ? "Copied" : "Copy number"}</Button>
          </div>
        ) : (
          <Alert tone="gold">Your personal account number isn&apos;t ready yet. Refresh in a moment.</Alert>
        )}
        {mock && account && (
          <div className="rounded-2xl border border-dashed border-gold-600 bg-gold-100 p-3">
            <p className="mb-2 text-sm font-medium text-gold-700">Demo mode: no real bank here. Simulate the transfer above:</p>
            <Button variant="outline" size="sm" onClick={simulate} loading={busy === "sim"} disabled={!amount}>
              Simulate {amount ? formatNaira(amount) : ""} transfer
            </Button>
          </div>
        )}
      </Card>
    </div>
  );
}
