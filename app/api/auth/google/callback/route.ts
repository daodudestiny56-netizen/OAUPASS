import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { safeNext } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { env, hasGoogle } from "@/lib/env";
import { createSession } from "@/lib/session";
import { upsertUser } from "@/lib/services/users";

export const dynamic = "force-dynamic";

const JWKS = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));
const fail = (why: string) => NextResponse.redirect(new URL(`/?error=${why}`, env.appUrl));

function sameString(a: string, b: string) {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export async function GET(req: NextRequest) {
  if (!hasGoogle()) return fail("google_not_configured");
  const params = req.nextUrl.searchParams;
  const jar = await cookies();
  const saved = jar.get("oaupass_oauth")?.value;
  jar.delete("oaupass_oauth");
  let state: { state: string; next: string };
  try {
    state = JSON.parse(saved ?? "");
  } catch {
    return fail("signin_expired");
  }
  const code = params.get("code");
  const got = params.get("state");
  if (!code || !got || !state?.state || !sameString(got, state.state)) return fail("signin_failed");

  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: env.googleClientId!,
        client_secret: env.googleClientSecret!,
        redirect_uri: `${env.appUrl}/api/auth/google/callback`,
        grant_type: "authorization_code",
      }),
      signal: AbortSignal.timeout(10_000),
    });
    const tokens = (await tokenRes.json()) as { id_token?: string };
    if (!tokenRes.ok || !tokens.id_token) return fail("signin_failed");
    const { payload } = await jwtVerify(tokens.id_token, JWKS, {
      issuer: ["https://accounts.google.com", "accounts.google.com"],
      audience: env.googleClientId!,
    });
    if (payload.email_verified !== true || typeof payload.email !== "string" || typeof payload.sub !== "string") {
      return fail("email_not_verified");
    }
    const db = await getDb();
    const user = await upsertUser(db, {
      email: payload.email,
      googleSub: payload.sub,
      name: typeof payload.name === "string" ? payload.name : payload.email,
    });
    await createSession(user.id);
    const next = safeNext(state.next);
    return NextResponse.redirect(new URL(user.onboarded ? next : `/onboarding?next=${encodeURIComponent(next)}`, env.appUrl));
  } catch (e) {
    console.error("[auth] google callback failed:", e);
    return fail("signin_failed");
  }
}
