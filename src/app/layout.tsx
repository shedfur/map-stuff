import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "National Infra Atlas",
  description: "Explore India's major infrastructure projects.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
