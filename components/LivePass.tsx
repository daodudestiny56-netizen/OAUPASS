"use client";

import Link from "next/link";
import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { currentWindow, rotatingCode, WINDOW_SECONDS } from "@/lib/signing";
import { formatNaira } from "@/lib/money";
import { IconCheck, IconX } from "./icons";
import { fmtClock, fmtMinutes, PulseBadge, useServerClock, useWakeLock } from "./proof";

export type LivePassProps = {
  tripId: string;
  receiptNo: string;
  amountKobo: number;
  busCode: string;
  busName: string;
  routeName: string | null;
  boardedAt: string;
  expiresAt: string;
  checkedAt: string | null;
  reversed: boolean;
  passSecret: string;
  colour: { name: string; hex: string };
  word: string;
  serverNow: string;
};

export function LivePass(p: LivePassProps) {
  useWakeLock();
  const now = useServerClock(p.serverNow);
  const remaining = new Date(p.expiresAt).getTime() - now;
  const expired = remaining <= 0 || p.reversed;
  const win = currentWindow(now);
  const [qr, setQr] = useState<string | null>(null);

  useEffect(() => {
    if (expired) return;
    let live = true;
    (async () => {
      const code = await rotatingCode(p.passSecret, win);
      const url = await QRCode.toDataURL(`${p.tripId}.${win}.${code}`, { margin: 1, scale: 6, errorCorrectionLevel: "M" });
      if (live) setQr(url);
    })();
    return () => {
      live = false;
    };
  }, [win, expired, p.passSecret, p.tripId]);

  const secondsLeft = WINDOW_SECONDS - (Math.floor(now / 1000) % WINDOW_SECONDS);

  return (
    <div
      className="relative mx-auto flex min-h-dvh max-w-md flex-col px-5 pb-8 pt-safe text-white"
      style={{ backgroundColor: expired ? "#4b5563" : p.colour.hex }}
    >
      <header className="flex items-center justify-between py-3">
        <span className="font-display text-sm font-extrabold tracking-[0.2em]">OAU PASS</span>
        <span className="tnum font-display text-2xl font-bold" aria-label="Current time">{fmtClock(now)}</span>
        <Link href="/home" aria-label="Close" className="grid size-9 place-items-center rounded-full bg-black/25">
          <IconX className="size-5" />
        </Link>
      </header>

      <div className="mt-2 flex flex-col items-center text-center">
        <PulseBadge>
          {expired ? <IconX className="size-10 text-gray-700" /> : <IconCheck className="size-12 text-[#16a34a]" />}
        </PulseBadge>
        <p className="mt-4 font-display text-6xl font-extrabold leading-none">
          {p.reversed ? "REFUNDED" : expired ? "EXPIRED" : "PAID"}
        </p>
        <p className="mt-6 text-sm font-bold uppercase tracking-[0.25em] text-white/80">Board</p>
        <p className="font-display text-[5.5rem] font-extrabold leading-[0.9] sm:text-[6.5rem]">{p.busName.toUpperCase()}</p>
        {p.routeName && <p className="mt-1 text-lg font-semibold text-white/90">{p.routeName}</p>}
      </div>

      <div className="mt-6 rounded-3xl bg-black/25 p-4 text-center">
        <p className="text-xs font-bold uppercase tracking-[0.25em] text-white/75">Today&apos;s code</p>
        <p className="font-display text-4xl font-extrabold">
          {p.colour.name} · {p.word}
        </p>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 text-center">
        <div className="rounded-2xl bg-black/20 p-3">
          <p className="text-xs font-bold uppercase tracking-widest text-white/75">Boarded</p>
          <p className="tnum font-display text-2xl font-bold">{fmtClock(new Date(p.boardedAt).getTime()).slice(0, 5)}</p>
        </div>
        <div className="rounded-2xl bg-black/20 p-3">
          <p className="text-xs font-bold uppercase tracking-widest text-white/75">{expired ? "Expired" : "Expires in"}</p>
          <p className="tnum font-display text-2xl font-bold">{expired ? "--:--" : fmtMinutes(remaining)}</p>
        </div>
      </div>

      <div className="mt-4 flex items-center gap-4 rounded-3xl bg-black/25 p-3">
        <div className="relative size-28 shrink-0 overflow-hidden rounded-2xl bg-white">
          {qr && !expired ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={qr} alt="Pass QR for inspectors" className="size-full" style={{ imageRendering: "pixelated" }} />
          ) : (
            <div className="grid size-full place-items-center text-xs font-bold text-gray-500">{expired ? "Expired" : "…"}</div>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-display text-lg font-bold leading-tight">For inspectors</p>
          <p className="text-sm text-white/80">This code changes every 30 seconds.</p>
          {!expired && (
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/25">
              <div className="h-full bg-white transition-[width] duration-1000 ease-linear" style={{ width: `${(secondsLeft / WINDOW_SECONDS) * 100}%` }} />
            </div>
          )}
          {p.checkedAt && (
            <p className="mt-2 inline-flex items-center gap-1 rounded-full bg-white/90 px-2.5 py-1 text-xs font-bold text-gray-900">
              <IconCheck className="size-3.5" /> Checked {fmtClock(new Date(p.checkedAt).getTime()).slice(0, 5)}
            </p>
          )}
        </div>
      </div>

      <p className="mt-auto pt-6 text-center text-sm text-white/80">
        {formatNaira(p.amountKobo)} · Receipt {p.receiptNo}
      </p>
    </div>
  );
}
