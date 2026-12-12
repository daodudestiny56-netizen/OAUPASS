"use client";

import { useState } from "react";
import { api } from "@/lib/client";
import { IconSignOut } from "./icons";
import { Spinner } from "./ui";

/**
 * Ends the session, then does a FULL page navigation to the landing page. A client-side router.replace()
 * can reuse cached pages from the signed-in session, which is what made sign-out look stale.
 */
export function SignOutButton({ className, label = "Sign out" }: { className?: string; label?: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function signOut() {
    setBusy(true);
    setError(null);
    try {
      await api("/api/auth/logout", { method: "POST", body: {} });
      window.location.replace("/");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not sign out. Check your connection and try again.");
      setBusy(false);
    }
  }

  return (
    <>
      <button onClick={signOut} disabled={busy} className={className}>
        {busy ? <Spinner className="size-5" /> : <IconSignOut className="size-5" />} {label}
      </button>
      {error && (
        <p role="alert" className="px-3 pb-2 text-xs font-semibold text-clay">
          {error}
        </p>
      )}
    </>
  );
}
