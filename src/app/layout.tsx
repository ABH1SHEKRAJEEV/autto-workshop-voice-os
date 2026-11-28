import type { Metadata } from "next";
import "./globals.css";

// Fonts are system stacks on purpose: next/font/google downloads from
// fonts.googleapis.com at build time, which breaks `docker compose up --build`
// on a machine without egress. A judge must be able to build offline.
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
    <html lang="en" className="dark">
      <body className="min-h-screen bg-pit-black text-ticket-ivory font-sans selection:bg-signal-orange selection:text-pit-black">
        {children}
      </body>
    </html>
  );
}
