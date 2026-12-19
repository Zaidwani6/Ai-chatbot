import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CuteBot — developed and designed by Zaid",
  description: "An AI chat assistant for DevOps, AWS Cloud, Linux and CI/CD questions. Built by Zaid Javeed with Next.js and Google Gemini, deployed on Vercel.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
