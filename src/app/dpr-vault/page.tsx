import type { Metadata } from "next";
import { DprEstimatorClient } from "@/components/dpr/DprEstimatorClient";
import { SiteFooter, SiteHeader } from "@/components/layout/SiteShell";
import { getCatalogCultivars } from "@/lib/catalog";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "DPR & Horticulture Subsidy Vault | Hi-Tech Nursery",
  description:
    "NABARD term loan and NHB / MIDH subsidy documentation vault with a 5-year orchard DPR cost & yield estimator and printable A4 annexures.",
};

export default async function DprVaultPage() {
  const cultivars = await getCatalogCultivars();
  const graftCultivars = cultivars.filter((c) => c.category === "graft");

  return (
    <div className="flex min-h-screen flex-col bg-stone-50 text-stone-900 print:min-h-0 print:bg-white">
      <SiteHeader
        activeRoute="dpr-vault"
        title="DPR & Horticulture Subsidy Vault"
        subtitle="NABARD · NHB · MIDH Appraisal Desk"
      />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 pb-28 sm:px-6 sm:py-8 print:max-w-none print:p-0">
        <DprEstimatorClient
          graftCultivars={graftCultivars.length > 0 ? graftCultivars : cultivars}
        />
      </main>

      <SiteFooter />
    </div>
  );
}
