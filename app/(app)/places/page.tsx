import Link from "next/link";
import { CategoryIcon, IconPin, IconShield } from "@/components/icons";
import { Badge, CATEGORY_LABEL, Empty, PageTitle } from "@/components/ui";
import { requirePage } from "@/lib/auth";
import { cx } from "@/lib/cx";
import { getDb } from "@/lib/db";

export const metadata = { title: "Places" };

const FILTERS = ["all", "food", "print", "provisions", "snacks", "salon", "laundry", "transport"];

export default async function PlacesPage({ searchParams }: { searchParams: Promise<{ category?: string }> }) {
  await requirePage("/places");
  const { category } = await searchParams;
  const active = FILTERS.includes(category ?? "") ? category! : "all";
  const rows = (
    await (await getDb()).query<{ code: string; name: string; category: string | null; kind: string; location: string | null; route_name: string | null; fare_kobo: number | null; is_demo: boolean }>(
      `select code, name, category, kind, location, route_name, fare_kobo, is_demo from payees
        where state = 'active'
          and ($1 = 'all' or ($1 = 'transport' and kind = 'transport') or category = $1)
        order by kind desc, name limit 100`,
      [active],
    )
  ).rows;

  return (
    <div className="animate-rise">
      <PageTitle title="Places" sub="Everywhere you can pay with OAU Pass." />
      <div className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {FILTERS.map((f) => (
          <Link
            key={f}
            href={f === "all" ? "/places" : `/places?category=${f}`}
            className={cx(
              "shrink-0 rounded-full border px-4 py-2 text-sm font-bold",
              active === f ? "border-ink bg-ife-700 text-white shadow-pop" : "border-ink/20 bg-paper",
            )}
          >
            {f === "all" ? "All" : (CATEGORY_LABEL[f] ?? f)}
          </Link>
        ))}
      </div>

      {rows.length === 0 ? (
        <Empty title="Nothing here yet">More places join every week.</Empty>
      ) : (
        <ul className="space-y-3">
          {rows.map((p) => (
            <li key={p.code}>
              <Link href={`/p/${p.code}`} className="flex items-center gap-3 rounded-3xl border border-ink/10 bg-paper p-4 shadow-card transition active:scale-[0.99]">
                <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-ife-100 text-ife-700">
                  <CategoryIcon category={p.kind === "transport" ? "transport" : p.category} className="size-6" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block break-words font-display text-lg font-bold leading-tight">{p.name}</span>
                  <span className="mt-0.5 flex items-start gap-1 text-sm text-ink/65">
                    <IconPin className="mt-0.5 size-3.5 shrink-0" />
                    {p.kind === "transport" ? p.route_name : p.location}
                  </span>
                </span>
                <span className="flex flex-col items-end gap-1">
                  <Badge tone="green"><IconShield className="size-3.5" /> Verified</Badge>
                  {p.is_demo && <Badge tone="gold">Demo</Badge>}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
