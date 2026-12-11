import { afterEach, describe, expect, it, vi } from "vitest";
import type { Db, Queryable, Row } from "@/lib/db";
import { createVirtualAccount } from "@/lib/novac";

const db: Db = {
  async query<T extends Row = Row>() {
    return { rows: [] as T[], rowCount: 0 };
  },
  async exec() {},
  async tx<T>(fn: (q: Queryable) => Promise<T>) {
    return fn(db);
  },
};

const input = {
  userId: "student-id",
  email: "student@example.com",
  firstName: "Test",
  lastName: "Student",
};

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("createVirtualAccount", () => {
  it("fails clearly without a configured bank code", async () => {
    vi.stubEnv("NOVAC_PUBLIC_KEY", "pk_test_dummy");
    vi.stubEnv("NOVAC_SECRET_KEY", "sk_test_dummy");
    vi.stubEnv("NOVAC_VA_BANK_CODE", "");
    const fetchMock = vi.fn<typeof fetch>();
    vi.stubGlobal("fetch", fetchMock);

    await expect(createVirtualAccount(db, input)).rejects.toThrow("NOVAC_VA_BANK_CODE is not set.");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends the configured bank code to Novac", async () => {
    vi.stubEnv("NOVAC_PUBLIC_KEY", "pk_test_dummy");
    vi.stubEnv("NOVAC_SECRET_KEY", "sk_test_dummy");
    vi.stubEnv("NOVAC_VA_BANK_CODE", "999001");
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({ data: { accountNumber: "1234567890", bankName: "Test NOVAC VA" } }),
        { status: 200 },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    await createVirtualAccount(db, input);

    const request = fetchMock.mock.calls[0]?.[1];
    const payload = JSON.parse(String(request?.body));
    expect(payload).toMatchObject({
      accountType: "reserved",
      bankCode: "999001",
      firstName: "Test",
      lastName: "Student",
      customerEmail: "student@example.com",
    });
    expect(Object.keys(payload).sort()).toEqual(
      ["reference", "accountType", "accountName", "bankCode", "firstName", "lastName", "customerEmail"].sort(),
    );
  });
});
