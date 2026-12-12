import { renderIcon } from "@/lib/pwaIcon";

const SIZES = new Set(["192", "512"]);

/** /pwa-icon/192, /pwa-icon/512, and ?maskable=1 for the Android adaptive-icon variant. */
export async function GET(req: Request, { params }: { params: Promise<{ size: string }> }) {
  const { size } = await params;
  if (!SIZES.has(size)) return new Response("Not found", { status: 404 });
  const maskable = new URL(req.url).searchParams.get("maskable") === "1";
  return renderIcon(Number(size), { maskable, rounded: !maskable });
}
