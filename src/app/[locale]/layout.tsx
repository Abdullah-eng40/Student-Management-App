import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { readLocale, type LocaleProps } from "@/lib/i18n/locale-params";
import { locales } from "@/lib/i18n/routing";
import "../globals.css";

export const metadata: Metadata = {
  title: "School Management",
  description: "School administration workspace",
  manifest: "/manifest.webmanifest",
  icons: { apple: "/icons/icon-192.png" },
};

export const viewport: Viewport = { themeColor: "#0066cc", viewportFit: "cover" };

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export default async function RootLayout({ children, params }: LocaleProps & { children: ReactNode }) {
  const locale = await readLocale(params);

  return (
    <html lang={locale} dir={locale === "ur" ? "rtl" : "ltr"}>
      <body>{children}</body>
    </html>
  );
}
