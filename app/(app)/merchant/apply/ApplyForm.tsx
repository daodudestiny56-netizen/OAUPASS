"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert, Button, CATEGORY_LABEL, Input, Label, Select } from "@/components/ui";
import { BANKS } from "@/lib/banks";
import { api } from "@/lib/client";

const CATEGORIES = ["food", "provisions", "print", "snacks", "salon", "laundry", "stationery", "other"];

export function ApplyForm({ ownerName }: { ownerName: string }) {
  const router = useRouter();
  const [f, setF] = useState({ name: "", category: "food", location: "", bankCode: "058", bankAccount: "", bankAccountName: ownerName.toUpperCase() });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF((x) => ({ ...x, [k]: e.target.value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api("/api/merchant/apply", {
        body: { ...f, bankName: BANKS.find((b) => b.code === f.bankCode)?.name ?? "" },
      });
      router.replace("/merchant");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not submit.");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div>
        <Label htmlFor="name">Shop name</Label>
        <Input id="name" required maxLength={60} value={f.name} onChange={set("name")} placeholder="Mama Tolu's Kitchen" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <Label htmlFor="cat">Type</Label>
          <Select id="cat" value={f.category} onChange={set("category")}>
            {CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_LABEL[c]}</option>)}
          </Select>
        </div>
        <div>
          <Label htmlFor="loc">Where</Label>
          <Input id="loc" required maxLength={80} value={f.location} onChange={set("location")} placeholder="Mayfair, Sabo…" />
        </div>
      </div>
      <fieldset className="space-y-3 rounded-3xl border border-ink/10 bg-paper p-4">
        <legend className="px-2 text-sm font-bold">Where should we pay your earnings?</legend>
        <div>
          <Label htmlFor="bank">Bank</Label>
          <Select id="bank" value={f.bankCode} onChange={set("bankCode")}>
            {BANKS.map((b) => <option key={b.code} value={b.code}>{b.name}</option>)}
          </Select>
        </div>
        <div>
          <Label htmlFor="acct">Account number</Label>
          <Input id="acct" required inputMode="numeric" pattern="\d{10}" maxLength={10} value={f.bankAccount} onChange={set("bankAccount")} placeholder="10 digits" />
        </div>
        <div>
          <Label htmlFor="aname">Account name</Label>
          <Input id="aname" required maxLength={80} value={f.bankAccountName} onChange={set("bankAccountName")} />
        </div>
      </fieldset>
      <p className="text-sm text-ink/65">An OAU Pass team member verifies every shop before it goes live. New shops can withdraw 24 hours after approval.</p>
      {error && <Alert>{error}</Alert>}
      <Button type="submit" size="lg" className="w-full" loading={busy}>Submit for approval</Button>
    </form>
  );
}
