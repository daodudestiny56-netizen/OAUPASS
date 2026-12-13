// Central configuration. Read lazily so tests and scripts can set process.env first.
// Secrets have fixed dev fallbacks ONLY outside production; in production they are mandatory.

const isProd = () => process.env.NODE_ENV === "production";

function secret(name: string, devFallback: string): string {
  const v = process.env[name];
  if (v && v.length >= 32) return v;
  if (isProd()) throw new Error(`${name} must be set (at least 32 characters) in production`);
  // The dev fallbacks are public (they are in the repo), so they must never protect a real database.
  if (optional("DATABASE_URL")) throw new Error(`${name} must be set (at least 32 characters) when DATABASE_URL is configured`);
  return devFallback;
}

function optional(name: string): string | undefined {
  const v = process.env[name]?.trim();
  return v ? v : undefined;
}

export const env = {
  get isProd() {
    return isProd();
  },
  /** Demo mode is always off once Novac keys are set, so demo admin never sits next to real money. */
  get demoMode() {
    const hasNovacKey = Boolean(optional("NOVAC_PUBLIC_KEY") || optional("NOVAC_SECRET_KEY"));
    if (process.env.DEMO_MODE !== "true" || hasNovacKey) return false;
    // Passwordless demo logins (including an admin) must never front a real production database.
    if (isProd() && optional("DATABASE_URL") && process.env.ALLOW_DEMO_IN_PROD !== "true") return false;
    return true;
  },
  get appName() {
    return "OAU Pass";
  },
  get appUrl() {
    return (optional("APP_URL") ?? "http://localhost:3000").replace(/\/+$/, "");
  },
  get databaseUrl() {
    return optional("DATABASE_URL");
  },
  get databaseUrlUnpooled() {
    return optional("DATABASE_URL_UNPOOLED");
  },
  /** Opt in to full TLS certificate verification for the database (recommended when the provider uses a public CA). */
  get databaseSslVerify() {
    return process.env.DATABASE_SSL_VERIFY === "true";
  },
  get databaseCa() {
    return optional("DATABASE_SSL_CA");
  },
  get pgliteDir() {
    return optional("PGLITE_DIR") ?? ".data/pglite";
  },
  get sessionSecret() {
    return secret("SESSION_SECRET", "dev-only-session-secret-change-me-0001");
  },
  get stickerSecret() {
    return secret("STICKER_SECRET", "dev-only-sticker-secret-change-me-0002");
  },
  get dailySecret() {
    return secret("DAILY_SECRET", "dev-only-daily-secret-change-me-0003");
  },
  get googleClientId() {
    return optional("GOOGLE_CLIENT_ID");
  },
  get googleClientSecret() {
    return optional("GOOGLE_CLIENT_SECRET");
  },
  /** Comma separated emails that become admins on first sign-in. */
  get adminEmails(): string[] {
    return (optional("ADMIN_EMAILS") ?? "")
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean);
  },
  get novacPublicKey() {
    return optional("NOVAC_PUBLIC_KEY");
  },
  get novacSecretKey() {
    return optional("NOVAC_SECRET_KEY");
  },
  get novacVaBankCode() {
    return optional("NOVAC_VA_BANK_CODE");
  },
  get novacWebhookIps(): string[] {
    return (optional("NOVAC_WEBHOOK_IP") ?? "18.233.137.110").split(",").map((s) => s.trim());
  },
  /** Reject checkout payments whose Novac `domain` is "test" (set true in production). */
  get requireLiveDomain() {
    return process.env.REQUIRE_LIVE_DOMAIN === "true";
  },
};

export function hasGoogle(): boolean {
  return Boolean(env.googleClientId && env.googleClientSecret);
}
