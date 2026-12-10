"use client";

import QRCode from "qrcode";
import { useEffect, useRef, useState } from "react";
import { IconCheck } from "@/components/icons";
import { Alert, Button, ButtonLink, Input, Label, Money, Select } from "@/components/ui";
import { enableChime, playChime } from "@/lib/chime";
import { api, parseNairaToKobo } from "@/lib/client";
import { formatNaira } from "@/lib/money";

type Charge = { id: string; expiresAt: string; url: string; amountKobo: number };
type Status = { charge: { status: "open" | "paid" | "cancelled" | "expired" } };

export function ChargeForm({ shops }: { shops: { id: string; name: string }[] }) {
  const [shopId, setShopId] = useState(shops[0].id);
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [charge, setCharge] = useState<Charge | null>(null);
  const [qr, setQr] = useState<string | null>(null);
  const [state, setState] = useState<"open" | "paid" | "expired" | "cancelled">("open");
  const [left, setLeft] = useState(0);
  const chimed = useRef(false);

  const kobo = parseNairaToKobo(amount);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (!kobo) return setError("Enter the amount in naira.");
    enableChime();
    setBusy(true);
    setError(null);
    try {
      const c = await api<Omit<Charge, "amountKobo">>("/api/merchant/charges", { body: { payeeId: shopId, amountKobo: kobo, note: note || undefined } });
      setCharge({ ...c, amountKobo: kobo });
      setQr(await QRCode.toDataURL(c.url, { margin: 1, scale: 8, errorCorrectionLevel: "M" }));
      setState("open");
      chimed.current = false;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create the request.");
    } finally {
      setBusy(false);
    }
  }

  // Wait for the student to pay: poll the charge, and count down its 5 minutes.
  useEffect(() => {
    if (!charge || state !== "open") return;
    let stop = false;
    const expires = new Date(charge.expiresAt).getTime();
    const tick = setInterval(() => {
      const ms = expires - Date.now();
      setLeft(Math.max(0, Math.ceil(ms / 1000)));
      if (ms <= 0) setState((s) => (s === "open" ? "expired" : s));
    }, 500);
    const poll = setInterval(async () => {
      try {
        const r = await api<Status>(`/api/charge/${charge.id}`);
        if (stop) return;
        if (r.charge.status !== "open") {
          setState(r.charge.status === "paid" ? "paid" : r.charge.status === "cancelled" ? "cancelled" : "expired");
          if (r.charge.status === "paid" && !chimed.current) {
            chimed.current = true;
            playChime();
          }
        }
      } catch {
        // keep polling
      }
    }, 2000);
    return () => {
      stop = true;
      clearInterval(tick);
      clearInterval(poll);
    };
  }, [charge, state]);

  async function cancel() {
    if (!charge) return;
    await api(`/api/charge/${charge.id}`, { method: "DELETE" }).catch(() => {});
    reset();
  }
  function reset() {
    setCharge(null);
    setQr(null);
    setAmount("");
    setNote("");
    setState("open");
  }

  if (charge && state === "paid") {
    return (
      <div className="animate-rise text-center">
        <span className="mx-auto grid size-24 place-items-center rounded-full border-2 border-ink bg-ife-600 text-white shadow-pop"><IconCheck className="size-12" /></span>
        <h2 className="mt-4 text-4xl font-extrabold">Paid</h2>
        <Money kobo={charge.amountKobo} className="block text-5xl text-ife-700" />
        <div className="mt-8 grid gap-3">
          <Button size="lg" onClick={reset}>New charge</Button>
          <ButtonLink href="/merchant" variant="outline">Back to my shop</ButtonLink>
        </div>
      </div>
    );
  }

  if (charge) {
    const dead = state !== "open";
    return (
      <div className="animate-rise space-y-4 text-center">
        <div className="rounded-3xl border border-ink bg-paper p-5 shadow-[0_4px_0_0_#0f1f17]">
          <Money kobo={charge.amountKobo} className="block text-5xl font-extrabold" />
          {note && <p className="text-ink/70">“{note}”</p>}
          <div className="relative mx-auto mt-4 size-64">
            {qr && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={qr} alt={`Payment request for ${formatNaira(charge.amountKobo)}`} className={`size-full ${dead ? "opacity-20" : ""}`} style={{ imageRendering: "pixelated" }} />
            )}
            {dead && <div className="absolute inset-0 grid place-items-center font-display text-2xl font-extrabold">{state === "cancelled" ? "Cancelled" : "Expired"}</div>}
          </div>
          {!dead && (
            <p className="tnum mt-2 text-sm font-semibold text-ink/65">
              Waiting for the student · {Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
            </p>
          )}
        </div>
        {dead ? <Button size="lg" className="w-full" onClick={reset}>New charge</Button> : <Button variant="outline" className="w-full" onClick={cancel}>Cancel request</Button>}
      </div>
    );
  }

  return (
    <form onSubmit={create} className="space-y-4">
      {shops.length > 1 && (
        <div>
          <Label htmlFor="shop">Shop</Label>
          <Select id="shop" value={shopId} onChange={(e) => setShopId(e.target.value)}>
            {shops.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </Select>
        </div>
      )}
      <div>
        <Label htmlFor="amt">Amount (₦)</Label>
        <Input id="amt" inputMode="numeric" autoFocus className="h-16 text-3xl font-bold" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d,]/g, ""))} placeholder="2300" />
      </div>
      <div>
        <Label htmlFor="note">What for? <span className="font-normal text-ink/50">(optional)</span></Label>
        <Input id="note" maxLength={80} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Order #14" />
      </div>
      {error && <Alert>{error}</Alert>}
      <Button type="submit" size="lg" className="w-full" variant="gold" loading={busy} disabled={!kobo}>Show payment code</Button>
    </form>
  );
}
