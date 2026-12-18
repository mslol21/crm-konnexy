import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Konnexy CRM",
  description: "CRM operacional interno da Konnexy para prospecção, funil e vendas.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <body className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
        {children}
      </body>
    </html>
  );
}
