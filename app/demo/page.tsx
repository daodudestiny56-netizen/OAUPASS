import Link from "next/link";
import { DemoLogin } from "@/components/DemoLogin";
import { Logo } from "@/components/Logo";
import { Badge, ButtonLink, Card } from "@/components/ui";
import { getUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { env } from "@/lib/env";
import { stickerFor } from "@/lib/stickers";

export const metadata = { title: "Judge mode" };
export const dynamic = "force-dynamic";

/** Everything a judge needs to try OAU Pass without a physical bus or shop. */
export default async function DemoPage() {
  const user = await getUser();
  const rows = (
    await (await getDb()).query<{ code: string; name: string; kind: string; category: string | null; sticker_version: number; route_name: string | null; location: string | null }>(
      "select code, name, kind, category, sticker_version, route_name, location from payees where is_demo and state = 'active' order by kind desc, code",
    )
  ).rows;
  const stickers = await Promise.all(rows.map(async (r) => ({ ...r, ...(await stickerFor(r.code, r.sticker_version)) })));

  return (
    <div className="min-h-dvh">
      <section className="adire rounded-b-[2.5rem] px-5 pb-10 pt-safe text-white">
        <div className="mx-auto max-w-3xl">
          <header className="flex items-center justify-between py-3">
            <Link href="/"><Logo light /></Link>
            {user && <Link href="/home" className="text-sm font-bold text-gold-300">Open the app</Link>}
          </header>
          <Badge tone="gold" className="mt-4">Judge mode</Badge>
          <h1 className="mt-2 text-5xl font-extrabold leading-[0.95]">Try OAU Pass in two minutes.</h1>
          <p className="mt-3 max-w-xl text-lg text-ife-100">No physical bus needed. The stickers below are real OAU Pass stickers: scan them from a second screen, or tap the buttons.</p>
          {!user && env.demoMode && <div className="mt-6 max-w-md"><DemoLogin /></div>}
          {!user && !env.demoMode && <div className="mt-6"><ButtonLink href="/" variant="gold">Sign in</ButtonLink></div>}
        </div>
      </section>

      <div className="mx-auto max-w-3xl space-y-8 px-5 py-10">
        <ol className="grid gap-3 sm:grid-cols-2">
          {[
            ["Sign in", "Use Google, or a demo account."],
            ["Top up", "₦100 or more through Novac checkout. Or send to your own account number."],
            ["Board the demo bus", "Scan the BUS 99 sticker (or tap the button). Your Live Pass appears."],
            ["Pay the demo shop", "Scan Mama Tolu's Kitchen, enter an amount, slide to pay. Open the vendor view on a second screen to hear it land."],
            ["Check the pass", "Sign in as the checker and scan the pass QR. Scan it again, or a screenshot, and it fails."],
            ["See the books", "Sign in as admin: live trips, sales, payouts, and a books-balance check."],
          ].map(([t, d], i) => (
            <li key={t} className="flex gap-3 rounded-2xl border border-ink/10 bg-paper p-4 shadow-card">
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-gold-500 font-display text-lg font-extrabold text-ife-950">{i + 1}</span>
              <span><span className="block font-display text-lg font-bold">{t}</span><span className="text-sm text-ink/70">{d}</span></span>
            </li>
          ))}
        </ol>

        <section>
          <h2 className="mb-3 text-2xl font-extrabold">Demo stickers</h2>
          {stickers.length === 0 ? (
            <Card><p className="text-ink/70">No demo stickers are set up. An admin can mark a bus and a shop as &quot;Show on the judge-mode demo page&quot;.</p></Card>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2">
              {stickers.map((s) => (
                <Card key={s.code} className="text-center">
                  <p className="text-xs font-bold uppercase tracking-[0.2em] text-ink/50">{s.kind === "transport" ? "Shuttle" : "Shop"} · {s.code}</p>
                  <p className="font-display text-2xl font-extrabold">{s.name}</p>
                  <div className="mx-auto my-3 aspect-square w-44 [&>svg]:size-full" dangerouslySetInnerHTML={{ __html: s.svg }} />
                  <ButtonLink href={s.url.replace(env.appUrl, "")} variant={s.kind === "transport" ? "gold" : "primary"} className="w-full">
                    {s.kind === "transport" ? "Board demo bus" : "Pay demo shop"}
                  </ButtonLink>
                </Card>
              ))}
            </div>
          )}
        </section>

        <Card className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-extrabold">Done testing?</h2>
            <p className="text-sm text-ink/70">Two minutes of honest feedback helps us a lot. No account needed.</p>
          </div>
          <ButtonLink href="/review" variant="gold">Leave a review</ButtonLink>
        </Card>

        <Card className="space-y-2">
          <h2 className="text-xl font-extrabold">Novac test details</h2>
          <p className="text-sm text-ink/70">If you see Novac&apos;s real test checkout:</p>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
            <dt className="font-bold">Success card</dt><dd className="tnum">5555 5555 5555 4444 · 12/30 · CVC 123 · PIN 1234 · OTP any 6 digits</dd>
            <dt className="font-bold">Failure card</dt><dd className="tnum">1234 5678 9876 5432 · 12/30 · CVC 455 · PIN 567</dd>
          </dl>
        </Card>
      </div>
    </div>
  );
}
