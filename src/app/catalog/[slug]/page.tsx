import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BatchReadinessLedger } from "@/components/catalog/BatchReadinessLedger";
import { CultivarDetailClient } from "@/components/catalog/CultivarDetailClient";
import { SiteFooter, SiteHeader } from "@/components/layout/SiteShell";
import { TRUCK_CAPACITY_BY_POLYBAG } from "@/lib/calc";
import { getCatalogCultivars, getCultivarBySlug } from "@/lib/catalog";
import {
  CATEGORY_LABELS,
  POLYBAG_SPEC_LABELS,
  formatInr,
  formatNumber,
} from "@/lib/format";

export const revalidate = 3600;

export async function generateStaticParams() {
  const cultivars = await getCatalogCultivars();
  return cultivars.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const cultivar = await getCultivarBySlug(slug);
  if (!cultivar) {
    return { title: "Cultivar Not Found | Hi-Tech Nursery" };
  }
  return {
    title: `${cultivar.name} | Wholesale B2B Catalog`,
    description: `MOQ ${cultivar.moq} ${cultivar.unitLabel}s · ${POLYBAG_SPEC_LABELS[cultivar.polybagSize]} · Tiered wholesale slabs and live polyhouse batch readiness.`,
  };
}

export default async function CultivarDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const cultivar = await getCultivarBySlug(slug);
  if (!cultivar) {
    notFound();
  }

  const gstLabel =
    cultivar.gstRate === 0 ? "0% GST (Exempt)" : `${cultivar.gstRate}% GST`;
  const eicherCap = TRUCK_CAPACITY_BY_POLYBAG["14ft-eicher"][cultivar.polybagSize];
  const multiDeckCap =
    TRUCK_CAPACITY_BY_POLYBAG["22ft-multideck"][cultivar.polybagSize];
  const totalNetOpen = cultivar.batches.reduce(
    (sum, b) => sum + b.netAvailableQty,
    0
  );

  return (
    <div className="flex min-h-screen flex-col bg-stone-50 text-stone-900">
      <SiteHeader
        activeRoute="catalog"
        title={cultivar.name}
        subtitle="Cultivar Technical Spec & Batch Ledger"
        rightSlot={
          <Link
            href="/"
            className="rounded-lg border border-stone-300 bg-stone-50 px-3 py-2 text-stone-700 hover:bg-stone-100"
          >
            ← All Cultivars
          </Link>
        }
      />

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-8 px-4 py-6 pb-28 sm:px-6 sm:py-8">
        {/* Top Hero Spec Card */}
        <section className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
          <div className="grid md:grid-cols-12">
            <div className="border-b border-stone-200 bg-stone-50 md:col-span-5 md:border-b-0 md:border-r">
              <img
                src={cultivar.imagePath}
                alt={cultivar.name}
                width={400}
                height={240}
                className="h-60 w-full object-cover md:h-full"
              />
            </div>

            <div className="p-5 sm:p-6 md:col-span-7">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                <span className="rounded-md bg-emerald-900 px-2.5 py-1 text-white">
                  MOQ {formatNumber(cultivar.moq)} {cultivar.unitLabel}s
                </span>
                <span className="rounded-md border border-stone-200 bg-stone-100 px-2.5 py-1 text-stone-800">
                  {POLYBAG_SPEC_LABELS[cultivar.polybagSize]}
                </span>
                <span className="rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1 text-amber-900">
                  HSN {cultivar.hsnCode} · {gstLabel}
                </span>
              </div>

              <p className="mt-3 text-xs font-semibold uppercase tracking-wider text-emerald-800">
                {CATEGORY_LABELS[cultivar.category]}
              </p>
              <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-stone-900">
                {cultivar.name}
              </h2>
              <p className="mt-1 text-sm text-stone-600">
                <span className="italic">{cultivar.botanicalName}</span> ·{" "}
                {cultivar.varietyTag}
              </p>

              <dl className="mt-5 grid grid-cols-2 gap-3 rounded-xl border border-stone-200 bg-stone-50 p-3.5 text-xs sm:grid-cols-4">
                <div>
                  <dt className="text-stone-500">Default Spacing</dt>
                  <dd className="mt-0.5 font-bold text-stone-900 tabular-nums">
                    {cultivar.defaultRowSpacingFt} × {cultivar.defaultPlantSpacingFt}{" "}
                    ft
                  </dd>
                </div>
                <div>
                  <dt className="text-stone-500">Net Open Stock</dt>
                  <dd className="mt-0.5 font-bold text-emerald-800 tabular-nums">
                    {formatNumber(totalNetOpen)} {cultivar.unitLabel}s
                  </dd>
                </div>
                <div>
                  <dt className="text-stone-500">14ft Eicher Cap</dt>
                  <dd className="mt-0.5 font-bold text-stone-900 tabular-nums">
                    {formatNumber(eicherCap)} {cultivar.unitLabel}s
                  </dd>
                </div>
                <div>
                  <dt className="text-stone-500">22ft Multi-Deck</dt>
                  <dd className="mt-0.5 font-bold text-stone-900 tabular-nums">
                    {formatNumber(multiDeckCap)} {cultivar.unitLabel}s
                  </dd>
                </div>
              </dl>

              {/* Full Slab Table */}
              <div className="mt-5">
                <h2 className="text-xs font-bold uppercase tracking-wide text-stone-600">
                  Tiered Wholesale Rate Card
                </h2>
                <div className="mt-2 overflow-x-auto rounded-xl border border-stone-200">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead className="bg-stone-100 text-[11px] font-semibold uppercase text-stone-600">
                      <tr>
                        <th className="px-3 py-2">Volume Tier</th>
                        <th className="px-3 py-2">Quantity Range</th>
                        <th className="px-3 py-2 text-right">
                          Rate / {cultivar.unitLabel}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-200">
                      {cultivar.priceSlabs.map((slab) => (
                        <tr key={slab.minQty}>
                          <td className="px-3 py-2 font-semibold text-stone-900">
                            {slab.tierLabel}
                          </td>
                          <td className="px-3 py-2 text-stone-600 tabular-nums">
                            {formatNumber(slab.minQty)}
                            {slab.maxQty
                              ? ` – ${formatNumber(slab.maxQty)}`
                              : "+"}{" "}
                            {cultivar.unitLabel}s
                          </td>
                          <td className="px-3 py-2 text-right font-bold text-emerald-800 tabular-nums">
                            {formatInr(slab.unitPriceInr)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Batch Readiness Ledger */}
        <section aria-labelledby="ledger-heading" className="space-y-3">
          <div>
            <h2
              id="ledger-heading"
              className="text-lg font-bold text-stone-900"
            >
              Live Batch Readiness &amp; Hardening Ledger
            </h2>
            <p className="text-xs text-stone-600">
              Real-time polyhouse propagation, shade-net hardening days, and
              unreserved commercial inventory.
            </p>
          </div>
          <BatchReadinessLedger
            batches={cultivar.batches}
            unitLabel={cultivar.unitLabel}
          />
        </section>

        {/* Interactive BOQ Allocation & Acreage Sizing */}
        <CultivarDetailClient cultivar={cultivar} />
      </main>

      <SiteFooter />
    </div>
  );
}
