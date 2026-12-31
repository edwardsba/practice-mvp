import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { LeaveQuestion } from "@/components/shared/leaving";
import { DoneBanner } from "@/components/shared/messages";

import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Practice MVP",
  description: "Clinical practice management",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {children}
        <LeaveQuestion />
        <DoneBanner />
      </body>
    </html>
  );
}
