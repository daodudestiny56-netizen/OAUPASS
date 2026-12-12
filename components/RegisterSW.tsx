"use client";

import { useEffect } from "react";

/** Registers the service worker that makes OAU Pass installable. Production only, so dev hot-reload is unaffected. */
export function RegisterSW() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
      // Not fatal: the site works the same without it, it just can't be installed.
    });
  }, []);
  return null;
}
