"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { StarRow } from "@/components/Stars";
import { Alert, Badge, Button, buttonClass, Card, timeAgo } from "@/components/ui";
import { api } from "@/lib/client";
import type { Review, ReviewSummary } from "@/lib/services/feedback";

const ROLE: Record<string, string> = { student: "Student", vendor: "Vendor", driver_tmc: "Driver / TMC", other: "Other" };

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <Card className="p-4">
      <p className="text-xs font-bold uppercase tracking-widest text-ink/50">{label}</p>
      <p className="font-display text-3xl font-extrabold">{value ? value.toFixed(1) : "-"}<span className="text-base font-semibold text-ink/40"> / 5</span></p>
      <StarRow value={value} />
    </Card>
  );
}

export function ReviewsBoard({ reviews, summary }: { reviews: Review[]; summary: ReviewSummary }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  const total = summary.count || 1;

  async function toggle(r: Review) {
    setBusy(r.id);
    setError(null);
    try {
      await api("/api/admin/reviews", { method: "PATCH", body: { id: r.id, approved: !r.approved } });
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold">Tester reviews</h1>
          <p className="text-ink/65">{summary.count} review{summary.count === 1 ? "" : "s"}. Approve a review to show it on the landing page (only if the tester agreed to be quoted).</p>
        </div>
        <div className="flex gap-2">
          <a href="/review" target="_blank" rel="noopener" className={buttonClass("outline", "sm")}>Open reviewers page</a>
          <a href="/api/admin/reviews?format=csv" download className={buttonClass("primary", "sm")}>Download CSV</a>
        </div>
      </div>

      {error && <Alert>{error}</Alert>}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Metric label="Overall" value={summary.avg.overall} />
        <Metric label="Ease of use" value={summary.avg.ease} />
        <Metric label="Speed" value={summary.avg.speed} />
        <Metric label="Trust" value={summary.avg.trust} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="mb-3 text-lg font-bold">Would they use it?</h2>
          {(["yes", "maybe", "no"] as const).map((k) => (
            <div key={k} className="mb-2 flex items-center gap-3 text-sm">
              <span className="w-14 font-semibold capitalize">{k}</span>
              <span className="h-3 flex-1 overflow-hidden rounded-full bg-ink/5">
                <span className={`block h-full rounded-full ${k === "yes" ? "bg-ife-600" : k === "maybe" ? "bg-gold-500" : "bg-clay"}`} style={{ width: `${(summary.wouldUse[k] / total) * 100}%` }} />
              </span>
              <span className="w-16 text-right tabular-nums">{summary.wouldUse[k]} ({Math.round((summary.wouldUse[k] / total) * 100)}%)</span>
            </div>
          ))}
        </Card>
        <Card>
          <h2 className="mb-3 text-lg font-bold">Who tested</h2>
          <div className="flex flex-wrap gap-2">
            {Object.entries(summary.byRole).map(([k, n]) => <Badge key={k} tone="green">{ROLE[k] ?? k}: {n}</Badge>)}
            {summary.count === 0 && <p className="text-sm text-ink/60">No reviews yet. Share the /review link with your testers.</p>}
          </div>
        </Card>
      </div>

      <ul className="space-y-3">
        {reviews.map((r) => (
          <li key={r.id} className="rounded-3xl border border-ink/10 bg-paper p-4 shadow-card">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="font-bold">{r.name || "Anonymous"} <span className="font-normal text-ink/55">· {ROLE[r.role] ?? r.role}{r.device ? ` · ${r.device}` : ""} · {timeAgo(r.at)}</span></p>
                <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-ink/65">
                  <span>Overall <StarRow value={r.overall} /></span>
                  <span>Ease {r.ease}/5</span><span>Speed {r.speed}/5</span><span>Trust {r.trust}/5</span>
                  <Badge tone={r.wouldUse === "yes" ? "green" : r.wouldUse === "maybe" ? "gold" : "red"}>would use: {r.wouldUse}</Badge>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {r.quoteOk ? <Badge tone="green">OK to quote</Badge> : <Badge tone="grey">private</Badge>}
                {r.approved && <Badge tone="gold">published</Badge>}
                {r.quoteOk && r.liked && <Button size="sm" variant={r.approved ? "outline" : "primary"} loading={busy === r.id} onClick={() => toggle(r)}>{r.approved ? "Unpublish" : "Publish"}</Button>}
              </div>
            </div>
            {r.liked && <p className="mt-3 text-ink/85"><span className="font-semibold">Liked: </span>{r.liked}</p>}
            {r.improve && <p className="mt-1 text-ink/85"><span className="font-semibold">Improve: </span>{r.improve}</p>}
            {r.contact && <p className="mt-2 text-xs text-ink/55">Contact: {r.contact}</p>}
          </li>
        ))}
      </ul>
    </div>
  );
}
