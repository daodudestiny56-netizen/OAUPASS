import Link from "next/link";
import type { PublicQuote } from "@/lib/services/feedback";
import { StarRow } from "./Stars";

/** Approved tester quotes. Server component: renders nothing until there is something real to show. */
export function Testimonials({ quotes, stats }: { quotes: PublicQuote[]; stats: { count: number; overall: number } }) {
  if (stats.count === 0) return null;
  return (
    <section className="mx-auto max-w-5xl px-5 pb-14">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 className="text-3xl font-extrabold sm:text-4xl">What testers say</h2>
        <p className="flex items-center gap-2 font-semibold text-ink/70">
          <StarRow value={stats.overall} /> {stats.overall.toFixed(1)} from {stats.count} tester{stats.count === 1 ? "" : "s"}
        </p>
      </div>
      {quotes.length > 0 && (
        <ul className="mt-6 grid gap-4 sm:grid-cols-3">
          {quotes.map((q, i) => (
            <li key={i} className="rounded-3xl border border-ink/10 bg-paper p-5 shadow-card">
              <StarRow value={q.overall} />
              <p className="mt-2 text-ink/85">“{q.text}”</p>
              <p className="mt-3 text-sm font-bold">{q.name} <span className="font-normal text-ink/55">· {q.role}</span></p>
            </li>
          ))}
        </ul>
      )}
      <Link href="/review" className="mt-5 inline-block font-bold text-ife-700 underline-offset-4 hover:underline">Add your review</Link>
    </section>
  );
}
