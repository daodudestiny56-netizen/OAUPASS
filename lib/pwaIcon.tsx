import { ImageResponse } from "next/og";

/** The OAU Pass mark (same shapes as components/Logo) on Ife green, rendered as a PNG for icons. */
export function renderIcon(px: number, opts: { maskable?: boolean; rounded?: boolean } = {}) {
  // Maskable icons get cropped to a circle/squircle by the OS: keep the mark inside the central ~60% safe zone.
  const mark = Math.round(px * (opts.maskable ? 0.56 : 0.7));
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#11643a",
          borderRadius: opts.rounded ? Math.round(px * 0.22) : 0,
        }}
      >
        <svg width={mark} height={mark} viewBox="0 0 40 40">
          <path d="M8 22 20 9l12 13-12 9z" fill="#f2b705" />
          <path d="M20 9v22" stroke="#0b3d25" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="20" cy="22" r="3.4" fill="#fffdf6" stroke="#0b3d25" strokeWidth="2" />
        </svg>
      </div>
    ),
    { width: px, height: px, headers: { "Cache-Control": "public, max-age=31536000, immutable" } },
  );
}
