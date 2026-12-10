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
  UNIT_PLAIN_LABELS,
  formatInr,
  formatNumber,
  getCultivarDisplayImage,
  getMaturityBadge,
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
    return { title: "Plant Not Found | Hi-Tech Farm Nursery" };
  }
  return {
    title: `${cultivar.name} | Hi-Tech Farm Nursery`,
    description: `${getMaturityBadge(cultivar.slug)} · Min. ${cultivar.moq} ${UNIT_PLAIN_LABELS[cultivar.unitLabel]}s · Direct farm rates and ready stock.`,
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
  const lowestSlab = cultivar.priceSlabs[cultivar.priceSlabs.length - 1];
  const startingPrice = lowestSlab?.unitPriceInr ?? cultivar.basePriceInr;
  const unitWord = UNIT_PLAIN_LABELS[cultivar.unitLabel];
  const maturityBadge = getMaturityBadge(cultivar.slug);
  const imageSrc = getCultivarDisplayImage(cultivar.imagePath);

  return (
    <div className="flex min-h-screen flex-col bg-stone-50 text-stone-900">
      <SiteHeader
        activeRoute="catalog"
        title={cultivar.name}
        subtitle="Plant & Seed Details"
        rightSlot={
          <Link
            href="/"
            className="rounded-lg border border-stone-300 bg-stone-50 px-3 py-2 text-stone-700 hover:bg-stone-100"
          >
            ← All Plants &amp; Seeds
          </Link>
        }
      />

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-8 px-4 py-6 pb-28 sm:px-6 sm:py-8">
        {/* Top Plain-Language Hero Card */}
        <section className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
          <div className="grid md:grid-cols-12">
            <div className="relative border-b border-stone-200 bg-stone-50 md:col-span-5 md:border-b-0 md:border-r">
              <img
                src={imageSrc}
                alt={cultivar.name}
                width={720}
                height={450}
                className="h-64 w-full object-cover md:h-full"
              />
              <span className="absolute left-3 top-3 rounded-full bg-emerald-950/90 px-3 py-1 text-xs font-bold text-white shadow-sm">
                {maturityBadge}
              </span>
            </div>

            <div className="p-5 sm:p-6 md:col-span-7">
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                <span className="rounded-full bg-emerald-900 px-3 py-1 text-white">
                  {CATEGORY_LABELS[cultivar.category]}
                </span>
                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-emerald-900">
                  {maturityBadge}
                </span>
              </div>

              <h2 className="mt-3 text-2xl font-extrabold tracking-tight text-stone-900">
                {cultivar.name}
              </h2>

              <p className="mt-2 text-lg font-extrabold text-emerald-800 tabular-nums">
                From {formatInr(startingPrice)} / {unitWord}
                <span className="ml-2 text-sm font-semibold text-stone-600">
                  • Min. {formatNumber(cultivar.moq)} {unitWord}s
                </span>
              </p>

              <dl className="mt-4 grid grid-cols-2 gap-3 rounded-xl border border-stone-200 bg-stone-50 p-3.5 text-xs sm:grid-cols-3">
                <div>
                  <dt className="text-stone-500">Recommended Spacing</dt>
                  <dd className="mt-0.5 font-bold text-stone-900 tabular-nums">
                    {cultivar.defaultRowSpacingFt} ×{" "}
                    {cultivar.defaultPlantSpacingFt} ft
                  </dd>
                </div>
                <div>
                  <dt className="text-stone-500">Ready Stock</dt>
                  <dd className="mt-0.5 font-bold text-emerald-800 tabular-nums">
                    {formatNumber(totalNetOpen)} {unitWord}s
                  </dd>
                </div>
                <div className="col-span-2 sm:col-span-1">
                  <dt className="text-stone-500">Minimum Lot</dt>
                  <dd className="mt-0.5 font-bold text-stone-900 tabular-nums">
                    {formatNumber(cultivar.moq)} {unitWord}s
                  </dd>
                </div>
              </dl>

              {/* Simple Bulk Quantity Rate Card */}
              <div className="mt-5">
                <h3 className="text-xs font-bold uppercase tracking-wide text-stone-600">
                  Bulk Quantity Rates (More Plants = Lower Rate)
                </h3>
                <div className="mt-2 overflow-x-auto rounded-xl border border-stone-200">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead className="bg-stone-100 text-[11px] font-semibold uppercase text-stone-600">
                      <tr>
                        <th className="px-3 py-2">Order Size</th>
                        <th className="px-3 py-2">Quantity</th>
                        <th className="px-3 py-2 text-right">
                          Price / {unitWord}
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
                            {unitWord}s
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

        {/* Interactive Quote Allocation & Acreage Sizing */}
        <CultivarDetailClient cultivar={cultivar} />

        {/* Progressive Disclosure: Technical & Tender Specifications */}
        <details className="group rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-6">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-stone-900 sm:text-lg">
                Technical &amp; Tender Specifications
              </h2>
              <p className="text-xs text-stone-500">
                Botanical name, polybag dimensions, HSN/GST code, truckload
                capacity, and nursery batch ledger for FPOs &amp; tenders.
              </p>
            </div>
            <span className="shrink-0 rounded-lg border border-stone-300 bg-stone-50 px-3 py-1.5 text-xs font-semibold text-stone-700 group-open:hidden">
              Show Specs ▾
            </span>
            <span className="hidden shrink-0 rounded-lg border border-emerald-700 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-900 group-open:inline-block">
              Hide Specs ▴
            </span>
          </summary>

          <div className="mt-5 space-y-6 border-t border-stone-200 pt-5">
            <dl className="grid grid-cols-1 gap-3 rounded-xl border border-stone-200 bg-stone-50 p-4 text-xs sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <dt className="text-stone-500">Botanical Name</dt>
                <dd className="mt-0.5 font-semibold italic text-stone-900">
                  {cultivar.botanicalName}
                </dd>
              </div>
              <div>
                <dt className="text-stone-500">Grafting / Nursery Tag</dt>
                <dd className="mt-0.5 font-semibold text-stone-900">
                  {cultivar.varietyTag}
                </dd>
              </div>
              <div>
                <dt className="text-stone-500">Polybag / Pack Size</dt>
                <dd className="mt-0.5 font-semibold text-stone-900">
                  {POLYBAG_SPEC_LABELS[cultivar.polybagSize]}
                </dd>
              </div>
              <div>
                <dt className="text-stone-500">HSN Code &amp; GST</dt>
                <dd className="mt-0.5 font-semibold text-stone-900">
                  HSN {cultivar.hsnCode} · {gstLabel}
                </dd>
              </div>
              <div>
                <dt className="text-stone-500">14ft Eicher Truck Capacity</dt>
                <dd className="mt-0.5 font-semibold text-stone-900 tabular-nums">
                  {formatNumber(eicherCap)} {cultivar.unitLabel}s
                </dd>
              </div>
              <div>
                <dt className="text-stone-500">22ft Multi-Deck Capacity</dt>
                <dd className="mt-0.5 font-semibold text-stone-900 tabular-nums">
                  {formatNumber(multiDeckCap)} {cultivar.unitLabel}s
                </dd>
              </div>
            </dl>

            <div>
              <h3 className="mb-2 text-sm font-bold text-stone-900">
                Production Batch Readiness &amp; Hardening Ledger
              </h3>
              <BatchReadinessLedger
                batches={cultivar.batches}
                unitLabel={cultivar.unitLabel}
              />
            </div>
          </div>
        </details>
      </main>

      <SiteFooter />
    </div>
  );
}
