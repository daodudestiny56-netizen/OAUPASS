import { afterEach, describe, expect, it, vi } from "vitest";

const set = vi.fn();
vi.mock("next/headers", () => ({ cookies: async () => ({ set, get: vi.fn(), delete: vi.fn() }) }));

import { clearSession } from "@/lib/session";

afterEach(() => {
  set.mockClear();
  vi.unstubAllEnvs();
});

describe("clearSession", () => {
  it("expires the __Host- cookie with Secure + Path=/ on HTTPS (a bare delete() is ignored by browsers)", async () => {
    vi.stubEnv("APP_URL", "https://oaupass.example.com");
    await clearSession();
    expect(set).toHaveBeenCalledTimes(1);
    const [name, value, opts] = set.mock.calls[0];
    expect(name).toBe("__Host-oaupass");
    expect(value).toBe("");
    expect(opts).toMatchObject({ secure: true, path: "/", httpOnly: true, sameSite: "lax", maxAge: 0 });
    expect(opts.expires.getTime()).toBe(0);
  });

  it("uses the plain cookie name over http (local dev)", async () => {
    vi.stubEnv("APP_URL", "http://localhost:3000");
    await clearSession();
    const [name, value, opts] = set.mock.calls[0];
    expect(name).toBe("oaupass_session");
    expect(value).toBe("");
    expect(opts).toMatchObject({ secure: false, path: "/", maxAge: 0 });
  });
});
