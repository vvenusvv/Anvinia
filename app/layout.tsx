import type { Metadata, Viewport } from "next";
import { Archivo } from "next/font/google";
import "./globals.css";
import { Nav } from "@/components/Nav";
import { themeScript } from "@/components/ThemeSwitch";

const archivo = Archivo({ subsets: ["latin"], axes: ["wdth"], variable: "--font-archivo" });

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
  themeColor: [{ media: "(prefers-color-scheme: light)", color: "#ffffff" }, { media: "(prefers-color-scheme: dark)", color: "#0f1416" }],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={archivo.variable} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      <body>
        <a href="#main" className="skip">Skip to content</a>
        <Nav />
        <main id="main" className="pt-[max(1.25rem,env(safe-area-inset-top))] pb-28 lg:ml-52 lg:pb-12">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-10">{children}</div>
        </main>
      </body>
    </html>
  );
}
