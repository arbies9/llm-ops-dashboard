import "./globals.css";
import type { ReactNode } from "react";

export const metadata = {
  title: "llm-ops-dashboard | Local LLM operations",
  description:
    "A local proxy and dashboard for LLM latency, spend, cache, and reliability metrics.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen overflow-x-hidden bg-neutral-50 text-neutral-900 antialiased dark:bg-neutral-950 dark:text-neutral-100">
        {children}
      </body>
    </html>
  );
}
