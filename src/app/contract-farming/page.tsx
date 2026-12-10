import type { Metadata } from "next";
import { ContractPortalClient } from "@/components/contract/ContractPortalClient";
import { SiteFooter, SiteHeader } from "@/components/layout/SiteShell";
import { getCatalogCultivars } from "@/lib/catalog";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Contract & Dealer Rates | Hi-Tech Farm Nursery",
  description:
    "Advance contract plant booking schedules and trade-gated dealer rates for partner nurseries, FPOs, and bulk orchard projects.",
};

export default async function ContractFarmingPage() {
  const cultivars = await getCatalogCultivars();
  const pinRequired = Boolean(process.env.DISTRIBUTOR_ACCESS_PIN?.trim());

  return (
    <div className="flex min-h-screen flex-col bg-stone-50 text-stone-900">
      <SiteHeader
        activeRoute="contract-farming"
        title="Contract & Dealer Rates"
        subtitle="Partner Nurseries · FPOs · Advance Growing Contracts"
      />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 pb-28 sm:px-6 sm:py-8">
        <ContractPortalClient cultivars={cultivars} pinRequired={pinRequired} />
      </main>

      <SiteFooter />
    </div>
  );
}
