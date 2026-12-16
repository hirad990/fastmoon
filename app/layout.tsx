import type { Metadata } from "next";
import { PageTransition, SiteFooter, SiteHeader } from "@/components/site-header";
import "./globals.css";
import "./overrides.css";

export const metadata: Metadata = {
  title: { default: "FastMoon | سامانه انتشار آزمون", template: "%s | FastMoon" },
  description: "ساخت، انتشار و مدیریت آزمون‌های چهارگزینه‌ای، تشریحی و پاسخ کوتاه در یک محیط حرفه‌ای.",
  applicationName: "FastMoon",
  icons: { icon: `${process.env.NEXT_PUBLIC_BASE_PATH || ""}/fastmoon-icon.svg`, apple: `${process.env.NEXT_PUBLIC_BASE_PATH || ""}/fastmoon-icon.svg` },
  robots: { index: true, follow: true },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fa" dir="rtl" data-theme="light">
      <head>
        <link
          rel="stylesheet"
          href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.7.2/css/all.min.css"
          crossOrigin="anonymous"
          referrerPolicy="no-referrer"
        />
      </head>
      <body>
        <SiteHeader />
        <main><PageTransition>{children}</PageTransition></main>
        <SiteFooter />
      </body>
    </html>
  );
}
