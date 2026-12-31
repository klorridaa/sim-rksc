import "./globals.css";
import type { Metadata } from "next";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";
import { ThemeProviders } from "@/components/app/ThemeProviders";

import { JetBrains_Mono, Plus_Jakarta_Sans, Space_Grotesk } from "next/font/google";

const fontSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-sans",
  display: "swap",
});

const fontDisplay = Space_Grotesk({
  subsets: ["latin"],
  weight: ["600", "700"],
  variable: "--font-display",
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
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`${fontSans.variable} ${fontDisplay.variable} ${fontMono.variable} h-full antialiased`}>
      <body className="min-h-full bg-[#FFFFFF] text-[#0F1432]">
        <ThemeProviders>
          <TooltipProvider>{children}</TooltipProvider>
        </ThemeProviders>
        <Toaster />
      </body>
    </html>
  );
}

