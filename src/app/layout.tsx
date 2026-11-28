import type { Metadata } from "next";
import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jakarta"
});

const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jetbrains"
});

export const metadata: Metadata = {
  title: "AUTTO | Hands-Free Workshop Job-Card & Vehicle History OS",
  description:
    "Built hands-free with Wispr Flow Pro for India's mechanics. Voice-driven vehicle history recall, Hinglish spare-part billing, and automated WhatsApp diagnostic reports."
};

export default function RootLayout({
  children
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${jakarta.variable} ${jetbrains.variable} dark`}
    >
      <body className="min-h-screen bg-pit-black text-ticket-ivory font-sans selection:bg-signal-orange selection:text-pit-black">
        {children}
      </body>
    </html>
  );
}