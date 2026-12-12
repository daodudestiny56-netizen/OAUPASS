import Link from "next/link";
import { AdminNav } from "@/components/AdminNav";
import { Logo } from "@/components/Logo";
import { SignOutButton } from "@/components/SignOutButton";
import { getUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { redirect } from "next/navigation";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await getUser();
  if (!user) redirect("/?next=%2Fadmin");
  if (user.role !== "admin") redirect("/home");
  const db = await getDb();
  const p = (
    await db.query<{ s: number; r: number; m: number }>(
      `select (select count(*) from settlements where status in ('requested','processing')) as s,
              (select count(*) from problem_reports where status = 'open') as r,
              (select count(*) from payees where state = 'pending') as m`,
    )
  ).rows[0];
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 border-b border-ink/10 bg-cream/95 backdrop-blur no-print">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-2">
          <Link href="/admin" aria-label="Admin home"><Logo /></Link>
          <div className="flex items-center gap-4">
            <Link href="/home" className="text-sm font-bold text-ife-700">Student app</Link>
            <SignOutButton className="inline-flex items-center gap-1.5 rounded-full border border-ink/20 px-3 py-1.5 text-sm font-bold text-clay hover:bg-clay-soft disabled:opacity-60" />
          </div>
        </div>
        <AdminNav pending={{ payees: p.m, settlements: p.s, reports: p.r }} />
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
    </div>
  );
}
