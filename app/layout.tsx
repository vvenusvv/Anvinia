import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Nav } from "@/components/Nav";

export const metadata: Metadata = {
  title: "Life OS",
  description: "Personal dashboard: finance, habits, health, insights and knowledge.",
  appleWebApp: { capable: true, title: "Life OS", statusBarStyle: "black-translucent" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [{ media: "(prefers-color-scheme: light)", color: "#e6ecff" }, { media: "(prefers-color-scheme: dark)", color: "#070a18" }],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <div className="backdrop" aria-hidden><i /><i /><i /></div>
        <Nav />
        <main className="mx-auto max-w-6xl px-4 pt-[max(1.25rem,env(safe-area-inset-top))] pb-28 sm:px-6 lg:pb-10 lg:pl-[16.5rem]">
          {children}
        </main>
      </body>
    </html>
  );
}
