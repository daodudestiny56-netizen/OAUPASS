import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { assertRole, requireUser, type Role, type User } from "./auth";
import { getDb, type Db } from "./db";
import { env } from "./env";
import { AppError, mapDbError } from "./errors";

export function clientIp(req: NextRequest): string {
  const fwd = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return req.headers.get("x-real-ip")?.trim() || fwd || "unknown";
}

/** Rate limit (fixed window) backed by the database so it holds across serverless instances. */
export async function limit(db: Db, key: string, windowSeconds: number, max: number): Promise<void> {
  const r = await db.query<{ ok: boolean }>("select rate_hit($1, $2, $3) as ok", [key, windowSeconds, max]);
  if (!r.rows[0].ok) throw new AppError(429, "RATE_LIMITED", "Too many requests. Please slow down.");
}

/** Mutating browser requests must come from our own origin (defence in depth next to SameSite=Lax). */
function assertSameOrigin(req: NextRequest): void {
  const origin = req.headers.get("origin");
  if (!origin) return; // non-browser clients; cookies still required for authed routes
  let host: string;
  try {
    host = new URL(origin).host;
  } catch {
    throw new AppError(403, "BAD_ORIGIN", "Request blocked.");
  }
  const allowed = new Set([new URL(env.appUrl).host, req.headers.get("host") ?? ""]);
  if (!allowed.has(host)) throw new AppError(403, "BAD_ORIGIN", "Request blocked.");
}

type Auth = "none" | "user" | "checker" | "admin";

type Opts<S extends z.ZodTypeAny> = {
  auth?: Auth;
  body?: S;
  /** Skip the origin check (server-to-server webhooks). */
  csrf?: boolean;
  allowUnonboarded?: boolean;
};

export type Ctx<S extends z.ZodTypeAny> = {
  req: NextRequest;
  db: Db;
  user: User;
  body: z.infer<S>;
  params: Record<string, string>;
};

const noStore = { "Cache-Control": "no-store" };

export function route<S extends z.ZodTypeAny = z.ZodUndefined>(
  opts: Opts<S>,
  fn: (c: Ctx<S>) => Promise<unknown>,
) {
  return async (req: NextRequest, rc: { params: Promise<Record<string, string>> }): Promise<Response> => {
    try {
      const method = req.method.toUpperCase();
      if (opts.csrf !== false && method !== "GET" && method !== "HEAD") assertSameOrigin(req);
      const db = await getDb();
      const auth = opts.auth ?? "user";
      let user = null as unknown as User;
      if (auth !== "none") {
        user = await requireUser({ allowUnonboarded: opts.allowUnonboarded });
        if (auth === "admin") assertRole(user, "admin");
        if (auth === "checker") assertRole(user, "checker", "admin" as Role);
      }
      let body: unknown;
      if (opts.body) {
        let raw: unknown;
        try {
          raw = await req.json();
        } catch {
          throw new AppError(400, "BAD_JSON", "Invalid request body.");
        }
        const parsed = opts.body.safeParse(raw);
        if (!parsed.success) {
          const issue = parsed.error.issues[0];
          throw new AppError(400, "VALIDATION", issue?.message ?? "Invalid request.", {
            field: issue?.path.join("."),
          });
        }
        body = parsed.data;
      }
      const result = await fn({ req, db, user, body: body as z.infer<S>, params: await rc.params });
      if (result instanceof Response) return result;
      return NextResponse.json(result ?? { ok: true }, { headers: noStore });
    } catch (e) {
      const err = e instanceof AppError ? e : mapDbError(e);
      if (err) {
        return NextResponse.json(
          { error: { code: err.code, message: err.message, ...err.extra } },
          { status: err.status, headers: noStore },
        );
      }
      console.error("[api] unhandled error:", e);
      return NextResponse.json(
        { error: { code: "INTERNAL", message: "Something went wrong. Please try again." } },
        { status: 500, headers: noStore },
      );
    }
  };
}
