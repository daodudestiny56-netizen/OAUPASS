import { ActivityList } from "@/components/ActivityList";
import { PageTitle } from "@/components/ui";
import { requirePage } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { listActivity } from "@/lib/services/pay";

export const metadata = { title: "Activity" };

export default async function ActivityPage() {
  const user = await requirePage("/activity");
  const items = await listActivity(await getDb(), user.id, 60);
  return (
    <div className="animate-rise">
      <PageTitle title="Activity" sub="Rides, purchases and top-ups, newest first." />
      <ActivityList items={items} empty="Your rides and payments will show up here." />
    </div>
  );
}
