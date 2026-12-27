import type { Metadata, Viewport } from "next";
import { I18nProvider } from "@/components/I18nProvider";
import Nav from "@/components/Nav";
import { getLang } from "@/lib/lang";
import "./globals.css";

export const metadata: Metadata = {
  title: "FitFox",
  description: "Self-hosted photo calorie logger",
  appleWebApp: { capable: true, title: "FitFox", statusBarStyle: "black-translucent" },
  icons: {
    icon: [{ url: "/icon-192.png", sizes: "192x192", type: "image/png" }],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180" }],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0c0a09",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const lang = await getLang();
  return (
    <html lang={lang}>
      <body className="min-h-dvh bg-stone-950 text-stone-100 antialiased">
        <I18nProvider lang={lang}>
          <main className="mx-auto max-w-md px-4 pb-28 pt-[max(1rem,env(safe-area-inset-top))]">{children}</main>
          <Nav />
        </I18nProvider>
      </body>
    </html>
  );
}
