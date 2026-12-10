import Link from "next/link";
import type { ActivityItem } from "@/lib/services/pay";
import { cx } from "@/lib/cx";
import { IconBus, IconStore, IconWallet } from "./icons";
import { Badge, Empty, Money, timeAgo } from "./ui";

const when = (iso: string) => timeAgo(iso);

export function ActivityList({ items, empty }: { items: ActivityItem[]; empty: string }) {
  if (!items.length) return <Empty title="No activity yet">{empty}</Empty>;
  return (
    <ul className="divide-y divide-ink/10 overflow-hidden rounded-3xl border border-ink/10 bg-paper shadow-card">
      {items.map((it) => {
        const Icon = it.type === "topup" ? IconWallet : it.type === "fare" ? IconBus : IconStore;
        const inner = (
          <div className="flex items-center gap-3 px-4 py-3.5">
            <span className={cx("grid size-10 shrink-0 place-items-center rounded-xl", it.amountKobo > 0 ? "bg-ife-100 text-ife-700" : "bg-ink/5 text-ink/70")}>
              <Icon className="size-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">{it.title}</span>
              <span className="block text-xs text-ink/55">
                {when(it.at)}
                {it.ref ? ` · ${it.ref.length > 14 ? it.ref.slice(0, 10) + "…" : it.ref}` : ""}
              </span>
            </span>
            <span className="text-right">
              <Money kobo={it.amountKobo} signed className={cx("block text-lg", it.amountKobo > 0 ? "text-ife-700" : "text-ink")} />
              {it.status && it.status !== "successful" && <Badge tone={it.status === "pending" ? "gold" : "red"}>{it.status}</Badge>}
            </span>
          </div>
        );
        return <li key={`${it.type}-${it.id}`}>{it.href ? <Link href={it.href}>{inner}</Link> : inner}</li>;
      })}
    </ul>
  );
}
