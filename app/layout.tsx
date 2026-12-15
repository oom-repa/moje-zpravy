import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { currentUser } from "@/lib/auth";
import { FeedbackButton } from "@/components/feedback";
import { SignOutButton } from "@/components/sign-out-button";
import "./globals.css";

export const metadata: Metadata = {
  title: "Moje zprávy",
  description: "Lékařské zprávy srozumitelně: fotka, přepis, překlad a vysvětlení.",
};

export const viewport: Viewport = { themeColor: "#0f766e" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();

  return (
    <html lang="cs">
      <body className="min-h-screen bg-stone-50 text-slate-900 antialiased">
        <header className="border-b border-slate-200 bg-white">
          <nav className="mx-auto flex max-w-3xl flex-wrap items-center gap-x-5 gap-y-2 px-4 py-3">
            <Link href="/" className="text-xl font-bold text-teal-800">
              Moje zprávy
            </Link>
            {user ? (
              <>
                <Link href="/zpravy/nova" className="font-medium text-teal-800">
                  + Nová zpráva
                </Link>
                <span className="ml-auto flex gap-4 text-base">
                  <Link href="/o-demu">O demu</Link>
                  <Link href="/ucet">Můj účet</Link>
                  <SignOutButton />
                </span>
              </>
            ) : (
              <span className="ml-auto flex gap-4 text-base">
                <Link href="/o-demu">O demu</Link>
                <Link href="/auth/sign-in">Přihlásit</Link>
              </span>
            )}
          </nav>
        </header>
        <main className="mx-auto max-w-3xl px-4 pb-24 pt-6">{children}</main>
        <FeedbackButton />
      </body>
    </html>
  );
}
