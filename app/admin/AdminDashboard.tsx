"use client";

import Link from "next/link";
import { IconCheck, IconX } from "@/components/icons";
import { Badge, Card, Money, clock, timeAgo } from "@/components/ui";
import { cx } from "@/lib/cx";
import { usePoll } from "@/lib/usePoll";
import type { Stats } from "@/lib/services/admin";

function Stat({ label, value, sub }: { label: string; value: React.ReactNode; sub?: string }) {
  return (
    <Card className="p-4">
      <p className="text-xs font-bold uppercase tracking-widest text-ink/50">{label}</p>
      <p className="mt-1 font-display text-3xl font-extrabold">{value}</p>
      {sub && <p className="text-sm text-ink/60">{sub}</p>}
    </Card>
  );
}

export function AdminDashboard({ initial }: { initial: Stats }) {
  const { data: s, failed } = usePoll<Stats>("/api/admin/stats", initial, 5000);
  const peak = Math.max(1, ...s.perHour.map((h) => h.count));
  const hour = Number(new Date().toLocaleString("en-GB", { hour: "2-digit", hour12: false, timeZone: "Africa/Lagos" }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-extrabold sm:text-4xl">Today on campus</h1>
        <span className={cx("inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-sm font-bold", failed ? "bg-clay-soft text-clay" : "bg-ife-100 text-ife-800")}>
          <span className={cx("size-2 rounded-full", failed ? "bg-clay" : "animate-pulse bg-ife-500")} />
          {failed ? "Reconnecting…" : "Live"}
        </span>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_20rem]">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
          <Stat label="Shuttle trips" value={s.today.tripsCount} sub={`₦${(s.today.tripsKobo / 100).toLocaleString("en-NG")} in fares`} />
          <Stat label="Shop sales" value={s.today.salesCount} sub={`₦${(s.today.salesKobo / 100).toLocaleString("en-NG")}`} />
          <Stat label="Top-ups" value={<Money kobo={s.today.topupKobo} />} sub="through Novac" />
          <Stat label="Students paying" value={s.today.students} />
        </div>

        <div className="rounded-3xl border-2 border-ink p-5 text-white shadow-[0_4px_0_0_#0f1f17]" style={{ backgroundColor: s.code.hex }}>
          <p className="text-xs font-bold uppercase tracking-[0.25em] text-white/80">Brief drivers and sellers</p>
          <p className="mt-1 font-display text-4xl font-extrabold leading-none">{s.code.colour}</p>
          <p className="font-display text-4xl font-extrabold leading-tight">{s.code.word}</p>
          <p className="mt-1 text-sm text-white/85">Today&apos;s code ({s.code.date}). Changes at midnight.</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {s.pending.merchants > 0 && <Link href="/admin/payees"><Badge tone="gold">{s.pending.merchants} shop{s.pending.merchants > 1 ? "s" : ""} awaiting approval</Badge></Link>}
        {s.pending.settlements > 0 && <Link href="/admin/settlements"><Badge tone="gold">{s.pending.settlements} payout{s.pending.settlements > 1 ? "s" : ""} to process</Badge></Link>}
        {s.pending.reports > 0 && <Link href="/admin/reports"><Badge tone="red">{s.pending.reports} open report{s.pending.reports > 1 ? "s" : ""}</Badge></Link>}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <h2 className="mb-3 text-lg font-bold">Payments by hour</h2>
          <div className="flex h-40 items-end gap-1" role="img" aria-label="Payments per hour today">
            {s.perHour.map((h) => (
              <div key={h.hour} className="group flex h-full flex-1 flex-col items-center justify-end gap-1">
                <span className="text-[10px] font-bold text-ink/60 opacity-0 group-hover:opacity-100">{h.count || ""}</span>
                <div
                  className={cx("w-full rounded-t-md", h.hour === hour ? "bg-gold-500" : "bg-ife-600")}
                  style={{ height: `${h.count ? Math.max(6, (h.count / peak) * 100) : 2}%`, opacity: h.count ? 1 : 0.2 }}
                />
              </div>
            ))}
          </div>
          <div className="mt-1 flex justify-between text-xs text-ink/50"><span>12am</span><span>6am</span><span>12pm</span><span>6pm</span><span>11pm</span></div>
        </Card>

        <Card>
          <h2 className="mb-3 text-lg font-bold">Books</h2>
          <div className={cx("flex items-center gap-2 rounded-2xl px-3 py-2 font-bold", s.books.ok ? "bg-ife-100 text-ife-800" : "bg-clay-soft text-clay")}>
            {s.books.ok ? <IconCheck className="size-5" /> : <IconX className="size-5" />}
            {s.books.ok ? "Books balance" : "Mismatch. Investigate now"}
          </div>
          <dl className="mt-3 space-y-1.5 text-sm">
            {[["Top-ups in", s.books.topupsKobo], ["Paid out", s.books.settledKobo], ["Held in wallets", s.books.walletsKobo]].map(([k, v]) => (
              <div key={k as string} className="flex justify-between"><dt className="text-ink/60">{k}</dt><dd><Money kobo={v as number} className="text-base" /></dd></div>
            ))}
          </dl>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <h2 className="mb-3 text-lg font-bold">Busiest today</h2>
          {s.topPayees.length === 0 ? <p className="text-sm text-ink/60">No payments yet today.</p> : (
            <ul className="space-y-2">
              {s.topPayees.map((p) => (
                <li key={p.code} className="flex items-center justify-between gap-2 text-sm">
                  <span className="min-w-0 truncate font-semibold">{p.name}<span className="ml-1 text-ink/50">· {p.count}</span></span>
                  <Money kobo={p.kobo} className="text-base" />
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="lg:col-span-2">
          <h2 className="mb-3 text-lg font-bold">Latest payments</h2>
          <ul className="divide-y divide-ink/10">
            {s.latest.map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span className="min-w-0"><span className="block truncate font-semibold">{t.name}</span><span className="block truncate text-xs text-ink/55">{t.payer} · {clock(t.at)} · {t.receiptNo}</span></span>
                <Money kobo={t.kind === "reversal" ? -t.amountKobo : t.amountKobo} className={cx("text-base", t.kind === "reversal" && "text-clay")} />
              </li>
            ))}
            {s.latest.length === 0 && <li className="py-2 text-sm text-ink/60">Nothing yet.</li>}
          </ul>
        </Card>
      </div>

      <Card>
        <div className="mb-3 flex items-center justify-between"><h2 className="text-lg font-bold">Novac top-ups</h2><Link href="/admin/payments" className="text-sm font-bold text-ife-700">All</Link></div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-xs uppercase tracking-wider text-ink/50"><tr><th className="py-2 pr-3">Student</th><th className="pr-3">Amount</th><th className="pr-3">Status</th><th className="pr-3">Mode</th><th className="pr-3">Channel</th><th>When</th></tr></thead>
            <tbody className="divide-y divide-ink/10">
              {s.payments.map((p) => (
                <tr key={p.reference}>
                  <td className="py-2 pr-3 font-semibold">{p.who}</td>
                  <td className="pr-3"><Money kobo={p.amountKobo} className="text-base" /></td>
                  <td className="pr-3"><Badge tone={p.status === "successful" ? "green" : p.status === "pending" ? "gold" : "red"}>{p.status}{p.flagged ? " · flagged" : ""}</Badge></td>
                  <td className="pr-3">{p.domain ?? "-"}</td>
                  <td className="pr-3">{p.channel ?? "-"}</td>
                  <td className="text-ink/60">{timeAgo(p.at)}</td>
                </tr>
              ))}
              {s.payments.length === 0 && <tr><td colSpan={6} className="py-3 text-ink/60">No top-ups yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
