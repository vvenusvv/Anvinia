import type { Metadata, Viewport } from "next";
import { Caladea, Public_Sans } from "next/font/google";
import "./globals.css";
import { Nav } from "@/components/Nav";
import { themeScript } from "@/components/ThemeSwitch";

const sans = Public_Sans({ subsets: ["latin"], variable: "--font-public-sans" });
// Headings ask for Cambria first (see globals.css); Caladea is its free, metric-compatible twin for devices without it.
const serif = Caladea({ subsets: ["latin"], weight: ["400", "700"], style: ["normal", "italic"], variable: "--font-caladea" });

export const metadata: Metadata = {
  title: "Anvinia",
  description: "Personal dashboard: finance, habits, health, insights and knowledge.",
  appleWebApp: { capable: true, title: "Anvinia", statusBarStyle: "default" },
  icons: {
    icon: [{ url: "/icon.svg", type: "image/svg+xml" }, { url: "/icon-192.png", type: "image/png", sizes: "192x192" }],
    apple: "/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [{ media: "(prefers-color-scheme: light)", color: "#f4efe4" }, { media: "(prefers-color-scheme: dark)", color: "#14120e" }],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${serif.variable}`} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      <body>
        <a href="#main" className="skip">Skip to content</a>
        <Nav />
        <main id="main" className="pt-6 pb-28 lg:pt-8 lg:pb-12">
          <div className="mx-auto max-w-[77.5rem] px-4 sm:px-6 lg:px-10">{children}</div>
        </main>
      </body>
    </html>
  );
}
