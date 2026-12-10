import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { safeNext } from "@/lib/auth";
import { env, hasGoogle } from "@/lib/env";

export const dynamic = "force-dynamic";

/** Start Google sign-in (authorization code flow with a CSRF `state`). */
export async function GET(req: Request) {
  if (!hasGoogle()) return NextResponse.redirect(new URL("/?error=google_not_configured", env.appUrl));
  const next = safeNext(new URL(req.url).searchParams.get("next"));
  const state = randomBytes(24).toString("hex");
  (await cookies()).set("oaupass_oauth", JSON.stringify({ state, next }), {
    httpOnly: true,
    secure: env.appUrl.startsWith("https://"),
    sameSite: "lax",
    path: "/api/auth/google",
    maxAge: 600,
  });
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: env.googleClientId!,
    redirect_uri: `${env.appUrl}/api/auth/google/callback`,
    response_type: "code",
    scope: "openid email profile",
    state,
    prompt: "select_account",
  }).toString();
  return NextResponse.redirect(url);
}
