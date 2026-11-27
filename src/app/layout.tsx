import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Simple Metrics Dashboard",
  description: "The general condition of the Australian economy, in plain English.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full" data-scroll-behavior="smooth">
      <body className="flex min-h-full flex-col font-sans">{children}</body>
    </html>
  );
}
