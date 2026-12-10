import { PageTitle } from "@/components/ui";
import { requirePage } from "@/lib/auth";
import { ScanScreen } from "./ScanScreen";

export const metadata = { title: "Scan to pay" };

export default async function PayPage() {
  await requirePage("/pay");
  return (
    <div className="animate-rise">
      <PageTitle title="Scan to pay" sub="Bus, buka, print shop. Scan the OAU Pass sticker." />
      <ScanScreen />
    </div>
  );
}
