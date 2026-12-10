import type { Metadata } from "next";
import { DprEstimatorClient } from "@/components/dpr/DprEstimatorClient";
import { SiteFooter, SiteHeader } from "@/components/layout/SiteShell";
import { getCatalogCultivars } from "@/lib/catalog";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Farm Profit & Subsidy Calculator | Hi-Tech Farm Nursery",
  description:
    "Plan your 5-year fruit orchard cost, NHB / MIDH government subsidy, and expected farm income with printable bank DPR annexures.",
};

export default async function DprVaultPage() {
  const cultivars = await getCatalogCultivars();
  const graftCultivars = cultivars.filter((c) => c.category === "graft");

  return (
    <div className="flex min-h-screen flex-col bg-stone-50 text-stone-900 print:min-h-0 print:bg-white">
      <SiteHeader
        activeRoute="dpr-vault"
        title="Farm Profit & Subsidy Calculator"
        subtitle="5-Year Orchard Cost, Subsidy & Income Planner"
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
