"use client";

import { useEffect } from "react";
import { Logo } from "@/components/Logo";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="mx-auto grid min-h-dvh max-w-md place-items-center px-6 text-center">
      <div>
        <Logo className="mb-8" />
        <h1 className="text-3xl font-extrabold">Something went wrong</h1>
        <p className="mt-2 text-ink/70">No money was moved by this error. Please try again.</p>
        {error.digest && <p className="mt-1 text-xs text-ink/45">Reference {error.digest}</p>}
        <button onClick={reset} className="mt-6 inline-flex h-12 items-center rounded-2xl border border-ink bg-ife-700 px-6 font-bold text-white shadow-pop">
          Try again
        </button>
      </div>
    </div>
  );
}
