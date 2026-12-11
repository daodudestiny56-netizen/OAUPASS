import type { MetadataRoute } from "next";

/** Makes OAU Pass installable from the landing page. The installed app opens straight into the dashboard. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "OAU Pass",
    short_name: "OAU Pass",
    description: "Pay for shuttles, food and more around OAU with one scan.",
    lang: "en-NG",
    start_url: "/home",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#fbf7ea",
    theme_color: "#11643a",
    categories: ["finance", "transportation", "shopping"],
    prefer_related_applications: false,
    icons: [
      { src: "/pwa-icon/192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/pwa-icon/512", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/pwa-icon/512?maskable=1", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Scan to pay", short_name: "Scan", url: "/pay", icons: [{ src: "/pwa-icon/192", sizes: "192x192", type: "image/png" }] },
      { name: "Top up", short_name: "Top up", url: "/topup", icons: [{ src: "/pwa-icon/192", sizes: "192x192", type: "image/png" }] },
    ],
  };
}
