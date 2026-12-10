import Link from "next/link";
import { ActivityList } from "@/components/ActivityList";
import { IconArrow, IconScan, IconWallet, CategoryIcon } from "@/components/icons";
import { ButtonLink, CATEGORY_LABEL, Money } from "@/components/ui";
import { requirePage } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { listActivity } from "@/lib/services/pay";
import { walletBalance } from "@/lib/services/users";

export const metadata = { title: "Home" };

const QUICK = ["food", "print", "provisions", "snacks"];

export default async function HomePage() {
  const user = await requirePage("/home");
  const db = await getDb();
  const [balance, activity, livePass, minFare] = await Promise.all([
    walletBalance(db, user.id),
    listActivity(db, user.id, 5),
    db.query<{ transaction_id: string; name: string }>(
      `select tr.transaction_id, p.name from trips tr join transactions t on t.id = tr.transaction_id
         join payees p on p.id = tr.bus_id
        where t.payer_user = $1 and tr.expires_at > now()
          and not exists (select 1 from transactions x where x.reverses = t.id)
        order by tr.boarded_at desc limit 1`,
      [user.id],
    ),
    db.query<{ f: number }>("select coalesce(min(fare_kobo), 10000) as f from payees where kind = 'transport' and state = 'active'"),
  ]);
  const fare = minFare.rows[0].f;
  const rides = Math.floor(balance / fare);
  const first = user.full_name.split(" ")[0];
  const pass = livePass.rows[0];

  return (
    <div className="space-y-5 animate-rise">
      <p className="text-lg text-ink/70">
        Hi <span className="font-bold text-ink">{first}</span>
      </p>

      <section className="adire relative overflow-hidden rounded-[2rem] border border-ink p-5 text-white shadow-[0_4px_0_0_#0f1f17]">
        <p className="text-sm font-semibold uppercase tracking-widest text-ife-100/80">Wallet balance</p>
        <Money kobo={balance} className="mt-1 block text-5xl font-extrabold" />
        <p className="mt-1 text-sm text-ife-100/90">
          {rides >= 1 ? `Enough for ${rides} shuttle ${rides === 1 ? "ride" : "rides"}` : "Not enough for a ride yet. Top up to board."}
        </p>
        <div className="mt-5 grid grid-cols-2 gap-3">
          <ButtonLink href="/topup" variant="gold" size="md" className="whitespace-nowrap px-3">
            <IconWallet className="size-5" /> Top up
          </ButtonLink>
          <ButtonLink href="/pay" variant="outline" size="md" className="whitespace-nowrap px-3">
            <IconScan className="size-5" /> Scan to pay
          </ButtonLink>
        </div>
      </section>

      {pass && (
        <Link
          href={`/pass/${pass.transaction_id}`}
          className="flex items-center justify-between rounded-3xl border border-ink bg-gold-500 p-4 shadow-pop"
        >
          <span>
            <span className="block text-xs font-bold uppercase tracking-widest text-ife-900">Your pass is live</span>
            <span className="font-display text-xl font-extrabold text-ife-950">{pass.name}</span>
          </span>
          <IconArrow className="size-6 text-ife-950" />
        </Link>
      )}

      {rides < 2 && balance > 0 && !pass && (
        <div className="rounded-2xl border border-gold-400 bg-gold-100 px-4 py-3 text-sm font-medium text-gold-700">
          {rides === 1 ? "You have 1 ride left." : "You're almost out of ride money."}{" "}
          <Link href="/topup" className="font-bold underline">Top up</Link>
        </div>
      )}

      <section>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-xl font-bold">Pay at</h2>
          <Link href="/places" className="text-sm font-bold text-ife-700">See all</Link>
        </div>
        <div className="grid grid-cols-4 gap-2">
          {QUICK.map((c) => (
            <Link
              key={c}
              href={`/places?category=${c}`}
              className="flex flex-col items-center gap-1.5 rounded-2xl border border-ink/10 bg-paper px-1 py-3 text-center text-xs font-semibold shadow-card"
            >
              <span className="grid size-10 place-items-center rounded-xl bg-ife-100 text-ife-700">
                <CategoryIcon category={c} className="size-5" />
              </span>
              {CATEGORY_LABEL[c]}
            </Link>
          ))}
        </div>
      </section>

      <section>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-xl font-bold">Recent</h2>
          <Link href="/activity" className="text-sm font-bold text-ife-700">See all</Link>
        </div>
        <ActivityList items={activity} empty="Nothing yet. Top up, then scan a sticker to pay." />
      </section>
    </div>
  );
}
