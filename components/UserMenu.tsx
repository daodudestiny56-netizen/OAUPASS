"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { IconMenu, IconX } from "./icons";
import { SignOutButton } from "./SignOutButton";

export function UserMenu({ name, role, hasShop }: { name: string; role: string; hasShop: boolean }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onClick = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, [open]);

  const link = "flex items-center gap-2 rounded-xl px-3 py-2.5 font-semibold hover:bg-ife-50";
  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label="Menu"
        className="grid size-10 place-items-center rounded-full border border-ink/15 bg-paper text-ife-800"
      >
        {open ? <IconX className="size-5" /> : <IconMenu className="size-5" />}
      </button>
      {open && (
        <div className="absolute right-0 top-12 z-40 w-60 animate-rise rounded-2xl border border-ink/15 bg-paper p-2 shadow-card">
          <p className="truncate px-3 py-2 text-sm text-ink/60">{name}</p>
          <Link href={hasShop ? "/merchant" : "/merchant/apply"} onClick={() => setOpen(false)} className={link}>
            {hasShop ? "My shop" : "Sell on OAU Pass"}
          </Link>
          {(role === "checker" || role === "admin") && (
            <Link href="/checker" onClick={() => setOpen(false)} className={link}>Check passes</Link>
          )}
          {role === "admin" && (
            <Link href="/admin" onClick={() => setOpen(false)} className={link}>Admin dashboard</Link>
          )}
          <Link href="/demo" onClick={() => setOpen(false)} className={link}>Demo &amp; judge mode</Link>
          <Link href="/review" onClick={() => setOpen(false)} className={link}>Leave a review</Link>
          <SignOutButton className={`${link} w-full text-clay disabled:opacity-60`} />
        </div>
      )}
    </div>
  );
}
