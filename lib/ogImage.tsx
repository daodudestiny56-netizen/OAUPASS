import { ImageResponse } from "next/og";

export const OG_SIZE = { width: 1200, height: 630 };
export const OG_ALT = "OAU Pass: pay for anything on campus. Just scan.";

/** Link-preview card (WhatsApp, X, Slack, iMessage): the OAU Pass mark on Ife green. */
export function renderOg() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          padding: "0 90px",
          background: "linear-gradient(135deg,#0b3d25 0%,#11643a 60%,#146b3f 100%)",
          color: "#fffdf6",
        }}
      >
        <svg width="250" height="250" viewBox="0 0 40 40" style={{ flexShrink: 0 }}>
          <rect width="40" height="40" rx="11" fill="#11643a" stroke="#f2b705" strokeWidth="0.6" />
          <path d="M8 22 20 9l12 13-12 9z" fill="#f2b705" />
          <path d="M20 9v22" stroke="#0b3d25" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="20" cy="22" r="3.4" fill="#fffdf6" stroke="#0b3d25" strokeWidth="2" />
        </svg>
        <div style={{ display: "flex", flexDirection: "column", marginLeft: 64 }}>
          <div style={{ fontSize: 112, fontWeight: 800, letterSpacing: -3, lineHeight: 1 }}>OAU Pass</div>
          <div style={{ fontSize: 46, fontWeight: 700, color: "#f9c82e", marginTop: 18 }}>Pay for anything on campus.</div>
          <div style={{ fontSize: 34, marginTop: 10, color: "#d9f2e2" }}>Shuttles, food, print and more. Just scan.</div>
        </div>
      </div>
    ),
    OG_SIZE,
  );
}
