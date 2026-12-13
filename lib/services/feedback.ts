import type { Db } from "../db";
import { z } from "zod";
import type { feedbackSchema } from "../validation";

export type FeedbackInput = z.infer<typeof feedbackSchema>;

export async function saveFeedback(db: Db, userId: string | null, f: FeedbackInput): Promise<void> {
  await db.query(
    `insert into feedback (user_id, name, tester_role, rating_overall, rating_ease, rating_speed, rating_trust,
                           would_use, liked, improve, device, contact, quote_ok)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
    [
      userId, f.name || null, f.testerRole, f.ratingOverall, f.ratingEase, f.ratingSpeed, f.ratingTrust,
      f.wouldUse, f.liked || null, f.improve || null, f.device ?? null, f.contact || null, f.quoteOk,
    ],
  );
}

export type Review = {
  id: number;
  name: string | null;
  role: string;
  overall: number;
  ease: number;
  speed: number;
  trust: number;
  wouldUse: string;
  liked: string | null;
  improve: string | null;
  device: string | null;
  contact: string | null;
  quoteOk: boolean;
  approved: boolean;
  at: string;
};

export type ReviewSummary = {
  count: number;
  avg: { overall: number; ease: number; speed: number; trust: number };
  wouldUse: { yes: number; maybe: number; no: number };
  byRole: Record<string, number>;
};

export async function listReviews(db: Db): Promise<{ reviews: Review[]; summary: ReviewSummary }> {
  const [rows, agg] = await Promise.all([
    db.query<{
      id: number; name: string | null; tester_role: string; rating_overall: number; rating_ease: number;
      rating_speed: number; rating_trust: number; would_use: string; liked: string | null; improve: string | null;
      device: string | null; contact: string | null; quote_ok: boolean; approved: boolean; created_at: string;
    }>("select * from feedback order by created_at desc limit 500"),
    db.query<{ n: number; o: number; e: number; s: number; t: number; yes: number; maybe: number; no: number }>(
      `select count(*) as n,
              coalesce(avg(rating_overall), 0) as o, coalesce(avg(rating_ease), 0) as e,
              coalesce(avg(rating_speed), 0) as s, coalesce(avg(rating_trust), 0) as t,
              count(*) filter (where would_use = 'yes') as yes,
              count(*) filter (where would_use = 'maybe') as maybe,
              count(*) filter (where would_use = 'no') as no
         from feedback`,
    ),
  ]);
  const roles = await db.query<{ tester_role: string; n: number }>("select tester_role, count(*) as n from feedback group by 1");
  const a = agg.rows[0];
  const r1 = (v: number) => Math.round(Number(v) * 10) / 10;
  return {
    reviews: rows.rows.map((x) => ({
      id: x.id, name: x.name, role: x.tester_role, overall: x.rating_overall, ease: x.rating_ease, speed: x.rating_speed,
      trust: x.rating_trust, wouldUse: x.would_use, liked: x.liked, improve: x.improve, device: x.device,
      contact: x.contact, quoteOk: x.quote_ok, approved: x.approved, at: x.created_at,
    })),
    summary: {
      count: a.n,
      avg: { overall: r1(a.o), ease: r1(a.e), speed: r1(a.s), trust: r1(a.t) },
      wouldUse: { yes: a.yes, maybe: a.maybe, no: a.no },
      byRole: Object.fromEntries(roles.rows.map((r) => [r.tester_role, r.n])),
    },
  };
}

export type PublicQuote = { name: string; role: string; overall: number; text: string };

/** Only reviews the tester agreed to share AND an admin approved. Contact details never leave the admin area. */
export async function publicQuotes(db: Db, limit = 6): Promise<PublicQuote[]> {
  const r = await db.query<{ name: string | null; tester_role: string; rating_overall: number; liked: string }>(
    `select name, tester_role, rating_overall, liked from feedback
      where approved and quote_ok and liked is not null and length(liked) >= 12
      order by rating_overall desc, created_at desc limit $1`,
    [limit],
  );
  const label: Record<string, string> = { student: "OAU student", vendor: "Campus vendor", driver_tmc: "Driver / TMC", other: "Tester" };
  return r.rows.map((x) => ({
    name: x.name?.trim().split(/\s+/)[0] || "A tester",
    role: label[x.tester_role] ?? "Tester",
    overall: x.rating_overall,
    text: x.liked,
  }));
}

export async function publicStats(db: Db): Promise<{ count: number; overall: number }> {
  const r = await db.query<{ n: number; o: number }>("select count(*) as n, coalesce(avg(rating_overall), 0) as o from feedback where approved");
  return { count: r.rows[0].n, overall: Math.round(Number(r.rows[0].o) * 10) / 10 };
}
