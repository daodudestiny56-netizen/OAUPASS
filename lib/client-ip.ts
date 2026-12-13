/**
 * The caller's IP for rate limits and the Novac webhook allowlist.
 * Headers a client can set freely must not decide this, so we prefer, in order:
 *  1. x-vercel-forwarded-for: set by Vercel's edge, cannot be supplied by a client;
 *  2. the LAST x-forwarded-for hop: the one appended by our own trusted proxy (earlier hops are client-supplied);
 *  3. x-real-ip, only when nothing else exists.
 * The app must run behind a proxy/platform that overwrites these headers (Vercel does).
 */
export function clientIpFromHeaders(h: Pick<Headers, "get">): string {
  const vercel = h.get("x-vercel-forwarded-for")?.split(",")[0]?.trim();
  if (vercel) return vercel;
  const hops = (h.get("x-forwarded-for") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  if (hops.length) return hops[hops.length - 1];
  return h.get("x-real-ip")?.trim() || "unknown";
}
