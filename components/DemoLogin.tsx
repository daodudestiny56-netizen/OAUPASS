"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client";
import { IconArrow } from "./icons";
import { Spinner } from "./ui";

const PERSONAS = [
  { id: "student", title: "Student", sub: "Ayo · has ₦3,700 to spend" },
  { id: "merchant", title: "Vendor", sub: "Mama Tolu's Kitchen" },
  { id: "checker", title: "TMC checker", sub: "Scan and verify passes" },
  { id: "admin", title: "Admin", sub: "Dashboard and payouts" },
] as const;

export function DemoLogin({ next }: { next?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function go(persona: string) {
    setBusy(persona);
    setError(null);
    try {
      const r = await api<{ next: string }>("/api/auth/demo", { body: { persona } });
      router.push(persona === "student" && next ? next : r.next);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not sign in.");
      setBusy(null);
    }
  }

  return (
    <div>
      <p className="mb-2 text-sm font-semibold text-ife-100/90">Try it with a demo account</p>
      <div className="grid grid-cols-2 gap-2">
        {PERSONAS.map((p) => (
          <button
            key={p.id}
            onClick={() => go(p.id)}
            disabled={busy !== null}
            className="group flex flex-col items-start rounded-2xl border border-white/20 bg-white/10 p-3 text-left text-white backdrop-blur transition hover:bg-white/20 disabled:opacity-60"
          >
            <span className="flex w-full items-center justify-between font-display text-lg font-bold">
              {p.title}
              {busy === p.id ? <Spinner className="size-4" /> : <IconArrow className="size-4 opacity-60 transition group-hover:translate-x-0.5" />}
            </span>
            <span className="text-xs text-ife-100/80">{p.sub}</span>
          </button>
        ))}
      </div>
      {error && <p className="mt-2 text-sm font-medium text-gold-300">{error}</p>}
    </div>
  );
}
