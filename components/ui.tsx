import Link from "next/link";
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from "react";
import { cx } from "@/lib/cx";
import { formatNaira } from "@/lib/money";

type Variant = "primary" | "gold" | "outline" | "ghost" | "danger";
type Size = "md" | "lg" | "sm";

const base =
  "inline-flex items-center justify-center gap-2 rounded-2xl font-semibold transition active:translate-y-px disabled:opacity-50 disabled:pointer-events-none select-none";
const variants: Record<Variant, string> = {
  primary: "bg-ife-700 text-white shadow-pop hover:bg-ife-800 border border-ink",
  gold: "bg-gold-500 text-ife-950 shadow-pop hover:bg-gold-400 border border-ink",
  outline: "bg-paper text-ink border border-ink/80 hover:bg-ife-50",
  ghost: "text-ife-800 hover:bg-ife-100/70",
  danger: "bg-clay text-white border border-ink shadow-pop hover:brightness-110",
};
const sizes: Record<Size, string> = { sm: "h-9 px-3 text-sm", md: "h-12 px-5 text-base", lg: "h-14 px-6 text-lg" };

export function buttonClass(variant: Variant = "primary", size: Size = "md", extra?: string) {
  return cx(base, variants[variant], sizes[size], extra);
}

export function Button({
  variant = "primary",
  size = "md",
  loading,
  className,
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size; loading?: boolean }) {
  return (
    <button className={buttonClass(variant, size, className)} disabled={loading || rest.disabled} {...rest}>
      {loading && <Spinner />}
      {children}
    </button>
  );
}

export function ButtonLink({
  href,
  variant = "primary",
  size = "md",
  className,
  children,
  prefetch,
}: {
  href: string;
  variant?: Variant;
  size?: Size;
  className?: string;
  children: ReactNode;
  prefetch?: boolean;
}) {
  return (
    <Link href={href} prefetch={prefetch} className={buttonClass(variant, size, className)}>
      {children}
    </Link>
  );
}

export function Spinner({ className }: { className?: string }) {
  return (
    <svg className={cx("size-5 animate-spin", className)} viewBox="0 0 24 24" fill="none" aria-hidden>
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity=".25" strokeWidth="3" />
      <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cx("rounded-3xl border border-ink/10 bg-paper p-5 shadow-card", className)}>{children}</div>;
}

const tones = {
  green: "bg-ife-100 text-ife-800",
  gold: "bg-gold-100 text-gold-700",
  red: "bg-clay-soft text-clay",
  grey: "bg-ink/5 text-ink/70",
};
export function Badge({ tone = "grey", children, className }: { tone?: keyof typeof tones; children: ReactNode; className?: string }) {
  return (
    <span className={cx("inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold", tones[tone], className)}>
      {children}
    </span>
  );
}

export function Money({ kobo, className, signed }: { kobo: number; className?: string; signed?: boolean }) {
  const text = formatNaira(Math.abs(kobo));
  const sign = signed ? (kobo > 0 ? "+" : kobo < 0 ? "−" : "") : kobo < 0 ? "−" : "";
  return (
    <span className={cx("tnum font-display font-semibold", className)}>
      {sign}
      {text}
    </span>
  );
}

export function Label({ children, htmlFor }: { children: ReactNode; htmlFor?: string }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-semibold text-ink/80">
      {children}
    </label>
  );
}

const field =
  "h-12 w-full rounded-2xl border border-ink/25 bg-paper px-4 text-base outline-none placeholder:text-ink/40 focus:border-ife-600 focus:ring-4 focus:ring-ife-200";

export function Input({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cx(field, className)} {...rest} />;
}

export function Select({ className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cx(field, "appearance-none bg-[length:1rem] pr-10", className)} {...rest}>
      {children}
    </select>
  );
}

export function Alert({ tone = "red", children }: { tone?: "red" | "green" | "gold"; children: ReactNode }) {
  const t = { red: "bg-clay-soft text-clay border-clay/30", green: "bg-ife-100 text-ife-800 border-ife-300", gold: "bg-gold-100 text-gold-700 border-gold-400" };
  return (
    <div role="alert" className={cx("rounded-2xl border px-4 py-3 text-sm font-medium", t[tone])}>
      {children}
    </div>
  );
}

export function PageTitle({ title, sub, action }: { title: string; sub?: string; action?: ReactNode }) {
  return (
    <div className="mb-5 flex items-end justify-between gap-3">
      <div>
        <h1 className="text-3xl font-bold leading-tight">{title}</h1>
        {sub && <p className="mt-1 text-ink/70">{sub}</p>}
      </div>
      {action}
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-3xl border border-dashed border-ink/25 p-8 text-center">
      <p className="font-display text-lg font-semibold">{title}</p>
      {children && <div className="mt-1 text-sm text-ink/70">{children}</div>}
    </div>
  );
}

export const CATEGORY_LABEL: Record<string, string> = {
  food: "Food",
  provisions: "Provisions",
  print: "Print & copy",
  salon: "Hair & beauty",
  laundry: "Laundry",
  snacks: "Snacks & water",
  stationery: "Stationery",
  transport: "Shuttle",
  other: "Other",
};

export function timeAgo(iso: string): string {
  const s = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 45) return "just now";
  if (s < 3600) return `${Math.max(1, Math.round(s / 60))} min ago`;
  if (s < 86400) return `${Math.round(s / 3600)} hr ago`;
  return new Date(iso).toLocaleDateString("en-NG", { day: "numeric", month: "short" });
}

export function clock(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-NG", { hour: "2-digit", minute: "2-digit", hour12: true, timeZone: "Africa/Lagos" });
}
