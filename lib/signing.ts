// HMAC helpers for stickers, daily colour/word and rotating pass codes.
// Uses Web Crypto so the same code runs on the server and in the browser.

const enc = new TextEncoder();

async function hmac(secret: string, message: string): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(message)));
}

function base64url(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

/** Constant-time string compare. */
function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

// ---------- Stickers: <CODE>.v<N>.<sig> ----------

const SIG_LEN = 10;

export async function signSticker(secret: string, code: string, version: number): Promise<string> {
  const payload = `${code}.v${version}`;
  const sig = base64url(await hmac(secret, payload)).slice(0, SIG_LEN);
  return `${payload}.${sig}`;
}

export type ParsedSticker = { code: string; version: number };

/** Returns the payee code and version if the signature is valid, else null. */
export async function verifySticker(secret: string, sticker: string): Promise<ParsedSticker | null> {
  const m = /^([A-Za-z0-9-]{2,24})\.v(\d{1,4})\.([A-Za-z0-9_-]{10})$/.exec(sticker);
  if (!m) return null;
  const [, code, ver] = m;
  const expected = await signSticker(secret, code, Number(ver));
  return safeEqual(expected, sticker) ? { code, version: Number(ver) } : null;
}

// ---------- Daily colour + code word ----------

export const COLOURS = [
  { name: "RED", hex: "#dc2626" },
  { name: "BLUE", hex: "#2563eb" },
  { name: "GREEN", hex: "#16a34a" },
  { name: "ORANGE", hex: "#ea580c" },
  { name: "PURPLE", hex: "#7c3aed" },
  { name: "PINK", hex: "#db2777" },
  { name: "TEAL", hex: "#0d9488" },
  { name: "BROWN", hex: "#92400e" },
] as const;

export const WORDS = [
  "MANGO", "ZEBRA", "RIVER", "DRUM", "PALM", "KOLA", "EAGLE", "STONE",
  "MOON", "SPICE", "TIGER", "BEAD", "CLOUD", "YAM", "SUGAR", "LION",
] as const;

/** Today's date in WAT (UTC+1), as YYYY-MM-DD. */
export function watDate(now: Date = new Date()): string {
  return new Date(now.getTime() + 60 * 60 * 1000).toISOString().slice(0, 10);
}

export async function dailyColourAndWord(secret: string, date: string = watDate()) {
  const h = await hmac(secret, date);
  return {
    date,
    colour: COLOURS[h[0] % COLOURS.length],
    word: WORDS[h[1] % WORDS.length],
  };
}

// ---------- Rotating checker code (30s windows) ----------

export const WINDOW_SECONDS = 30;

export function currentWindow(nowMs: number = Date.now()): number {
  return Math.floor(nowMs / 1000 / WINDOW_SECONDS);
}

export async function rotatingCode(passSecret: string, window: number): Promise<string> {
  return base64url(await hmac(passSecret, String(window))).slice(0, 8);
}

/** Accepts the current window ±1; rejects anything older (screenshots). */
export async function verifyRotatingCode(
  passSecret: string,
  code: string,
  window: number,
  nowMs: number = Date.now(),
): Promise<boolean> {
  const now = currentWindow(nowMs);
  if (Math.abs(now - window) > 1) return false;
  return safeEqual(await rotatingCode(passSecret, window), code);
}
