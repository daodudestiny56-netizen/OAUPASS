import { redirect } from "next/navigation";
import { Logo } from "@/components/Logo";
import { getUser, safeNext } from "@/lib/auth";
import { OnboardingForm } from "./OnboardingForm";

export const metadata = { title: "Set up your account" };

export default async function OnboardingPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const sp = await searchParams;
  const user = await getUser();
  if (!user) redirect("/");
  const next = safeNext(sp.next);
  if (user.onboarded) redirect(next);
  return (
    <div className="mx-auto min-h-dvh max-w-md px-4 pb-10 pt-safe">
      <header className="py-3"><Logo /></header>
      <h1 className="mt-4 text-4xl font-extrabold leading-none">Welcome to OAU Pass</h1>
      <p className="mt-2 text-ink/70">Two quick details and you&apos;re ready to scan and pay.</p>
      <OnboardingForm defaultName={user.full_name.includes("@") ? "" : user.full_name} email={user.email} next={next} />
    </div>
  );
}
