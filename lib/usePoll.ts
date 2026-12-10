"use client";
import { useEffect, useRef, useState } from "react";
import { api } from "./client";

/** Poll a JSON endpoint. Pauses while the tab is hidden and refreshes the moment it's visible again. */
export function usePoll<T>(url: string, initial: T, intervalMs: number, onData?: (next: T, prev: T) => void) {
  const [data, setData] = useState<T>(initial);
  const [failed, setFailed] = useState(false);
  const last = useRef<T>(initial);
  const cb = useRef(onData);
  useEffect(() => {
    cb.current = onData;
  });

  useEffect(() => {
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    const run = async () => {
      if (stop) return;
      if (document.visibilityState === "visible") {
        try {
          const next = await api<T>(url);
          if (stop) return;
          cb.current?.(next, last.current);
          last.current = next;
          setData(next);
          setFailed(false);
        } catch {
          if (!stop) setFailed(true);
        }
      }
      timer = setTimeout(run, intervalMs);
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        clearTimeout(timer);
        run();
      }
    };
    timer = setTimeout(run, intervalMs);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stop = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [url, intervalMs]);

  return { data, failed };
}
