"use client";

import { useEffect, useState } from "react";

type InstallEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

function isStandalone(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isIos(): boolean {
  const ua = navigator.userAgent;
  // iPadOS 13+ reports itself as a Mac, so also check for touch.
  return /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
}

/**
 * The install entry point. Lives on the landing page only: once the app is installed it opens straight into
 * the dashboard, and signing out is the only way back to the landing page.
 */
export function InstallApp() {
  const [event, setEvent] = useState<InstallEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [ios, setIos] = useState(false);
  const [waited, setWaited] = useState(false);
  const [standalone, setStandalone] = useState(true); // assume yes until measured, so nothing flashes

  useEffect(() => {
    setStandalone(isStandalone());
    setIos(isIos());
    const onPrompt = (e: Event) => {
      e.preventDefault(); // keep the browser's mini-infobar out of the way; we show our own button
      setEvent(e as InstallEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setEvent(null);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    const t = setTimeout(() => setWaited(true), 2500);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
      clearTimeout(t);
    };
  }, []);

  async function install() {
    if (!event) return;
    await event.prompt();
    const choice = await event.userChoice.catch(() => null);
    if (choice?.outcome === "accepted") setInstalled(true);
    setEvent(null); // a prompt can only be used once
  }

  if (standalone) return null; // already running as the installed app

  if (installed) {
    return (
      <p role="status" className="rounded-2xl bg-white/10 px-4 py-3 text-sm font-semibold text-ife-100">
        OAU Pass is installed. Open it from your home screen.
      </p>
    );
  }

  if (event) {
    return (
      <div className="rounded-3xl border border-white/20 bg-white/10 p-4 backdrop-blur">
        <button
          onClick={install}
          className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl border border-ink bg-gold-500 text-lg font-bold text-ife-950 shadow-pop active:translate-y-px"
        >
          <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M12 3v12M7 10l5 5 5-5M5 20h14" />
          </svg>
          Install OAU Pass
        </button>
        <p className="mt-2 text-center text-xs text-ife-100/90">Free. Opens like a normal app, with no app store.</p>
      </div>
    );
  }

  if (ios) {
    return (
      <div className="rounded-3xl border border-white/20 bg-white/10 p-4 text-sm text-ife-100 backdrop-blur">
        <p className="font-display text-base font-bold text-white">Install on your iPhone</p>
        <ol className="mt-2 list-decimal space-y-1 pl-5">
          <li>Open this page in <span className="font-semibold text-white">Safari</span>.</li>
          <li>Tap the <span className="font-semibold text-white">Share</span> button <span aria-hidden>(the square with an arrow)</span>.</li>
          <li>Choose <span className="font-semibold text-white">Add to Home Screen</span>, then <span className="font-semibold text-white">Add</span>.</li>
        </ol>
      </div>
    );
  }

  if (waited) {
    return (
      <p className="rounded-2xl bg-white/10 px-4 py-3 text-sm text-ife-100">
        <span className="font-semibold text-white">Install the app:</span> open your browser menu and choose{" "}
        <span className="font-semibold text-white">Install app</span> or <span className="font-semibold text-white">Add to Home screen</span>.
      </p>
    );
  }
  return null;
}
