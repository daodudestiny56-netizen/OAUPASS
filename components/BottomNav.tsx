"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx } from "@/lib/cx";
import { IconHome, IconList, IconScan, IconStore, IconWallet } from "./icons";

const items = [
  { href: "/home", label: "Home", Icon: IconHome },
  { href: "/places", label: "Places", Icon: IconStore },
  { href: "/pay", label: "Scan", Icon: IconScan, center: true },
  { href: "/activity", label: "Activity", Icon: IconList },
  { href: "/topup", label: "Top up", Icon: IconWallet },
];

export function BottomNav() {
  const path = usePathname();
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-ink/10 bg-paper/95 backdrop-blur pb-safe no-print"
    >
      <ul className="mx-auto flex max-w-md items-end justify-between px-3 pt-1.5">
        {items.map(({ href, label, Icon, center }) => {
          const active = path === href || (href !== "/home" && path.startsWith(href));
          return (
            <li key={href} className="flex-1">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cx("flex flex-col items-center gap-0.5 py-1 text-xs font-semibold", active ? "text-ife-700" : "text-ink/55")}
              >
                {center ? (
                  <span className="-mt-7 grid size-14 place-items-center rounded-full border border-ink bg-gold-500 text-ife-950 shadow-pop">
                    <Icon className="size-7" />
                  </span>
                ) : (
                  <Icon className="size-6" />
                )}
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
