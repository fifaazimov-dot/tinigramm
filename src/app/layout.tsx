import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Tinigramm — Tezkor Chat",
  description: "Telegram uslubidagi real vaqtdagi tezkor chat ilovasi",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="uz" className="h-full">
      <body className="h-full antialiased">{children}</body>
    </html>
  );
}
