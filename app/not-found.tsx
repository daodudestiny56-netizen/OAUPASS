import Link from "next/link";
import { Logo } from "@/components/Logo";

export const metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <div className="mx-auto grid min-h-dvh max-w-md place-items-center px-6 text-center">
      <div>
        <Logo className="mb-8" />
        <p className="font-display text-8xl font-extrabold leading-none text-gold-500">404</p>
        <h1 className="mt-3 text-3xl font-extrabold">We can&apos;t find that page</h1>
        <p className="mt-2 text-ink/70">The link may be old, or the pass or receipt belongs to someone else.</p>
        <Link href="/home" className="mt-6 inline-flex h-12 items-center rounded-2xl border border-ink bg-ife-700 px-6 font-bold text-white shadow-pop">
          Back to OAU Pass
        </Link>
      </div>
    </div>
  );
}
