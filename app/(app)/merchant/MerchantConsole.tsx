"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { Alert, Badge, ButtonLink, Money, clock, timeAgo } from "@/components/ui";
import { IconArrow, IconCheck } from "@/components/icons";
import { enableChime, playChime } from "@/lib/chime";
import { cx } from "@/lib/cx";
import { usePoll } from "@/lib/usePoll";
import type { FeedItem, OwnedPayee } from "@/lib/services/merchant";

type Overview = { payees: OwnedPayee[]; feed: FeedItem[]; serverTime: string };

export function MerchantConsole({ initial }: { initial: Overview }) {
  const [sound, setSound] = useState(false);
  const fresh = useRef<Set<number>>(new Set());
  const soundOn = useRef(false);
  const [, bump] = useState(0);

  const { data, failed } = usePoll<Overview>("/api/merchant/overview", initial, 3000, (next, prev) => {
    const known = new Set(prev.feed.map((f) => f.seq));
    const added = next.feed.filter((f) => !known.has(f.seq) && f.kind !== "reversal");
    if (added.length) {
      added.forEach((f) => fresh.current.add(f.seq));
      if (soundOn.current) playChime();
      bump((n) => n + 1);
      setTimeout(() => {
        added.forEach((f) => fresh.current.delete(f.seq));
        bump((n) => n + 1);
      }, 4000);
    }
  });

  const total = data.payees.reduce((s, p) => s + p.todayKobo, 0);
  const count = data.payees.reduce((s, p) => s + p.todayCount, 0);
  const balance = data.payees.reduce((s, p) => s + p.withdrawableKobo, 0);
  const clearing = data.payees.reduce((s, p) => s + (p.balanceKobo - p.withdrawableKobo), 0);
  const held = data.payees.reduce((s, p) => s + p.heldKobo, 0);
  const pending = data.payees.filter((p) => p.state === "pending");
  const suspended = data.payees.filter((p) => p.state === "suspended");
  const canCharge = data.payees.some((p) => p.state === "active");

  function toggleSound() {
    const next = !sound;
    if (next) enableChime();
    soundOn.current = next;
    setSound(next);
    if (next) playChime();
  }

  return (
    <div className="space-y-5 animate-rise">
      <section className="adire rounded-[2rem] border border-ink p-5 text-white shadow-[0_4px_0_0_#0f1f17]">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-ife-100/90">{data.payees.map((p) => p.name).join(" · ")}</p>
            <p className="mt-2 text-xs font-bold uppercase tracking-widest text-ife-200">Today</p>
            <Money kobo={total} className="block text-5xl font-extrabold" />
            <p className="text-sm text-ife-100/90">{count} {count === 1 ? "payment" : "payments"}</p>
          </div>
          <button
            onClick={toggleSound}
            aria-pressed={sound}
            className={cx("shrink-0 rounded-full border px-3 py-1.5 text-xs font-bold", sound ? "border-ink bg-gold-500 text-ife-950" : "border-white/40 text-white")}
          >
            {sound ? "Sound on" : "Turn sound on"}
          </button>
        </div>
        <div className="mt-4 flex items-end justify-between border-t border-white/15 pt-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-ife-200">Available to withdraw</p>
            <Money kobo={balance} className="text-2xl" />
            {clearing > 0 && <p className="text-xs text-ife-100/80">+ <Money kobo={clearing} className="text-xs" /> clearing</p>}
            {held > 0 && <p className="text-xs text-ife-100/80">+ <Money kobo={held} className="text-xs" /> being paid out</p>}
          </div>
          <Link href="/merchant/settle" className="inline-flex items-center gap-1 text-sm font-bold text-gold-300">
            Withdraw <IconArrow className="size-4" />
          </Link>
        </div>
      </section>

      {pending.length > 0 && <Alert tone="gold">{pending.map((p) => p.name).join(", ")}: waiting for OAU Pass approval. You&apos;ll be able to accept payments once approved.</Alert>}
      {suspended.length > 0 && <Alert>{suspended.map((p) => p.name).join(", ")} is suspended. Contact OAU Pass support.</Alert>}

      <div className="grid grid-cols-2 gap-3">
        {canCharge ? (
          <ButtonLink href="/merchant/charge" variant="gold" size="lg">Charge</ButtonLink>
        ) : (
          <span className="grid h-14 place-items-center rounded-2xl border border-ink/20 bg-ink/5 font-semibold text-ink/40">Charge</span>
        )}
        <ButtonLink href="/merchant/sticker" variant="outline" size="lg">My sticker</ButtonLink>
        <ButtonLink href="/merchant/sales" variant="outline">Sales</ButtonLink>
        <ButtonLink href="/merchant/apply" variant="outline">Add a shop</ButtonLink>
      </div>

      <section>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-xl font-bold">Live payments</h2>
          <span className={cx("inline-flex items-center gap-1.5 text-xs font-bold", failed ? "text-clay" : "text-ife-700")}>
            <span className={cx("size-2 rounded-full", failed ? "bg-clay" : "bg-ife-500")} />
            {failed ? "Reconnecting…" : "Live"}
          </span>
        </div>
        {data.feed.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-ink/25 p-8 text-center">
            <p className="font-display text-lg font-semibold">Waiting for your first payment</p>
            <p className="mt-1 text-sm text-ink/65">Show customers your sticker. Payments appear here with a chime.</p>
          </div>
        ) : (
          <ul className="space-y-2">
            {data.feed.map((f) => {
              const refund = f.kind === "reversal";
              return (
                <li
                  key={f.seq}
                  className={cx(
                    "flex items-center gap-3 rounded-2xl border border-ink/10 bg-paper px-4 py-3 shadow-card",
                    fresh.current.has(f.seq) && "animate-chime border-gold-500",
                  )}
                >
                  <span className={cx("grid size-10 shrink-0 place-items-center rounded-full", refund ? "bg-clay-soft text-clay" : "bg-ife-100 text-ife-700")}>
                    <IconCheck className="size-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{refund ? `Refund to ${f.payer}` : f.payer}</span>
                    <span className="block truncate text-xs text-ink/55">
                      {f.note ? `“${f.note}” · ` : ""}
                      {clock(f.at)} · {timeAgo(f.at)}
                      {data.payees.length > 1 ? ` · ${f.shop}` : ""}
                    </span>
                  </span>
                  <span className="text-right">
                    <Money kobo={refund ? -f.netKobo : f.netKobo} signed className={cx("text-xl", refund ? "text-clay" : "text-ife-700")} />
                    {f.amountKobo !== f.netKobo && !refund && <Badge tone="grey">fee {Math.round(((f.amountKobo - f.netKobo) / f.amountKobo) * 100)}%</Badge>}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
