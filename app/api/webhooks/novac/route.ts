import { NextResponse } from "next/server";
import { clientIp, route } from "@/lib/api";
import { handleWebhook } from "@/lib/services/topup";

/**
 * Novac webhook. Always answers 200 quickly (Novac retries 3x on anything else).
 * Security = source IP allowlist + re-verification with Novac before any credit.
 */
export const POST = route({ auth: "none", csrf: false }, async ({ req, db }) => {
  let payload: unknown = {};
  try {
    payload = await req.json();
  } catch {
    // keep going: still logged as an empty event
  }
  try {
    await handleWebhook(db, clientIp(req), payload);
  } catch (e) {
    console.error("[webhook] fatal:", e);
  }
  return NextResponse.json({ received: true });
});
