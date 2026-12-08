import type { Metadata } from "next";
import { Header } from "@/components/Header";
import { getSessionUser } from "@/lib/auth/session";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.SITE_URL ?? "http://localhost:3000"),
  title: { default: "Афиша — события города", template: "%s · Афиша" },
  description: "Концерты, спектакли, выставки и лекции в вашем городе.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  return (
    <html lang="ru" className="no-js" suppressHydrationWarning>
      <head>
        {/* Marks "JS is on" before paint; .js-only elements are hidden without JS. */}
        <script dangerouslySetInnerHTML={{ __html: "document.documentElement.classList.remove('no-js')" }} />
      </head>
      <body>
        <Header user={user} />
        <main className="container">{children}</main>
        <footer className="site-footer container muted">Тестовое задание «Афиша» · Next.js + SQLite</footer>
      </body>
    </html>
  );
}
