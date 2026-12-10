"use client";

import { useEffect, useRef, useState } from "react";
import { IconCheck, IconX } from "@/components/icons";
import { ButtonLink, Card, Money, Spinner } from "@/components/ui";
import { api } from "@/lib/client";

type Result = { status: "successful" | "pending" | "failed"; amountKobo: number; flagged: boolean };

/** Never trust the redirect's ?status=; ask our server, which verifies with Novac. */
export function ReturnStatus({ reference }: { reference: string }) {
  const [result, setResult] = useState<Result | null>(null);
  const [gaveUp, setGaveUp] = useState(false);
  const tries = useRef(0);

  useEffect(() => {
    if (!reference) return;
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      try {
        const r = await api<Result>(`/api/topup/verify?reference=${encodeURIComponent(reference)}`);
        if (stop) return;
        setResult(r);
        if (r.status !== "pending") return;
      } catch {
        // transient: keep trying
      }
      if (++tries.current >= 25) return setGaveUp(true);
      timer = setTimeout(poll, 2500);
    };
    poll();
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [reference]);

  if (!reference) {
    return (
      <Card className="mt-6 text-center">
        <p className="font-display text-xl font-bold">No payment to confirm</p>
        <ButtonLink href="/topup" className="mt-4">Top up</ButtonLink>
      </Card>
    );
  }

  if (result?.status === "successful") {
    return (
      <div className="mt-6 animate-rise text-center">
        <span className="mx-auto grid size-24 place-items-center rounded-full border-2 border-ink bg-ife-600 text-white shadow-pop">
          <IconCheck className="size-12" />
        </span>
        <h1 className="mt-5 text-4xl font-extrabold">Money added</h1>
        <Money kobo={result.amountKobo} className="mt-1 block text-5xl text-ife-700" />
        <div className="mt-8 grid gap-3">
          <ButtonLink href="/pay" variant="gold" size="lg">Scan to pay</ButtonLink>
          <ButtonLink href="/home" variant="outline">Back home</ButtonLink>
        </div>
      </div>
    );
  }

  if (result?.status === "failed") {
    return (
      <div className="mt-6 animate-rise text-center">
        <span className="mx-auto grid size-24 place-items-center rounded-full border-2 border-ink bg-clay text-white">
          <IconX className="size-12" />
        </span>
        <h1 className="mt-5 text-3xl font-extrabold">Payment didn&apos;t go through</h1>
        <p className="mt-2 text-ink/70">No money was taken. If your bank debited you, it will be returned.</p>
        <div className="mt-8 grid gap-3">
          <ButtonLink href="/topup" size="lg">Try again</ButtonLink>
          <ButtonLink href="/home" variant="outline">Back home</ButtonLink>
        </div>
      </div>
    );
  }

  return (
    <div className="mt-10 animate-rise text-center">
      {gaveUp ? (
        <>
          <h1 className="text-3xl font-extrabold">Still waiting for your bank</h1>
          <p className="mt-2 text-ink/70">
            {result?.flagged
              ? "This payment needs a quick review. We'll credit it as soon as it clears."
              : "This can take a few minutes. Your balance will update by itself once Novac confirms."}
          </p>
          <div className="mt-8 grid gap-3">
            <ButtonLink href="/home" size="lg">Back home</ButtonLink>
          </div>
        </>
      ) : (
        <>
          <Spinner className="mx-auto size-14 text-ife-600" />
          <h1 className="mt-5 text-3xl font-extrabold">Confirming your payment…</h1>
          <p className="mt-2 text-ink/70">Checking with Novac. Please don&apos;t close this page.</p>
        </>
      )}
    </div>
  );
}
