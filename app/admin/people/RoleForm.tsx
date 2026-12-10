"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert, Button, Input, Label, Select } from "@/components/ui";
import { api } from "@/lib/client";

export function RoleForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("checker");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      await api("/api/admin/roles", { body: { email, role } });
      setMsg({ ok: true, text: `${email} is now ${role === "student" ? "a regular student" : `a ${role}`}.` });
      setEmail("");
      router.refresh();
    } catch (err) {
      setMsg({ ok: false, text: err instanceof Error ? err.message : "Failed." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-3 rounded-3xl border border-ink/10 bg-paper p-4 shadow-card sm:grid-cols-[1fr_12rem_auto] sm:items-end">
      <div><Label htmlFor="e">Email</Label><Input id="e" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="inspector@gmail.com" /></div>
      <div><Label htmlFor="r">Role</Label>
        <Select id="r" value={role} onChange={(e) => setRole(e.target.value)}>
          <option value="checker">Checker</option><option value="admin">Admin</option><option value="student">Student (remove access)</option>
        </Select></div>
      <Button type="submit" loading={busy}>Save</Button>
      {msg && <div className="sm:col-span-3"><Alert tone={msg.ok ? "green" : "red"}>{msg.text}</Alert></div>}
    </form>
  );
}
