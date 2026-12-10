"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx } from "@/lib/cx";

const LINKS = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/payees", label: "Buses & shops", key: "payees" as const },
  { href: "/admin/payments", label: "Top-ups" },
  { href: "/admin/settlements", label: "Payouts", key: "settlements" as const },
  { href: "/admin/reports", label: "Reports", key: "reports" as const },
  { href: "/admin/reviews", label: "Reviews" },
  { href: "/admin/stickers", label: "Stickers" },
  { href: "/admin/people", label: "People" },
];

export function AdminNav({ pending }: { pending: { payees: number; settlements: number; reports: number } }) {
  const path = usePathname();
  return (
    <nav aria-label="Admin" className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-3 pb-2">
      {LINKS.map((l) => {
        const active = l.href === "/admin" ? path === "/admin" : path.startsWith(l.href);
        const n = l.key ? pending[l.key] : 0;
        return (
          <Link
            key={l.href}
            href={l.href}
            aria-current={active ? "page" : undefined}
            className={cx("flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-sm font-bold", active ? "bg-ife-700 text-white" : "text-ink/70 hover:bg-ife-100")}
          >
            {l.label}
            {n > 0 && <span className="grid min-w-5 place-items-center rounded-full bg-gold-500 px-1.5 text-xs font-extrabold text-ife-950">{n}</span>}
          </Link>
        );
      })}
    </nav>
  );
}
