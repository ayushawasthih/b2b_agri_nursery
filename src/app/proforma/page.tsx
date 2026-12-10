import type { Metadata } from "next";
import { ProformaCheckoutWorkspace } from "@/components/proforma/ProformaCheckoutWorkspace";
import { getCatalogCultivars } from "@/lib/catalog";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "GST Proforma Quote & Dispatch | Hi-Tech Nursery",
  description:
    "4-stage commercial B2B proforma quotation, server-verified wholesale slab pricing, printable A4 PDF quote, and WhatsApp dispatch desk handoff.",
};

export default async function ProformaPage() {
  const cultivars = await getCatalogCultivars();
  return <ProformaCheckoutWorkspace cultivars={cultivars} />;
}
