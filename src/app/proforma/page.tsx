import type { Metadata } from "next";
import { ProformaCheckoutWorkspace } from "@/components/proforma/ProformaCheckoutWorkspace";
import { getCatalogCultivars } from "@/lib/catalog";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Instant Price Quote & Farm Booking | Hi-Tech Farm Nursery",
  description:
    "Get an instant bulk price quote, printable A4 bill, and WhatsApp farm delivery booking in 3 quick steps.",
};

export default async function ProformaPage() {
  const cultivars = await getCatalogCultivars();
  return <ProformaCheckoutWorkspace cultivars={cultivars} />;
}
