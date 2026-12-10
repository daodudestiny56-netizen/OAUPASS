import { route } from "@/lib/api";
import { listReviews } from "@/lib/services/feedback";
import { reviewModerationSchema } from "@/lib/validation";

const csvCell = (v: string | number | boolean | null) => {
  let s = v == null ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // spreadsheet formula injection guard
  return `"${s.replace(/"/g, '""')}"`;
};

export const GET = route({ auth: "admin" }, async ({ req, db }) => {
  const data = await listReviews(db);
  if (req.nextUrl.searchParams.get("format") === "csv") {
    const head = "Date,Name,Role,Overall,Ease,Speed,Trust,Would use,Device,Liked,Improve,Contact,OK to quote,Approved";
    const lines = data.reviews.map((r) =>
      [r.at, r.name, r.role, r.overall, r.ease, r.speed, r.trust, r.wouldUse, r.device, r.liked, r.improve, r.contact, r.quoteOk, r.approved].map(csvCell).join(","),
    );
    return new Response([head, ...lines].join("\n"), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="oaupass-reviews.csv"',
        "Cache-Control": "no-store",
      },
    });
  }
  return data;
});

export const PATCH = route({ auth: "admin", body: reviewModerationSchema }, async ({ db, body }) => {
  await db.query("update feedback set approved = $2 where id = $1", [body.id, body.approved]);
  return { ok: true };
});
