"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert, Badge, Button, Card, CATEGORY_LABEL, Input, Label, Money, Select } from "@/components/ui";
import { api, parseNairaToKobo } from "@/lib/client";
import type { AdminPayee } from "@/lib/services/admin";

const STATE_TONE = { active: "green", pending: "gold", suspended: "red" } as const;

export function PayeesManager({ initial }: { initial: AdminPayee[] }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [showNew, setShowNew] = useState(false);

  async function act(payeeId: string, action: string, extra: object = {}) {
    setBusy(payeeId + action);
    setError(null);
    try {
      await api("/api/admin/payees", { method: "PATCH", body: { payeeId, action, ...extra } });
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-3xl font-extrabold">Buses &amp; shops</h1>
        <Button onClick={() => setShowNew((v) => !v)} variant={showNew ? "outline" : "primary"}>{showNew ? "Close" : "Add bus or shop"}</Button>
      </div>
      {error && <Alert>{error}</Alert>}
      {showNew && <NewPayee onDone={() => { setShowNew(false); router.refresh(); }} />}

      <div className="overflow-x-auto rounded-3xl border border-ink/10 bg-paper shadow-card">
        <table className="w-full min-w-[56rem] text-left text-sm">
          <thead className="bg-ife-50 text-xs uppercase tracking-wider text-ink/55">
            <tr><th className="p-3">Name</th><th>Code</th><th>Type</th><th>Owner</th><th>Price</th><th>Fee</th><th>Balance</th><th>Status</th><th className="pr-3 text-right">Actions</th></tr>
          </thead>
          <tbody className="divide-y divide-ink/10">
            {initial.map((p) => (
              <tr key={p.id} className="align-middle">
                <td className="p-3 font-semibold">{p.name}{p.isDemo && <Badge tone="gold" className="ml-2">demo</Badge>}
                  <span className="block text-xs font-normal text-ink/55">{p.kind === "transport" ? p.routeName : p.location}</span></td>
                <td className="font-semibold">{p.code}<span className="block text-xs font-normal text-ink/50">sticker v{p.stickerVersion}</span></td>
                <td>{p.kind === "transport" ? "Bus" : (CATEGORY_LABEL[p.category ?? "other"] ?? p.category)}</td>
                <td className="max-w-[10rem] truncate">{p.owner ?? "-"}</td>
                <td>{p.fareKobo ? <Money kobo={p.fareKobo} className="text-base" /> : "any"}</td>
                <td>{p.feeBps / 100}%</td>
                <td><Money kobo={p.balanceKobo} className="text-base" /></td>
                <td><Badge tone={STATE_TONE[p.state as keyof typeof STATE_TONE]}>{p.state}</Badge></td>
                <td className="pr-3">
                  <div className="flex flex-wrap justify-end gap-1.5">
                    {p.state === "pending" && <Button size="sm" loading={busy === p.id + "approve"} onClick={() => act(p.id, "approve")}>Approve</Button>}
                    {p.state === "active" && <Button size="sm" variant="outline" loading={busy === p.id + "suspend"} onClick={() => confirm(`Suspend ${p.name}?`) && act(p.id, "suspend")}>Suspend</Button>}
                    {p.state === "suspended" && <Button size="sm" variant="outline" loading={busy === p.id + "reactivate"} onClick={() => act(p.id, "reactivate")}>Reactivate</Button>}
                    <Button size="sm" variant="ghost" loading={busy === p.id + "rotate_sticker"} onClick={() => confirm("Old stickers for this place will stop working. Continue?") && act(p.id, "rotate_sticker")}>New sticker</Button>
                    <Button size="sm" variant="ghost" onClick={() => {
                      const v = prompt(p.kind === "transport" ? "New fare in naira" : "Platform fee in % (0 to 5)", p.kind === "transport" ? String((p.fareKobo ?? 0) / 100) : String(p.feeBps / 100));
                      if (v == null) return;
                      if (p.kind === "transport") {
                        const k = parseNairaToKobo(v);
                        if (k) void act(p.id, "set_fare", { fareKobo: k });
                        else setError("Enter a valid fare.");
                      } else {
                        const bps = Math.round(Number(v) * 100);
                        if (Number.isFinite(bps) && bps >= 0 && bps <= 500) void act(p.id, "set_fee", { feeBps: bps });
                        else setError("Fee must be between 0% and 5%.");
                      }
                    }}>{p.kind === "transport" ? "Set fare" : "Set fee"}</Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function NewPayee({ onDone }: { onDone: () => void }) {
  const [f, setF] = useState({ kind: "merchant", code: "", name: "", category: "food", location: "", fare: "100", route: "", ownerEmail: "", isDemo: false });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF((x) => ({ ...x, [k]: e.target.value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api("/api/admin/payees", {
        body: {
          kind: f.kind,
          code: f.code,
          name: f.name,
          category: f.kind === "merchant" ? f.category : "transport",
          location: f.kind === "merchant" ? f.location : f.route.split(" to ")[0],
          fareKobo: f.kind === "transport" ? parseNairaToKobo(f.fare) : undefined,
          routeName: f.kind === "transport" ? f.route : undefined,
          ownerEmail: f.ownerEmail || undefined,
          isDemo: f.isDemo,
          state: "active",
        },
      });
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <div><Label htmlFor="k">Type</Label>
          <Select id="k" value={f.kind} onChange={set("kind")}><option value="merchant">Shop / service</option><option value="transport">Shuttle bus</option></Select></div>
        <div><Label htmlFor="c">Code (on the sticker)</Label>
          <Input id="c" required value={f.code} onChange={set("code")} placeholder={f.kind === "transport" ? "BUS-31" : "M-0042"} /></div>
        <div><Label htmlFor="n">Name</Label><Input id="n" required value={f.name} onChange={set("name")} placeholder={f.kind === "transport" ? "Bus 31" : "Shop name"} /></div>
        {f.kind === "merchant" ? (
          <>
            <div><Label htmlFor="cat">Category</Label>
              <Select id="cat" value={f.category} onChange={set("category")}>
                {["food", "provisions", "print", "snacks", "salon", "laundry", "stationery", "other"].map((c) => <option key={c} value={c}>{CATEGORY_LABEL[c]}</option>)}
              </Select></div>
            <div><Label htmlFor="l">Location</Label><Input id="l" value={f.location} onChange={set("location")} placeholder="Mayfair" /></div>
            <div><Label htmlFor="o">Owner email (must have signed in)</Label><Input id="o" type="email" value={f.ownerEmail} onChange={set("ownerEmail")} placeholder="optional" /></div>
          </>
        ) : (
          <>
            <div><Label htmlFor="r">Route</Label><Input id="r" required value={f.route} onChange={set("route")} placeholder="Mayfair to Campus" /></div>
            <div><Label htmlFor="f">Fare (₦)</Label><Input id="f" required inputMode="numeric" value={f.fare} onChange={set("fare")} /></div>
          </>
        )}
        <label className="flex items-center gap-2 text-sm font-semibold sm:col-span-2">
          <input type="checkbox" checked={f.isDemo} onChange={(e) => setF((x) => ({ ...x, isDemo: e.target.checked }))} className="size-5 accent-ife-700" />
          Show on the judge-mode demo page
        </label>
        {error && <div className="sm:col-span-2"><Alert>{error}</Alert></div>}
        <div className="sm:col-span-2"><Button type="submit" loading={busy}>Create</Button></div>
      </form>
    </Card>
  );
}
