import type { Metadata, Viewport } from "next";
import { RegisterSW } from "@/components/RegisterSW";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "OAU Pass · Pay for anything on campus", template: "%s · OAU Pass" },
  description:
    "One wallet, one scan. Pay for shuttles, food, print and more around OAU Ile-Ife. Top up with Novac, scan, go.",
  applicationName: "OAU Pass",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "OAU Pass", statusBarStyle: "black-translucent" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#11643a",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <head>
        <link rel="preload" href="/fonts/aspekta-vf.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="preload" href="/fonts/bricolage-latin.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
      </head>
      <body>
        {children}
        <RegisterSW />
      </body>
    </html>
  );
}
