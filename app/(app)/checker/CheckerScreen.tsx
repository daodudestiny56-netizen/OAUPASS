"use client";

import { useRef, useState } from "react";
import { IconCheck, IconX } from "@/components/icons";
import { Scanner } from "@/components/Scanner";
import { Button } from "@/components/ui";
import { api } from "@/lib/client";
import { cx } from "@/lib/cx";
import type { CheckVerdict } from "@/lib/services/check";

export function CheckerScreen() {
  const [verdict, setVerdict] = useState<CheckVerdict | null>(null);
  const [error, setError] = useState<string | null>(null);
  const busy = useRef(false);

  async function onScan(code: string) {
    if (busy.current || verdict) return;
    busy.current = true;
    setError(null);
    try {
      const r = await api<CheckVerdict>("/api/check", { body: { code } });
      setVerdict(r);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not check this pass.");
    } finally {
      busy.current = false;
    }
  }

  if (verdict) {
    const ok = verdict.valid;
    return (
      <div className={cx("animate-rise rounded-[2rem] border-2 border-ink p-6 text-center text-white shadow-[0_4px_0_0_#0f1f17]", ok ? "bg-ife-600" : "bg-clay")}>
        <span className="mx-auto grid size-20 place-items-center rounded-full bg-white">
          {ok ? <IconCheck className="size-10 text-ife-600" /> : <IconX className="size-10 text-clay" />}
        </span>
        <p className="mt-3 font-display text-5xl font-extrabold">{ok ? "VALID" : "NOT VALID"}</p>
        {verdict.valid ? (
          <div className="mt-4 space-y-1">
            <p className="font-display text-4xl font-extrabold">{verdict.bus}</p>
            {verdict.route && <p className="text-white/90">{verdict.route}</p>}
            <p className="text-lg font-semibold">{verdict.passenger}</p>
            <p className="text-sm text-white/80">
              Boarded {new Date(verdict.boardedAt).toLocaleTimeString("en-NG", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lagos" })} · {verdict.receiptNo}
            </p>
          </div>
        ) : (
          <div className="mt-4">
            <p className="text-xl font-bold">{verdict.message}</p>
            {verdict.at && <p className="mt-1 text-white/85">{new Date(verdict.at).toLocaleTimeString("en-NG", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lagos" })}</p>}
          </div>
        )}
        <Button variant="outline" size="lg" className="mt-6 w-full" onClick={() => setVerdict(null)}>Scan next pass</Button>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <Scanner className="aspect-[3/4] w-full" onResult={onScan} />
      {error && <p role="alert" className="rounded-2xl bg-clay-soft px-4 py-3 text-sm font-semibold text-clay">{error}</p>}
    </div>
  );
}
