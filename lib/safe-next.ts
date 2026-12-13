/**
 * Only same-site relative paths are allowed as post-login redirect targets (open-redirect guard).
 * Browsers' URL parsers strip tabs/newlines and treat "\" like "/", so "/\t/evil.com" and "/\evil.com"
 * both become protocol-relative URLs to another host. We therefore reject all whitespace, control
 * characters and backslashes, and finally prove the target stays on our own origin.
 */
export function safeNext(next: string | null | undefined, fallback = "/home"): string {
  if (!next || !next.startsWith("/") || next.startsWith("//")) return fallback;
  if (/[\\\u0000- \u007f]/.test(next)) return fallback;
  try {
    const base = "http://oaupass.invalid";
    if (new URL(next, base).origin !== base) return fallback;
  } catch {
    return fallback;
  }
  return next;
}
