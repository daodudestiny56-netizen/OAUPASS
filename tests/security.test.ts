import { afterEach, describe, expect, it } from "vitest";
import { clientIpFromHeaders } from "@/lib/client-ip";
import { env } from "@/lib/env";
import { safeNext } from "@/lib/safe-next";

const h = (o: Record<string, string>) => new Headers(o);
const mutableEnv = process.env as unknown as Record<string, string | undefined>;
const saved: Record<string, string | undefined> = {};
const set = (k: string, v: string | undefined) => {
  if (!(k in saved)) saved[k] = mutableEnv[k];
  if (v === undefined) delete mutableEnv[k];
  else mutableEnv[k] = v;
};
afterEach(() => {
  for (const [k, v] of Object.entries(saved)) {
    if (v === undefined) delete mutableEnv[k];
    else mutableEnv[k] = v;
    delete saved[k];
  }
});

describe("safeNext (open-redirect guard)", () => {
  it("keeps normal same-site paths", () => {
    expect(safeNext("/home")).toBe("/home");
    expect(safeNext("/p/BUS-14.v1.abcdEFGH12")).toBe("/p/BUS-14.v1.abcdEFGH12");
    expect(safeNext("/pass/123?x=1#y")).toBe("/pass/123?x=1#y");
    expect(safeNext("/a%09b")).toBe("/a%09b");
  });
  it.each([
    "//evil.com",
    "/\\evil.com",
    "/\t/evil.com", // tab is stripped by URL parsers -> "//evil.com"
    "/\n/evil.com",
    "/\r/evil.com",
    "/ /evil.com",
    "/\u0000/evil.com",
    "/\u007f/evil.com",
    "https://evil.com",
    "http://evil.com/x",
    "javascript:alert(1)",
    "evil.com",
    "",
  ])("rejects %j", (bad) => {
    expect(safeNext(bad)).toBe("/home");
  });
  it("handles null and a custom fallback", () => {
    expect(safeNext(null)).toBe("/home");
    expect(safeNext(undefined, "/x")).toBe("/x");
  });
});

describe("clientIpFromHeaders (spoof resistance)", () => {
  it("prefers the platform header a client cannot set", () => {
    expect(clientIpFromHeaders(h({ "x-vercel-forwarded-for": "1.2.3.4", "x-forwarded-for": "9.9.9.9", "x-real-ip": "8.8.8.8" }))).toBe("1.2.3.4");
  });
  it("uses the LAST forwarded hop (appended by our proxy), not the client-supplied first one", () => {
    expect(clientIpFromHeaders(h({ "x-forwarded-for": "18.233.137.110, 5.6.7.8" }))).toBe("5.6.7.8");
  });
  it("ignores a spoofed x-real-ip when a forwarded chain exists", () => {
    expect(clientIpFromHeaders(h({ "x-forwarded-for": "5.6.7.8", "x-real-ip": "18.233.137.110" }))).toBe("5.6.7.8");
  });
  it("falls back to x-real-ip, then unknown", () => {
    expect(clientIpFromHeaders(h({ "x-real-ip": "7.7.7.7" }))).toBe("7.7.7.7");
    expect(clientIpFromHeaders(h({}))).toBe("unknown");
  });
});

describe("demo mode and secrets can never front a real database", () => {
  it("demo mode is off in production when a real DATABASE_URL is set", () => {
    set("NODE_ENV", "production");
    set("DEMO_MODE", "true");
    set("NOVAC_PUBLIC_KEY", undefined);
    set("NOVAC_SECRET_KEY", undefined);
    set("DATABASE_URL", "postgres://u:p@db.example.com/app");
    set("ALLOW_DEMO_IN_PROD", undefined);
    expect(env.demoMode).toBe(false);
  });
  it("demo mode needs an explicit override to coexist with a real database in production", () => {
    set("NODE_ENV", "production");
    set("DEMO_MODE", "true");
    set("NOVAC_PUBLIC_KEY", undefined);
    set("NOVAC_SECRET_KEY", undefined);
    set("DATABASE_URL", "postgres://u:p@db.example.com/app");
    set("ALLOW_DEMO_IN_PROD", "true");
    expect(env.demoMode).toBe(true);
  });
  it("demo mode still works for an embedded-database demo deploy and for local dev", () => {
    set("NODE_ENV", "production");
    set("DEMO_MODE", "true");
    set("NOVAC_PUBLIC_KEY", undefined);
    set("NOVAC_SECRET_KEY", undefined);
    set("DATABASE_URL", undefined);
    expect(env.demoMode).toBe(true);
  });
  it("demo mode is always off once Novac keys exist", () => {
    set("DEMO_MODE", "true");
    set("NOVAC_SECRET_KEY", "nc_testsk_x");
    expect(env.demoMode).toBe(false);
  });
  it("refuses the public dev-fallback secrets when a real database is configured", () => {
    set("NODE_ENV", "development");
    set("SESSION_SECRET", undefined);
    set("DATABASE_URL", "postgres://u:p@db.example.com/app");
    expect(() => env.sessionSecret).toThrow(/DATABASE_URL/);
    set("DATABASE_URL", undefined);
    expect(env.sessionSecret.length).toBeGreaterThanOrEqual(32);
  });
});

describe("webhook hardening", () => {
  it("drops events from an unexpected IP before touching the database", async () => {
    const { vi } = await import("vitest");
    const { handleWebhook } = await import("@/lib/services/topup");
    set("NOVAC_PUBLIC_KEY", "nc_testpk_x");
    set("NOVAC_SECRET_KEY", "nc_testsk_x");
    set("NOVAC_WEBHOOK_IP", "18.233.137.110");
    const query = vi.fn();
    const db = { query, exec: vi.fn(), tx: vi.fn() };
    await handleWebhook(db as never, "6.6.6.6", { notify: "transaction", notifyType: "successful", data: { transactionReference: "OPX0123456789ABCDEFGHIJKLMNO" } });
    expect(query).not.toHaveBeenCalled(); // not stored, not rate-limited, no Novac call
  });

  it("only accepts sane references (no path tricks)", async () => {
    const { extractEvent } = await import("@/lib/services/topup");
    const ok = extractEvent({ notify: "transaction", data: { transactionReference: "OPX01HZZ0123456789ABCDEFGH" } });
    expect(ok.reference).toBe("OPX01HZZ0123456789ABCDEFGH");
    for (const bad of ["../verify", "a/../b0000000", "OPX 123", "short", "x".repeat(81), "OPX01/../../balance"]) {
      expect(extractEvent({ notify: "transaction", data: { transactionReference: bad } }).reference).toBeUndefined();
    }
  });
});
