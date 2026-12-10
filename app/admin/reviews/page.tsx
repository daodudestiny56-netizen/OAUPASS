import { getDb } from "@/lib/db";
import { listReviews } from "@/lib/services/feedback";
import { ReviewsBoard } from "./ReviewsBoard";

export const metadata = { title: "Reviews" };
export const dynamic = "force-dynamic";

export default async function AdminReviews() {
  return <ReviewsBoard {...(await listReviews(await getDb()))} />;
}
