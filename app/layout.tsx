import type { Metadata } from "next";
import { Public_Sans } from "next/font/google";
import "./globals.css";
import { LanguageProvider } from "@/views/language-provider";

const publicSans = Public_Sans({ subsets: ["latin"], variable: "--font-public-sans" });

export const metadata: Metadata = {
  title: { default: "CitizenDesk", template: "%s · CitizenDesk" },
  description:
    "One desk for every government service: what you need, what it costs, where to go and what happens next.",
  manifest: "/manifest.webmanifest",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={publicSans.variable}>
      <body><LanguageProvider>{children}</LanguageProvider></body>
    </html>
  );
}
