import { getDb } from "@/lib/db";
import { requirePage } from "@/lib/auth";
import { listReviews } from "@/lib/services/feedback";
import { ReviewsBoard } from "./ReviewsBoard";

export const metadata = { title: "Reviews" };
export const dynamic = "force-dynamic";

export default async function AdminReviews() {
  await requirePage("/admin/reviews", ["admin"]);
  return <ReviewsBoard {...(await listReviews(await getDb()))} />;
}
