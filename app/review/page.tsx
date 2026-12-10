import Link from "next/link";
import { Logo } from "@/components/Logo";
import { ReviewForm } from "./ReviewForm";

export const metadata = { title: "Review OAU Pass" };

/** Public reviewers page: no account needed. */
export default function ReviewPage() {
  return (
    <div className="min-h-dvh">
      <section className="adire rounded-b-[2.5rem] px-5 pb-10 pt-safe text-white">
        <div className="mx-auto max-w-xl">
          <header className="flex items-center justify-between py-3">
            <Link href="/"><Logo light /></Link>
            <Link href="/demo" className="text-sm font-bold text-gold-300">Judge &amp; test page</Link>
          </header>
          <p className="mt-3 inline-block rounded-full bg-gold-500 px-3 py-1 text-xs font-bold uppercase tracking-widest text-ife-950">
            Reviewers
          </p>
          <h1 className="mt-2 text-5xl font-extrabold leading-[0.95]">Tell us how it felt.</h1>
          <p className="mt-3 text-lg text-ife-100">
            You&apos;re one of our first testers. Two honest minutes from you shapes what we build for OAU. No account needed.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-xl space-y-6 px-5 py-8">
        <section className="rounded-3xl border border-ink/10 bg-paper p-5 shadow-card">
          <h2 className="font-display text-xl font-bold">Before you review, try these (about 3 minutes)</h2>
          <ol className="mt-3 space-y-2 text-ink/80">
            {[
              "Open the test page and sign in with a demo account.",
              "Top up with the (demo) Novac checkout.",
              "Scan or tap the demo bus and look at your Live Pass.",
              "Pay the demo shop. Watch the vendor screen chime.",
            ].map((t, i) => (
              <li key={t} className="flex gap-3">
                <span className="grid size-6 shrink-0 place-items-center rounded-full bg-gold-500 text-sm font-extrabold text-ife-950">{i + 1}</span>
                <span>{t}</span>
              </li>
            ))}
          </ol>
          <Link href="/demo" className="mt-4 inline-flex h-11 items-center rounded-2xl border border-ink bg-ife-700 px-5 font-bold text-white shadow-pop">
            Open the test page
          </Link>
        </section>

        <ReviewForm />
      </div>
    </div>
  );
}
