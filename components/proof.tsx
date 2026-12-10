"use client";
// Shared building blocks for the Live Pass and Live Receipt screens.
import { useEffect, useRef, useState } from "react";

/** A clock that follows the SERVER's time (phones often have the wrong time), ticking every second. */
export function useServerClock(serverNowIso: string): number {
  const offset = useRef(new Date(serverNowIso).getTime() - Date.now());
  const [now, setNow] = useState(() => new Date(serverNowIso).getTime());
  useEffect(() => {
    const tick = () => setNow(Date.now() + offset.current);
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);
  return now;
}

export function fmtClock(ms: number): string {
  return new Date(ms).toLocaleTimeString("en-GB", { hour12: false, timeZone: "Africa/Lagos" });
}

export function fmtMinutes(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

/** Keeps the screen on while a pass is displayed. Best effort. */
export function useWakeLock() {
  useEffect(() => {
    let lock: { release: () => Promise<void> } | null = null;
    const request = async () => {
      try {
        const nav = navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<{ release: () => Promise<void> }> } };
        lock = (await nav.wakeLock?.request("screen")) ?? null;
      } catch {
        // not supported or denied: fine
      }
    };
    request();
    const onVisible = () => document.visibilityState === "visible" && request();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      lock?.release().catch(() => {});
    };
  }, []);
}

/** Pulsing rings around a badge: a still screenshot of this is obviously frozen. */
export function PulseBadge({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative grid size-24 place-items-center">
      {[0, 0.8, 1.6].map((d) => (
        <span
          key={d}
          className="absolute inset-0 animate-ring rounded-full border-2 border-white/70"
          style={{ animationDelay: `${d}s` }}
        />
      ))}
      <span className="relative grid size-20 place-items-center rounded-full bg-white shadow-[0_4px_0_0_rgba(0,0,0,0.35)]">
        {children}
      </span>
    </div>
  );
}
