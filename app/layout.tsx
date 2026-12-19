import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CuteBot — developed and designed by Zaid",
  description: "An AI chat assistant for DevOps, AWS Cloud, Linux and CI/CD questions. Developed and designed by Zaid.",
  openGraph: {
    title: "CuteBot — developed and designed by Zaid",
    description: "An AI chat assistant for DevOps, AWS Cloud, Linux and CI/CD questions. Developed and designed by Zaid.",
    type: "website",
  },
  twitter: {
    card: "summary",
    title: "CuteBot — developed and designed by Zaid",
    description: "An AI chat assistant for DevOps, AWS Cloud, Linux and CI/CD questions. Developed and designed by Zaid.",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  // Resize the layout when the mobile keyboard opens so 100dvh shrinks
  // and the bot + input stay visible instead of being covered.
  interactiveWidget: "resizes-content",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
