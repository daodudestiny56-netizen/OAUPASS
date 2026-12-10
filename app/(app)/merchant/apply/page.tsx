import { PageTitle } from "@/components/ui";
import { requirePage } from "@/lib/auth";
import { ApplyForm } from "./ApplyForm";

export const metadata = { title: "Sell on OAU Pass" };

export default async function ApplyPage() {
  const user = await requirePage("/merchant/apply");
  return (
    <div className="animate-rise">
      <PageTitle title="Sell on OAU Pass" sub="Accept payments from students with a sticker. No card machine, no change problems." />
      <ApplyForm ownerName={user.full_name} />
    </div>
  );
}
