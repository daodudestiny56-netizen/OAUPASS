"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert, Badge, Button, Card, Input, Label, Money, Select, timeAgo } from "@/components/ui";
import { BANKS } from "@/lib/banks";
import { api, parseNairaToKobo } from "@/lib/client";
import { formatNaira } from "@/lib/money";
import type { OwnedPayee, SettlementRow } from "@/lib/services/merchant";

const TONE: Record<string, "gold" | "green" | "red" | "grey"> = { requested: "gold", processing: "gold", paid: "green", rejected: "red" };

export function SettleForm({ shops, history, minKobo, minAgeHours }: { shops: OwnedPayee[]; history: SettlementRow[]; minKobo: number; minAgeHours: number }) {
  const router = useRouter();
  const active = shops.filter((s) => s.state === "active");
  const [shopId, setShopId] = useState((active[0] ?? shops[0]).id);
  const shop = shops.find((s) => s.id === shopId)!;
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);
  const [editing, setEditing] = useState(!shop.bankAccount);
  const [bank, setBank] = useState({ bankCode: shop.bankCode ?? "058", bankAccount: shop.bankAccount ?? "", bankAccountName: shop.bankAccountName ?? "" });

  const kobo = parseNairaToKobo(amount);
  const early = shop.approvedAt && Date.now() - new Date(shop.approvedAt).getTime() < minAgeHours * 3600_000;

  async function withdraw(e: React.FormEvent) {
    e.preventDefault();
    if (!kobo) return setError("Enter an amount in naira.");
    setBusy(true);
    setError(null);
    setOk(null);
    try {
      await api("/api/merchant/settlements", { body: { payeeId: shop.id, amountKobo: kobo } });
      setOk(`Withdrawal of ${formatNaira(kobo)} requested. We'll pay it to your bank shortly.`);
      setAmount("");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not request the withdrawal.");
    } finally {
      setBusy(false);
    }
  }

  async function saveBank(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api("/api/merchant/bank", { body: { payeeId: shop.id, ...bank, bankName: BANKS.find((b) => b.code === bank.bankCode)?.name ?? "" } });
      setEditing(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      {shops.length > 1 && (
        <Select aria-label="Shop" value={shopId} onChange={(e) => { setShopId(e.target.value); setEditing(false); }}>
          {shops.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </Select>
      )}
      <Card className="flex items-end justify-between">
        <div>
          <p className="text-sm font-semibold text-ink/60">Available</p>
          <Money kobo={shop.withdrawableKobo} className="text-4xl" />
          {shop.balanceKobo > shop.withdrawableKobo && <p className="mt-1 text-xs text-ink/60"><Money kobo={shop.balanceKobo - shop.withdrawableKobo} className="text-xs text-ink" /> from recent sales is still clearing</p>}
        </div>
        {shop.heldKobo > 0 && <p className="text-right text-xs text-ink/60">Being paid out<br /><Money kobo={shop.heldKobo} className="text-sm text-ink" /></p>}
      </Card>

      {shop.state !== "active" ? (
        <Alert tone="gold">This shop must be approved before you can withdraw.</Alert>
      ) : (
        <>
          {early && <Alert tone="gold">New shops can withdraw {minAgeHours} hours after approval.</Alert>}
          {editing ? (
            <form onSubmit={saveBank} className="space-y-3 rounded-3xl border border-ink/10 bg-paper p-4">
              <div><Label htmlFor="b">Bank</Label>
                <Select id="b" value={bank.bankCode} onChange={(e) => setBank({ ...bank, bankCode: e.target.value })}>
                  {BANKS.map((b) => <option key={b.code} value={b.code}>{b.name}</option>)}
                </Select></div>
              <div><Label htmlFor="a">Account number</Label>
                <Input id="a" required inputMode="numeric" pattern="\d{10}" maxLength={10} value={bank.bankAccount} onChange={(e) => setBank({ ...bank, bankAccount: e.target.value })} /></div>
              <div><Label htmlFor="n">Account name</Label>
                <Input id="n" required value={bank.bankAccountName} onChange={(e) => setBank({ ...bank, bankAccountName: e.target.value })} /></div>
              <Button type="submit" loading={busy} className="w-full">Save bank details</Button>
            </form>
          ) : (
            <Card className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-widest text-ink/50">Pays to</p>
                <p className="truncate font-semibold">{shop.bankName} · {shop.bankAccount}</p>
                <p className="truncate text-sm text-ink/60">{shop.bankAccountName}</p>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setEditing(true)}>Change</Button>
            </Card>
          )}

          {!editing && (
            <form onSubmit={withdraw} className="space-y-3">
              <div>
                <Label htmlFor="amt">Amount to withdraw (₦)</Label>
                <div className="flex gap-2">
                  <Input id="amt" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d,]/g, ""))} placeholder={`Min ${formatNaira(minKobo)}`} />
                  <Button type="button" variant="outline" onClick={() => setAmount(String(Math.floor(shop.withdrawableKobo / 100)))}>All</Button>
                </div>
              </div>
              <Button type="submit" size="lg" className="w-full" loading={busy} disabled={!kobo || !!early}>Request withdrawal</Button>
            </form>
          )}
        </>
      )}

      {error && <Alert>{error}</Alert>}
      {ok && <Alert tone="green">{ok}</Alert>}

      <section>
        <h2 className="mb-2 text-xl font-bold">History</h2>
        {history.length === 0 ? (
          <p className="text-sm text-ink/60">No withdrawals yet.</p>
        ) : (
          <ul className="divide-y divide-ink/10 overflow-hidden rounded-3xl border border-ink/10 bg-paper shadow-card">
            {history.map((h) => (
              <li key={h.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <span className="min-w-0">
                  <span className="block font-semibold"><Money kobo={h.amountKobo} className="text-lg" /></span>
                  <span className="block truncate text-xs text-ink/55">{timeAgo(h.requestedAt)}{h.transferRef ? ` · ${h.transferRef}` : ""}{h.rejectReason ? ` · ${h.rejectReason}` : ""}</span>
                </span>
                <Badge tone={TONE[h.status] ?? "grey"}>{h.status}</Badge>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
