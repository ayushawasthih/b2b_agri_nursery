import type { Metadata } from "next";
import { KisanI18nProvider } from "@/lib/kisan-i18n";
import "./globals.css";

export const metadata: Metadata = {
  title: "किसान हाई-टेक नर्सरी | Kisan Hi-Tech Farm Nursery",
  description:
    "असली कलमी फल के पौधे, रोग-मुक्त सब्ज़ी की पौध और प्रमाणित बीज — सीधे फार्म से सुरक्षित डिलीवरी।",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="hi">
      <body className="min-h-screen bg-[#FAF8F2] text-[#1C1917] antialiased">
        <KisanI18nProvider>{children}</KisanI18nProvider>
      </body>
    </html>
  );
}
