"use client";

import { useEffect, useRef, useState } from "react";
import { Spinner } from "./ui";

type Props = {
  onResult: (text: string) => void;
  /** Called when the camera can't be used, so the page can show a typing fallback. */
  onUnavailable?: (reason: string) => void;
  className?: string;
};

/** Full-bleed camera QR scanner (qr-scanner: native BarcodeDetector where available, WASM worker otherwise). */
export function Scanner({ onResult, onUnavailable, className }: Props) {
  const video = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<"starting" | "ready" | "error">("starting");
  const [message, setMessage] = useState("");
  const handler = useRef(onResult);
  const unavailable = useRef(onUnavailable);
  useEffect(() => {
    handler.current = onResult;
    unavailable.current = onUnavailable;
  });

  useEffect(() => {
    let stopped = false;
    let scanner: { stop: () => void; destroy: () => void } | null = null;
    let lastText = "";
    let lastAt = 0;

    (async () => {
      const QrScanner = (await import("qr-scanner")).default;
      if (stopped || !video.current) return;
      if (!(await QrScanner.hasCamera())) throw new Error("No camera found on this device.");
      const s = new QrScanner(
        video.current,
        (r) => {
          const now = Date.now();
          if (r.data === lastText && now - lastAt < 2500) return; // debounce repeat reads
          lastText = r.data;
          lastAt = now;
          if (navigator.vibrate) navigator.vibrate(40);
          handler.current(r.data);
        },
        { preferredCamera: "environment", maxScansPerSecond: 10, highlightScanRegion: true, highlightCodeOutline: true, returnDetailedScanResult: true },
      );
      scanner = s;
      await s.start();
      if (!stopped) setState("ready");
    })().catch((e: unknown) => {
      if (stopped) return;
      const name = e instanceof Error ? e.name : "";
      const msg =
        name === "NotAllowedError" || String(e).includes("Permission")
          ? "Camera permission was denied. Allow camera access in your browser settings, or type the code instead."
          : e instanceof Error && e.message
            ? e.message
            : "We couldn't start the camera.";
      setMessage(msg);
      setState("error");
      unavailable.current?.(msg);
    });

    return () => {
      stopped = true;
      scanner?.stop();
      scanner?.destroy();
    };
  }, []);

  return (
    <div className={`relative overflow-hidden rounded-[2rem] border-2 border-ink bg-ife-950 ${className ?? ""}`}>
      <video ref={video} className="size-full object-cover" muted playsInline />
      {state === "starting" && (
        <div className="absolute inset-0 grid place-items-center text-white">
          <Spinner className="size-10" />
        </div>
      )}
      {state === "error" && (
        <div className="absolute inset-0 grid place-items-center p-6 text-center text-white">
          <p className="font-medium">{message}</p>
        </div>
      )}
      {state === "ready" && (
        <p className="absolute inset-x-0 bottom-3 text-center text-sm font-semibold text-white drop-shadow">
          Point at the OAU Pass sticker
        </p>
      )}
    </div>
  );
}
