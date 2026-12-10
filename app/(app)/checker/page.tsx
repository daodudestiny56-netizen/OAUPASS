import { PageTitle } from "@/components/ui";
import { requirePage } from "@/lib/auth";
import { CheckerScreen } from "./CheckerScreen";

export const metadata = { title: "Check passes" };

export default async function CheckerPage() {
  await requirePage("/checker", ["checker", "admin"]);
  return (
    <div className="animate-rise">
      <PageTitle title="Check passes" sub="Scan the small code on a student's pass." />
      <CheckerScreen />
    </div>
  );
}
