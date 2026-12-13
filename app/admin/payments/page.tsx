import { Badge, Money, timeAgo } from "@/components/ui";
import { requirePage } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { listPayments } from "@/lib/services/admin";

export const metadata = { title: "Top-ups" };
export const dynamic = "force-dynamic";

export default async function AdminPayments() {
  await requirePage("/admin/payments", ["admin"]);
  const rows = await listPayments(await getDb(), 200);
  return (
    <div className="space-y-4">
      <h1 className="text-3xl font-extrabold">Novac top-ups</h1>
      <div className="overflow-x-auto rounded-3xl border border-ink/10 bg-paper shadow-card">
        <table className="w-full min-w-[52rem] text-left text-sm">
          <thead className="bg-ife-50 text-xs uppercase tracking-wider text-ink/55">
            <tr><th className="p-3">Student</th><th>Reference</th><th>Amount</th><th>Status</th><th>Mode</th><th>Channel</th><th>Source</th><th className="pr-3">When</th></tr>
          </thead>
          <tbody className="divide-y divide-ink/10">
            {rows.map((p) => (
              <tr key={p.reference}>
                <td className="p-3 font-semibold">{p.name}<span className="block text-xs font-normal text-ink/50">{p.email}</span></td>
                <td className="max-w-[11rem] truncate text-xs text-ink/70" title={p.reference}>{p.reference}</td>
                <td><Money kobo={p.amountKobo} className="text-base" /></td>
                <td>
                  <Badge tone={p.status === "successful" ? "green" : p.status === "pending" ? "gold" : "red"}>{p.status}</Badge>
                  {p.flagged && <span className="mt-1 block text-xs font-semibold text-clay">{p.flagReason ?? "flagged"}</span>}
                </td>
                <td>{p.domain ?? "-"}</td>
                <td>{p.channel ?? "-"}</td>
                <td>{p.source === "virtual_account" ? "account number" : "checkout"}</td>
                <td className="pr-3 text-ink/60">{timeAgo(p.at)}</td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={8} className="p-6 text-center text-ink/60">No top-ups yet.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
