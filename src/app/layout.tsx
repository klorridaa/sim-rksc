import "./globals.css";
import type { Metadata } from "next";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";
import { ThemeProviders } from "@/components/app/ThemeProviders";

import { DM_Sans, JetBrains_Mono } from "next/font/google";

const fontSans = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
  display: "swap",
});

const fontMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "SIM Kas Kelas",
  description: "Sistem Informasi Manajemen Kas Kelas",
  icons: {
    icon: "/assets/brand/CIPHER_Icon_White.png",
    shortcut: "/assets/brand/CIPHER_Icon_White.png",
    apple: "/assets/brand/CIPHER_Icon_White.png",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`${fontSans.variable} ${fontMono.variable} h-full antialiased`}>
      <head>
        <link rel="preconnect" href="https://api.fontshare.com" crossOrigin="anonymous" />
        <link rel="preconnect" href="https://cdn.fontshare.com" crossOrigin="anonymous" />
        <link
          href="https://api.fontshare.com/v2/css?f[]=general-sans@400,500,600,700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-full bg-muted text-primary">
        <ThemeProviders>
          <TooltipProvider>{children}</TooltipProvider>
        </ThemeProviders>
        <Toaster />
      </body>
    </html>
  );
}

