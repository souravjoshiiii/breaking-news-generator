import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "SKS News 24x7 Breaking News Generator",
  description: "Generate Hindi breaking-news posters and videos from text, images, and video."
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
