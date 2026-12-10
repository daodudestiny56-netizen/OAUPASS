import Link from "next/link";
import { BottomNav } from "@/components/BottomNav";
import { Logo } from "@/components/Logo";
import { UserMenu } from "@/components/UserMenu";
import { getUser } from "@/lib/auth";
import { getDb } from "@/lib/db";

/** Student shell: top bar + bottom navigation. Individual pages enforce sign-in with requirePage(). */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getUser();
  let hasShop = false;
  if (user) {
    const db = await getDb();
    hasShop = (await db.query("select 1 from payees where owner_id = $1 limit 1", [user.id])).rowCount > 0;
  }
  return (
    <div className="mx-auto min-h-dvh max-w-md pb-28">
      <header className="sticky top-0 z-30 flex items-center justify-between bg-cream/90 px-4 pb-2 pt-safe backdrop-blur no-print">
        <Link href="/home" aria-label="OAU Pass home">
          <Logo />
        </Link>
        {user && <UserMenu name={user.full_name} role={user.role} hasShop={hasShop} />}
      </header>
      <main className="px-4 pt-2">{children}</main>
      {user && <BottomNav />}
    </div>
  );
}
