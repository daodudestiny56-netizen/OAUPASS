"use client";

import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/client";
import { formatNaira } from "@/lib/money";
import { IconCheck, IconX } from "./icons";
import { fmtClock, PulseBadge, useServerClock } from "./proof";

export type LiveReceiptProps = {
  txId: string;
  receiptNo: string;
  amountKobo: number;
  shopName: string;
  note: string | null;
  at: string;
  payer: string;
  isPayer: boolean;
  reversed: boolean;
  reported: boolean;
  colour: { name: string; hex: string };
  word: string;
  serverNow: string;
};

export function LiveReceipt(p: LiveReceiptProps) {
  const now = useServerClock(p.serverNow);
  const [reporting, setReporting] = useState(false);
  const [reason, setReason] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent">(p.reported ? "sent" : "idle");
  const [error, setError] = useState<string | null>(null);

  async function report() {
    setState("sending");
    setError(null);
    try {
      await api("/api/report", { body: { transactionId: p.txId, reason } });
      setState("sent");
      setReporting(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not send your report.");
      setState("idle");
    }
  }

  return (
    <div
      className="mx-auto flex min-h-dvh max-w-md flex-col px-5 pb-8 pt-safe text-white"
      style={{ backgroundColor: p.reversed ? "#4b5563" : p.colour.hex }}
    >
      <header className="flex items-center justify-between py-3">
        <span className="font-display text-sm font-extrabold tracking-[0.2em]">OAU PASS</span>
        <span className="tnum font-display text-2xl font-bold" aria-label="Current time">{fmtClock(now)}</span>
        <Link href={p.isPayer ? "/home" : "/merchant"} aria-label="Close" className="grid size-9 place-items-center rounded-full bg-black/25">
          <IconX className="size-5" />
        </Link>
      </header>

      <div className="mt-2 flex flex-col items-center text-center">
        <PulseBadge>
          {p.reversed ? <IconX className="size-10 text-gray-700" /> : <IconCheck className="size-12 text-[#16a34a]" />}
        </PulseBadge>
        <p className="mt-4 font-display text-6xl font-extrabold leading-none">{p.reversed ? "REFUNDED" : p.isPayer ? "PAID" : "RECEIVED"}</p>
        <p className="tnum mt-5 font-display text-[4.5rem] font-extrabold leading-none">{formatNaira(p.amountKobo)}</p>
        <p className="mt-3 text-sm font-bold uppercase tracking-[0.25em] text-white/80">{p.isPayer ? "to" : "from"}</p>
        <p className="font-display text-4xl font-extrabold leading-tight">{p.isPayer ? p.shopName : p.payer}</p>
        {p.note && <p className="mt-1 text-lg text-white/90">“{p.note}”</p>}
      </div>

      <div className="mt-6 rounded-3xl bg-black/25 p-4 text-center">
        <p className="text-xs font-bold uppercase tracking-[0.25em] text-white/75">Today&apos;s code</p>
        <p className="font-display text-4xl font-extrabold">{p.colour.name} · {p.word}</p>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 text-center">
        <div className="rounded-2xl bg-black/20 p-3">
          <p className="text-xs font-bold uppercase tracking-widest text-white/75">Time</p>
          <p className="tnum font-display text-2xl font-bold">{fmtClock(new Date(p.at).getTime()).slice(0, 5)}</p>
        </div>
        <div className="rounded-2xl bg-black/20 p-3">
          <p className="text-xs font-bold uppercase tracking-widest text-white/75">Receipt</p>
          <p className="tnum font-display text-2xl font-bold">{p.receiptNo}</p>
        </div>
      </div>

      <div className="mt-auto space-y-3 pt-6">
        {p.isPayer && !p.reversed && (
          state === "sent" ? (
            <p className="rounded-2xl bg-black/25 p-3 text-center text-sm font-semibold">Problem reported. Our team will review it.</p>
          ) : reporting ? (
            <div className="space-y-2 rounded-2xl bg-black/25 p-3">
              <label className="block text-sm font-semibold" htmlFor="why">What went wrong?</label>
              <textarea
                id="why"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                maxLength={300}
                rows={3}
                className="w-full rounded-xl p-3 text-ink outline-none"
                placeholder="e.g. I typed the wrong amount"
              />
              {error && <p className="text-sm font-semibold text-gold-300">{error}</p>}
              <div className="flex gap-2">
                <button onClick={report} disabled={reason.trim().length < 3 || state === "sending"} className="h-11 flex-1 rounded-xl bg-white font-bold text-ink disabled:opacity-50">
                  {state === "sending" ? "Sending…" : "Send report"}
                </button>
                <button onClick={() => setReporting(false)} className="h-11 rounded-xl px-4 font-bold text-white/90">Cancel</button>
              </div>
            </div>
          ) : (
            <button onClick={() => setReporting(true)} className="w-full text-center text-sm font-bold underline underline-offset-4 text-white/90">
              Report a problem with this payment
            </button>
          )
        )}
        <Link href={p.isPayer ? "/home" : "/merchant"} className="flex h-12 items-center justify-center rounded-2xl bg-white font-bold text-ink">
          Done
        </Link>
      </div>
    </div>
  );
}
