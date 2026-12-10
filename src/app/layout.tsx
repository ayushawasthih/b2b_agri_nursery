import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Hi-Tech Nursery | Commercial B2B Wholesale Agri-Nursery",
  description:
    "Wholesale grafted fruit saplings, F1 vegetable plug trays, and certified bulk seeds for orchardists, FPOs, and institutional tenders.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-stone-50 text-stone-900 antialiased">
        {children}
      </body>
    </html>
  );
}
