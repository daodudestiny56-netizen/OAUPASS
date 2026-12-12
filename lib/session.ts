import { cookies } from "next/headers";
import { jwtVerify, SignJWT } from "jose";
import { env } from "./env";

const MAX_AGE = 60 * 60 * 24 * 7; // 7 days
const secure = () => env.appUrl.startsWith("https://");
export const SESSION_COOKIE = () => (secure() ? "__Host-oaupass" : "oaupass_session");

const key = () => new TextEncoder().encode(env.sessionSecret);

export async function createSession(userId: string): Promise<void> {
  const token = await new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(key());
  (await cookies()).set(SESSION_COOKIE(), token, {
    httpOnly: true,
    secure: secure(),
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function readSessionUserId(): Promise<string | null> {
  const token = (await cookies()).get(SESSION_COOKIE())?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key(), { algorithms: ["HS256"] });
    return typeof payload.sub === "string" ? payload.sub : null;
  } catch {
    return null;
  }
}

export async function clearSession(): Promise<void> {
  // A `__Host-` cookie can only be overwritten by a Set-Cookie that is also Secure with Path=/, so expire it
  // with the same attributes it was created with. cookies().delete() omits Secure and browsers ignore it,
  // which left people signed in after "Sign out" on HTTPS.
  (await cookies()).set(SESSION_COOKIE(), "", {
    httpOnly: true,
    secure: secure(),
    sameSite: "lax",
    path: "/",
    maxAge: 0,
    expires: new Date(0),
  });
}
