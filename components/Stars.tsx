"use client";

import { cx } from "@/lib/cx";

function Star({ filled, className }: { filled: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <path
        d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4L2.8 9.5l6.4-.8z"
        fill={filled ? "#f2b705" : "none"}
        stroke={filled ? "#0f1f17" : "rgba(15,31,23,0.35)"}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Accessible 1-5 star input (a radio group). */
export function StarInput({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex items-center gap-1">
      {[1, 2, 3, 4, 5].map((n) => (
        <button
          key={n}
          type="button"
          role="radio"
          aria-checked={value === n}
          aria-label={`${n} star${n > 1 ? "s" : ""}`}
          onClick={() => onChange(n)}
          className={cx("rounded-lg p-0.5 transition active:scale-90", value >= n ? "" : "hover:bg-gold-100")}
        >
          <Star filled={value >= n} className="size-9" />
        </button>
      ))}
    </div>
  );
}

/** Read-only stars for displaying a rating. */
export function StarRow({ value, className }: { value: number; className?: string }) {
  return (
    <span className={cx("inline-flex", className)} role="img" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} filled={value >= n - 0.25} className="size-4" />
      ))}
    </span>
  );
}
