import Link from "next/link";
import { redirect } from "next/navigation";
import { DemoLogin } from "@/components/DemoLogin";
import { IconArrow, IconBus, IconScan, IconShield, IconStore, IconWallet } from "@/components/icons";
import { Logo } from "@/components/Logo";
import { PassPreview } from "@/components/PassPreview";
import { Testimonials } from "@/components/Testimonials";
import { getUser, safeNext } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { env, hasGoogle } from "@/lib/env";
import { publicQuotes, publicStats } from "@/lib/services/feedback";

const ERRORS: Record<string, string> = {
  google_not_configured: "Google sign-in isn't set up yet. Use a demo account below.",
  signin_failed: "Sign-in didn't complete. Please try again.",
  signin_expired: "That sign-in link expired. Please try again.",
  email_not_verified: "Your Google email isn't verified.",
};

export default async function Landing({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const sp = await searchParams;
  const user = await getUser();
  const next = safeNext(sp.next);
  if (user) redirect(user.onboarded ? next : `/onboarding?next=${encodeURIComponent(next)}`);
  const google = hasGoogle();
  const db = await getDb();
  const [quotes, reviewStats] = await Promise.all([publicQuotes(db, 3), publicStats(db)]);

  return (
    <div className="min-h-dvh">
      <section className="adire relative overflow-hidden rounded-b-[2.5rem] pb-14 text-white">
        <div className="mx-auto max-w-5xl px-5 pt-safe">
          <header className="flex items-center justify-between py-3">
            <Logo light />
            <Link href="/demo" className="text-sm font-semibold text-gold-300 underline-offset-4 hover:underline">
              Judge mode
            </Link>
          </header>

          <div className="grid items-center gap-10 py-8 md:grid-cols-2 md:py-14">
            <div className="animate-rise">
              <p className="mb-3 inline-block rounded-full bg-gold-500 px-3 py-1 text-xs font-bold uppercase tracking-widest text-ife-950">
                OAU Ile-Ife · powered by Novac
              </p>
              <h1 className="text-5xl font-extrabold leading-[0.95] sm:text-6xl">
                Pay for anything on campus.
                <span className="block text-gold-400">Just scan.</span>
              </h1>
              <p className="mt-4 max-w-md text-lg text-ife-100">
                One wallet for shuttles, buka food, print shops and more. No cash, no change, no wahala, no fake tickets.
              </p>

              <div className="mt-7 max-w-sm space-y-4">
                {sp.error && (
                  <p role="alert" className="rounded-2xl bg-gold-100 px-4 py-3 text-sm font-semibold text-gold-700">
                    {ERRORS[sp.error] ?? "Something went wrong. Please try again."}
                  </p>
                )}
                {google && (
                  <a
                    href={`/api/auth/google?next=${encodeURIComponent(next)}`}
                    className="flex h-14 items-center justify-center gap-3 rounded-2xl border border-ink bg-white text-lg font-bold text-ink shadow-pop"
                  >
                    <svg viewBox="0 0 24 24" className="size-6" aria-hidden>
                      <path fill="#4285F4" d="M22.5 12.2c0-.8-.1-1.5-.2-2.2H12v4.2h5.9a5 5 0 0 1-2.2 3.3v2.7h3.5c2-1.9 3.3-4.7 3.3-8z" />
                      <path fill="#34A853" d="M12 23c3 0 5.4-1 7.2-2.7l-3.5-2.7c-1 .7-2.2 1-3.7 1-2.8 0-5.2-1.9-6-4.5H2.4v2.8A11 11 0 0 0 12 23z" />
                      <path fill="#FBBC05" d="M6 14.1a6.6 6.6 0 0 1 0-4.2V7.1H2.4a11 11 0 0 0 0 9.8L6 14.1z" />
                      <path fill="#EA4335" d="M12 5.4c1.6 0 3 .6 4.2 1.6l3.1-3.1A11 11 0 0 0 2.4 7.1L6 9.9c.8-2.6 3.2-4.5 6-4.5z" />
                    </svg>
                    Continue with Google
                  </a>
                )}
                {env.demoMode && <DemoLogin next={next === "/home" ? undefined : next} />}
                {!google && !env.demoMode && (
                  <p className="rounded-2xl bg-white/10 px-4 py-3 text-sm text-ife-100">
                    Sign-in is not configured yet. Add Google credentials to turn it on.
                  </p>
                )}
              </div>
            </div>
            <div className="hidden md:block">
              <PassPreview />
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-5xl px-5 py-14">
        <h2 className="text-3xl font-extrabold sm:text-4xl">Three taps. No stories.</h2>
        <ol className="mt-8 grid gap-4 sm:grid-cols-3">
          {[
            { n: 1, Icon: IconWallet, t: "Top up", d: "Card, bank transfer, USSD, OPay or PalmPay through Novac, or send to your own OAU Pass account number." },
            { n: 2, Icon: IconScan, t: "Scan the sticker", d: "On the bus, at the buka, at the print shop. Your phone does the scanning." },
            { n: 3, Icon: IconShield, t: "Show your pass", d: "A live pass the driver can read in a second. Screenshots and fakes don't work." },
          ].map(({ n, Icon, t, d }) => (
            <li key={n} className="rounded-3xl border border-ink/10 bg-paper p-6 shadow-card">
              <div className="mb-4 flex items-center justify-between">
                <span className="grid size-12 place-items-center rounded-2xl bg-ife-100 text-ife-700"><Icon className="size-6" /></span>
                <span className="font-display text-5xl font-extrabold text-gold-500/70">{n}</span>
              </div>
              <h3 className="text-xl font-bold">{t}</h3>
              <p className="mt-1 text-ink/70">{d}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="mx-auto max-w-5xl px-5 pb-14">
        <div className="grid gap-4 sm:grid-cols-3">
          {[
            { Icon: IconBus, t: "Students", d: "Stop hunting for paper tickets. Stop paying POS charges for cash." },
            { Icon: IconStore, t: "Vendors", d: "No more \"I no get change\". Hear every payment land, see your sales, withdraw to your bank." },
            { Icon: IconShield, t: "TMC & drivers", d: "Drivers need no device. Inspectors verify passes live. Every trip is counted." },
          ].map(({ Icon, t, d }) => (
            <div key={t} className="rounded-3xl bg-ife-900 p-6 text-white">
              <Icon className="size-8 text-gold-400" />
              <h3 className="mt-3 text-xl font-bold">{t}</h3>
              <p className="mt-1 text-ife-100/90">{d}</p>
            </div>
          ))}
        </div>
        <div className="mt-8 flex flex-wrap items-center gap-4">
          <Link href="/demo" className="inline-flex items-center gap-2 font-bold text-ife-700 underline-offset-4 hover:underline">
            Judging this? Start here <IconArrow className="size-4" />
          </Link>
        </div>
      </section>

      <Testimonials quotes={quotes} stats={reviewStats} />

      <footer className="border-t border-ink/10 px-5 py-8 text-center text-sm text-ink/60">
        <p className="mb-2 flex items-center justify-center gap-4 font-bold text-ife-700">
          <Link href="/review" className="hover:underline">Review OAU Pass</Link>
          <Link href="/demo" className="hover:underline">Judge mode</Link>
        </p>
        OAU Pass is a student-built prototype and pilot proposal. It is not affiliated with OAU or TMC.
      </footer>
    </div>
  );
}
