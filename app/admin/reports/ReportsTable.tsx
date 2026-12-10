"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert, Badge, Button, Money, timeAgo } from "@/components/ui";
import { api } from "@/lib/client";

type Row = { id: number; transactionId: string; reason: string; status: string; at: string; reporter: string; receiptNo: string; amountKobo: number; shop: string; reversed: boolean };

export function ReportsTable({ rows }: { rows: Row[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run(id: number, fn: () => Promise<unknown>) {
    setBusy(id);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed.");
    } finally {
      setBusy(null);
      router.refresh();
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-3xl font-extrabold">Problem reports</h1>
        <p className="text-ink/65">Reversing a payment moves the money back from the seller to the student.</p>
      </div>
      {error && <Alert>{error}</Alert>}
      <ul className="space-y-3">
        {rows.map((r) => (
          <li key={r.id} className="rounded-3xl border border-ink/10 bg-paper p-4 shadow-card">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-bold">{r.shop} · <Money kobo={r.amountKobo} className="text-base" /> <span className="font-normal text-ink/55">· {r.receiptNo}</span></p>
                <p className="mt-1 text-ink/80">“{r.reason}”</p>
                <p className="mt-1 text-xs text-ink/55">{r.reporter} · {timeAgo(r.at)}</p>
              </div>
              <div className="flex items-center gap-2">
                <Badge tone={r.status === "open" ? "gold" : r.status === "resolved" ? "green" : "grey"}>{r.status}</Badge>
                {r.reversed && <Badge tone="red">reversed</Badge>}
              </div>
            </div>
            {r.status === "open" && (
              <div className="mt-3 flex flex-wrap gap-2">
                {!r.reversed && (
                  <Button size="sm" variant="danger" loading={busy === r.id} onClick={() => confirm("Reverse this payment and refund the student?") && run(r.id, () => api("/api/admin/reports", { body: { transactionId: r.transactionId, reason: r.reason.slice(0, 160) } }))}>
                    Reverse payment
                  </Button>
                )}
                <Button size="sm" variant="outline" onClick={() => run(r.id, () => api("/api/admin/reports", { method: "PATCH", body: { reportId: r.id, action: "resolve" } }))}>Mark resolved</Button>
                <Button size="sm" variant="ghost" onClick={() => run(r.id, () => api("/api/admin/reports", { method: "PATCH", body: { reportId: r.id, action: "reject" } }))}>Dismiss</Button>
              </div>
            )}
          </li>
        ))}
        {rows.length === 0 && <li className="rounded-3xl border border-dashed border-ink/25 p-8 text-center text-ink/60">No reports. All quiet.</li>}
      </ul>
    </div>
  );
}
