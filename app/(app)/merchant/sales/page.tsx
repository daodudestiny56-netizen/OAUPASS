import { Empty, Money, PageTitle, buttonClass, clock } from "@/components/ui";
import { requirePage } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { salesSummary } from "@/lib/services/merchant";

export const metadata = { title: "Sales" };

const dayLabel = (d: string) =>
  new Date(`${d}T12:00:00Z`).toLocaleDateString("en-NG", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

export default async function SalesPage() {
  const user = await requirePage("/merchant/sales");
  const s = await salesSummary(await getDb(), user.id, 7);
  const max = Math.max(1, ...s.days.map((d) => d.kobo));
  const total = s.days.reduce((a, d) => a + d.kobo, 0);
  return (
    <div className="animate-rise space-y-5">
      <PageTitle title="Sales" sub="Last 7 days, after any fees." action={<a href="/api/merchant/sales?format=csv&days=7" download className={buttonClass("outline", "sm")}>Download CSV</a>} />
      <div className="rounded-3xl border border-ink/10 bg-paper p-5 shadow-card">
        <p className="text-sm font-semibold text-ink/60">Total</p>
        <Money kobo={total} className="text-4xl" />
        {s.days.length === 0 ? (
          <p className="mt-3 text-sm text-ink/60">No sales yet.</p>
        ) : (
          <ul className="mt-4 space-y-2">
            {s.days.map((d) => (
              <li key={d.day} className="flex items-center gap-3 text-sm">
                <span className="w-24 shrink-0 font-semibold text-ink/70">{dayLabel(d.day)}</span>
                <span className="h-3 flex-1 overflow-hidden rounded-full bg-ink/5">
                  <span className="block h-full rounded-full bg-ife-600" style={{ width: `${Math.max(3, (d.kobo / max) * 100)}%` }} />
                </span>
                <Money kobo={d.kobo} className="w-24 text-right text-base" />
              </li>
            ))}
          </ul>
        )}
      </div>
      <section>
        <h2 className="mb-2 text-xl font-bold">Payments</h2>
        {s.items.length === 0 ? (
          <Empty title="Nothing yet" />
        ) : (
          <ul className="divide-y divide-ink/10 overflow-hidden rounded-3xl border border-ink/10 bg-paper shadow-card">
            {s.items.slice(0, 60).map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{t.kind === "reversal" ? `Refund · ${t.payer}` : t.payer}</span>
                  <span className="block truncate text-xs text-ink/55">{t.note ? `${t.note} · ` : ""}{clock(t.at)} · {t.receiptNo}</span>
                </span>
                <Money kobo={t.kind === "reversal" ? -(t.amountKobo - t.feeKobo) : t.amountKobo - t.feeKobo} signed className="text-lg" />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
