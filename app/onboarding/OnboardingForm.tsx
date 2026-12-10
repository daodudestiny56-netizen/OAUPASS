"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert, Button, Input, Label } from "@/components/ui";
import { api } from "@/lib/client";

export function OnboardingForm({ defaultName, email, next }: { defaultName: string; email: string; next: string }) {
  const router = useRouter();
  const [form, setForm] = useState({ fullName: defaultName, phone: "", matricNo: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api("/api/onboarding", { body: { fullName: form.fullName, phone: form.phone, matricNo: form.matricNo || undefined } });
      router.replace(next);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-6 space-y-4">
      <div>
        <Label htmlFor="name">Full name</Label>
        <Input id="name" autoComplete="name" required value={form.fullName} onChange={set("fullName")} placeholder="Ayo Adeyemi" />
      </div>
      <div>
        <Label htmlFor="phone">Phone number</Label>
        <Input id="phone" type="tel" inputMode="tel" autoComplete="tel" required value={form.phone} onChange={set("phone")} placeholder="0801 234 5678" />
      </div>
      <div>
        <Label htmlFor="matric">Matric number <span className="font-normal text-ink/50">(optional)</span></Label>
        <Input id="matric" value={form.matricNo} onChange={set("matricNo")} placeholder="CSC/2022/1234" autoCapitalize="characters" />
      </div>
      <p className="text-sm text-ink/60">Signed in as {email}. We only keep what&apos;s needed to run your wallet.</p>
      {error && <Alert>{error}</Alert>}
      <Button type="submit" size="lg" className="w-full" loading={busy}>Create my wallet</Button>
    </form>
  );
}
