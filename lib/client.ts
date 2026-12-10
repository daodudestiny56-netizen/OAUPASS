"use client";
// Small browser helpers: a typed fetch wrapper and an idempotency key generator.

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public extra?: Record<string, unknown>,
  ) {
    super(message);
  }
}

export async function api<T = unknown>(
  path: string,
  init: { method?: string; body?: unknown } = {},
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      method: init.method ?? (init.body ? "POST" : "GET"),
      headers: init.body ? { "Content-Type": "application/json" } : undefined,
      body: init.body ? JSON.stringify(init.body) : undefined,
      cache: "no-store",
      credentials: "same-origin",
    });
  } catch {
    throw new ApiError(0, "OFFLINE", "You appear to be offline. Check your connection and try again.");
  }
  const data = (await res.json().catch(() => null)) as (T & { error?: { code: string; message: string } }) | null;
  if (!res.ok) {
    const e = data?.error;
    if (res.status === 401 && typeof window !== "undefined") {
      window.location.href = `/?next=${encodeURIComponent(window.location.pathname)}`;
    }
    throw new ApiError(res.status, e?.code ?? "ERROR", e?.message ?? "Something went wrong.", e as Record<string, unknown>);
  }
  return data as T;
}

export function newIdempotencyKey(): string {
  return crypto.randomUUID();
}

/** Whole naira text -> kobo. Returns null for anything that isn't a positive whole number. */
export function parseNairaToKobo(text: string): number | null {
  const clean = text.replace(/[,\s₦]/g, "");
  if (!/^\d{1,7}$/.test(clean)) return null;
  const n = Number(clean);
  return n > 0 ? n * 100 : null;
}
