import Link from "next/link";
import { requirePage } from "@/lib/auth";
import { PrintButton } from "@/components/PrintButton";
import { StickerCard } from "@/components/StickerCard";
import { getDb } from "@/lib/db";
import { stickerFor } from "@/lib/stickers";

export const metadata = { title: "Stickers" };
export const dynamic = "force-dynamic";

export default async function AdminStickers({ searchParams }: { searchParams: Promise<{ kind?: string }> }) {
  await requirePage("/admin/stickers", ["admin"]);
  const { kind } = await searchParams;
  const filter = kind === "transport" || kind === "merchant" ? kind : "all";
  const rows = (
    await (await getDb()).query<{ code: string; name: string; category: string | null; kind: string; sticker_version: number; route_name: string | null }>(
      `select code, name, category, kind, sticker_version, route_name from payees
        where state = 'active' and ($1 = 'all' or kind = $1) order by kind desc, code`,
      [filter],
    )
  ).rows;
  const cards = await Promise.all(rows.map(async (r) => ({ ...r, ...(await stickerFor(r.code, r.sticker_version)) })));
  return (
    <div className="space-y-4">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold">Print stickers</h1>
          <p className="text-ink/65">Use your browser&apos;s print dialog and choose &quot;Save as PDF&quot;. Active places only.</p>
        </div>
        <PrintButton />
      </div>
      <div className="no-print flex gap-2 text-sm font-bold">
        {[["all", "All"], ["transport", "Buses"], ["merchant", "Shops"]].map(([k, l]) => (
          <Link key={k} href={k === "all" ? "/admin/stickers" : `/admin/stickers?kind=${k}`} className={`rounded-full px-4 py-2 ${filter === k ? "bg-ife-700 text-white" : "bg-ife-100 text-ife-800"}`}>{l}</Link>
        ))}
      </div>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 print:grid-cols-2">
        {cards.map((c) => (
          <StickerCard key={c.code} name={c.name} code={c.code} category={c.category} kind={c.kind} svg={c.svg} route={c.route_name} />
        ))}
      </div>
    </div>
  );
}
