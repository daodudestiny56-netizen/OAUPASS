"use client";

import { useRef, useState } from "react";
import { cx } from "@/lib/cx";
import { IconArrow, IconCheck } from "./icons";
import { Spinner } from "./ui";

/** Slide to confirm. Also works with keyboard (Enter/Space) so it stays accessible. */
export function SlideToPay({
  label,
  onConfirm,
  busy,
  disabled,
}: {
  label: string;
  onConfirm: () => void;
  busy?: boolean;
  disabled?: boolean;
}) {
  const track = useRef<HTMLDivElement>(null);
  const [x, setX] = useState(0);
  const [drag, setDrag] = useState<{ startX: number; max: number } | null>(null);
  const HANDLE = 56;

  const maxX = () => (track.current?.clientWidth ?? 280) - HANDLE - 8;

  function start(e: React.PointerEvent) {
    if (busy || disabled) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    setDrag({ startX: e.clientX - x, max: maxX() });
  }
  function move(e: React.PointerEvent) {
    if (!drag) return;
    setX(Math.min(drag.max, Math.max(0, e.clientX - drag.startX)));
  }
  function end() {
    if (!drag) return;
    const done = x >= drag.max * 0.85;
    setDrag(null);
    if (done) {
      setX(drag.max);
      onConfirm();
    } else {
      setX(0);
    }
  }

  const pct = maxX() > 0 ? x / maxX() : 0;
  return (
    <div
      ref={track}
      className={cx(
        "relative h-16 select-none overflow-hidden rounded-full border-2 border-ink bg-ife-100 shadow-pop",
        (busy || disabled) && "opacity-70",
      )}
    >
      <div className="absolute inset-y-0 left-0 bg-ife-300" style={{ width: x + HANDLE + 4 }} />
      <p
        className="absolute inset-0 grid place-items-center pl-10 font-display text-lg font-bold text-ife-900"
        style={{ opacity: 1 - pct * 1.4 }}
      >
        {busy ? "Paying…" : label}
      </p>
      <div
        role="button"
        tabIndex={disabled || busy ? -1 : 0}
        aria-label={label}
        aria-disabled={disabled || busy}
        onKeyDown={(e) => {
          if ((e.key === "Enter" || e.key === " ") && !busy && !disabled) {
            e.preventDefault();
            onConfirm();
          }
        }}
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={end}
        onPointerCancel={end}
        className={cx(
          "absolute left-1 top-1 grid size-14 touch-none place-items-center rounded-full border-2 border-ink bg-ife-700 text-white",
          drag ? "cursor-grabbing" : "cursor-grab transition-transform duration-200",
        )}
        style={{ transform: `translateX(${x}px)` }}
      >
        {busy ? <Spinner /> : pct > 0.85 ? <IconCheck className="size-6" /> : <IconArrow className={cx("size-6", !drag && x === 0 && "animate-nudge")} />}
      </div>
    </div>
  );
}
