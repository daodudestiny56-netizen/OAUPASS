"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert, Badge, Button, Money, timeAgo } from "@/components/ui";
import { api } from "@/lib/client";
import type { SettlementRow } from "@/lib/services/merchant";

const TONE: Record<string, "gold" | "green" | "red"> = { requested: "gold", processing: "gold", paid: "green", rejected: "red" };

export function SettlementsTable({ rows }: { rows: SettlementRow[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function act(id: string, action: "send_novac" | "mark_paid" | "reject", extra: object = {}) {
    setBusy(id + action);
    setError(null);
    try {
      await api("/api/admin/settlements", { body: { settlementId: id, action, ...extra } });
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed.");
      router.refresh();
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-3xl font-extrabold">Seller payouts</h1>
        <p className="text-ink/65">Send each payout through Novac, or pay it from your bank. Tap Mark paid only after you have confirmed the money arrived.</p>
      </div>
      {error && <Alert>{error}</Alert>}
      <div className="overflow-x-auto rounded-3xl border border-ink/10 bg-paper shadow-card">
        <table className="w-full min-w-[52rem] text-left text-sm">
          <thead className="bg-ife-50 text-xs uppercase tracking-wider text-ink/55">
            <tr><th className="p-3">Seller</th><th>Amount</th><th>Pay to</th><th>Status</th><th>Requested</th><th className="pr-3 text-right">Actions</th></tr>
          </thead>
          <tbody className="divide-y divide-ink/10">
            {rows.map((s) => {
              const open = s.status === "requested" || s.status === "processing";
              return (
                <tr key={s.id} className="align-top">
                  <td className="p-3 font-semibold">{s.payeeName}</td>
                  <td><Money kobo={s.amountKobo} className="text-base" /></td>
                  <td>{s.bank.bank_name}<span className="block text-xs text-ink/60">{s.bank.account_number} · {s.bank.account_name}</span></td>
                  <td><Badge tone={TONE[s.status] ?? "gold"}>{s.status}</Badge>{s.transferRef && <span className="mt-1 block max-w-[10rem] truncate text-xs text-ink/55" title={s.transferRef}>{s.transferRef}</span>}</td>
                  <td className="text-ink/60">{timeAgo(s.requestedAt)}</td>
                  <td className="pr-3">
                    {open && (
                      <div className="flex flex-wrap justify-end gap-1.5">
                        {s.status === "requested" && <Button size="sm" loading={busy === s.id + "send_novac"} onClick={() => confirm(`Send ${(s.amountKobo / 100).toLocaleString("en-NG")} NGN to ${s.bank.account_name} via Novac?`) && act(s.id, "send_novac")}>Pay via Novac</Button>}
                        <Button size="sm" variant="outline" loading={busy === s.id + "mark_paid"} onClick={() => { const ref = prompt("Confirm the transfer succeeded, then enter its reference (from your bank or the Novac dashboard)", s.transferRef ?? ""); if (ref) act(s.id, "mark_paid", { transferRef: ref }); }}>Mark paid</Button>
                        <Button size="sm" variant="ghost" loading={busy === s.id + "reject"} onClick={() => { const processing = s.status === "processing"; if (processing && !confirm("This payout may already have been sent. Have you checked the Novac dashboard and confirmed the transfer FAILED? If it was sent, rejecting lets the seller withdraw the money again.")) return; const r = prompt("Reason for rejecting (the money returns to the seller's balance)"); if (r !== null) act(s.id, "reject", { reason: r, confirmFailed: processing }); }}>Reject</Button>
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
            {rows.length === 0 && <tr><td colSpan={6} className="p-6 text-center text-ink/60">No payout requests yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
