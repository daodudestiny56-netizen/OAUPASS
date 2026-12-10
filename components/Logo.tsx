import { cx } from "@/lib/cx";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" className={cx("size-9", className)} aria-hidden>
      <rect width="40" height="40" rx="11" fill="#11643a" />
      <path d="M8 22 20 9l12 13-12 9z" fill="#f2b705" />
      <path d="M20 9v22" stroke="#0b3d25" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="20" cy="22" r="3.4" fill="#fffdf6" stroke="#0b3d25" strokeWidth="2" />
    </svg>
  );
}

export function Logo({ light, className }: { light?: boolean; className?: string }) {
  return (
    <span className={cx("inline-flex items-center gap-2", className)}>
      <LogoMark />
      <span className={cx("font-display text-xl font-extrabold tracking-tight", light ? "text-white" : "text-ife-900")}>
        OAU <span className={light ? "text-gold-400" : "text-ife-600"}>Pass</span>
      </span>
    </span>
  );
}
