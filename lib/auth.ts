import { cache } from "react";
import { redirect } from "next/navigation";
import { getDb } from "./db";
import { AppError } from "./errors";
import { readSessionUserId } from "./session";

export type Role = "student" | "checker" | "admin";

export type User = {
  id: string;
  email: string;
  full_name: string;
  phone: string | null;
  matric_no: string | null;
  role: Role;
  onboarded: boolean;
  is_demo: boolean;
};

const COLS = "id, email, full_name, phone, matric_no, role, onboarded, is_demo";

/** The signed-in user for this request (loaded fresh, so role changes apply immediately). */
export const getUser = cache(async (): Promise<User | null> => {
  const id = await readSessionUserId();
  if (!id) return null;
  const db = await getDb();
  const r = await db.query<User>(`select ${COLS} from profiles where id = $1`, [id]);
  return r.rows[0] ?? null;
});

export async function requireUser(opts: { allowUnonboarded?: boolean } = {}): Promise<User> {
  const u = await getUser();
  if (!u) throw new AppError(401, "UNAUTHENTICATED", "Please sign in.");
  if (!u.onboarded && !opts.allowUnonboarded) {
    throw new AppError(403, "NOT_ONBOARDED", "Finish setting up your account first.");
  }
  return u;
}

export function assertRole(u: User, ...roles: Role[]): void {
  if (!roles.includes(u.role)) throw new AppError(403, "FORBIDDEN", "You don't have access to this.");
}

/** For server-rendered pages: redirect instead of throwing. */
export async function requirePage(next: string, roles?: Role[]): Promise<User> {
  const u = await getUser();
  if (!u) redirect(`/?next=${encodeURIComponent(next)}`);
  if (!u.onboarded) redirect(`/onboarding?next=${encodeURIComponent(next)}`);
  if (roles && !roles.includes(u.role)) redirect("/home");
  return u;
}

export async function ownedPayeeIds(userId: string): Promise<string[]> {
  const db = await getDb();
  const r = await db.query<{ id: string }>("select id from payees where owner_id = $1", [userId]);
  return r.rows.map((x) => x.id);
}

/** Only same-site relative paths are allowed as post-login redirects (open-redirect guard). */
export function safeNext(next: string | null | undefined, fallback = "/home"): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.includes("\\")) return fallback;
  return next;
}
