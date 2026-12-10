import { redirect } from "next/navigation";
import { PrintButton } from "@/components/PrintButton";
import { StickerCard } from "@/components/StickerCard";
import { Alert, PageTitle } from "@/components/ui";
import { requirePage } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { stickerFor } from "@/lib/stickers";

export const metadata = { title: "My sticker" };

export default async function StickerPage() {
  const user = await requirePage("/merchant/sticker");
  const shops = (
    await (await getDb()).query<{ code: string; name: string; category: string | null; kind: string; sticker_version: number; state: string }>(
      "select code, name, category, kind, sticker_version, state from payees where owner_id = $1 order by created_at",
      [user.id],
    )
  ).rows;
  if (!shops.length) redirect("/merchant/apply");
  const cards = await Promise.all(shops.map(async (s) => ({ ...s, ...(await stickerFor(s.code, s.sticker_version)) })));
  return (
    <div className="animate-rise space-y-5">
      <PageTitle title="My sticker" sub="Print it, laminate it, stick it where customers can see it." />
      <div className="no-print"><PrintButton /></div>
      {cards.some((c) => c.state !== "active") && (
        <div className="no-print"><Alert tone="gold">Your sticker works once OAU Pass approves your shop.</Alert></div>
      )}
      <div className="grid gap-5">
        {cards.map((c) => (
          <StickerCard key={c.code} name={c.name} code={c.code} category={c.category} kind={c.kind} svg={c.svg} />
        ))}
      </div>
    </div>
  );
}
