"use client";

import Link from "next/link";
import type { CatalogCultivar } from "@/lib/catalog-types";
import {
  CATEGORY_SHORT_LABELS,
  POLYBAG_SPEC_LABELS,
  formatInr,
  formatNumber,
} from "@/lib/format";
import { BatchReadinessLedger } from "./BatchReadinessLedger";

interface CultivarCardProps {
  cultivar: CatalogCultivar;
  draftQuantity: number;
  onAddMoqLot: (cultivar: CatalogCultivar) => void;
  onSizeByAcreage: (slug: string) => void;
}

export function CultivarCard({
  cultivar,
  draftQuantity,
  onAddMoqLot,
  onSizeByAcreage,
}: CultivarCardProps) {
  const lowestSlab = cultivar.priceSlabs[cultivar.priceSlabs.length - 1];
  const gstLabel =
    cultivar.gstRate === 0 ? "0% GST (Exempt)" : `${cultivar.gstRate}% GST`;

  return (
    <article className="flex flex-col justify-between overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm transition hover:border-emerald-700/40 hover:shadow-md">
      <div>
        {/* Lightweight SVG / WebP visual */}
        <Link
          href={`/catalog/${cultivar.slug}`}
          className="block border-b border-stone-100 bg-stone-50"
        >
          <img
            src={cultivar.imagePath}
            alt={cultivar.name}
            width={400}
            height={240}
            loading="lazy"
            className="h-44 w-full object-cover"
          />
        </Link>

        <div className="p-4">
          {/* Top badges */}
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
            <span className="rounded-md bg-emerald-900 px-2 py-0.5 text-white">
              MOQ {formatNumber(cultivar.moq)} {cultivar.unitLabel}s
            </span>
            <span className="rounded-md border border-stone-200 bg-stone-100 px-2 py-0.5 text-stone-700">
              {POLYBAG_SPEC_LABELS[cultivar.polybagSize]}
            </span>
            <span className="rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-amber-900">
              HSN {cultivar.hsnCode} · {gstLabel}
            </span>
          </div>

          <p className="mt-2.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-800">
            {CATEGORY_SHORT_LABELS[cultivar.category]}
          </p>
          <h3 className="mt-0.5 text-base font-bold leading-snug text-stone-900">
            <Link
              href={`/catalog/${cultivar.slug}`}
              className="hover:text-emerald-800 hover:underline"
            >
              {cultivar.name}
            </Link>
          </h3>
          <p className="mt-0.5 text-xs text-stone-500">
            <span className="italic">{cultivar.botanicalName}</span> ·{" "}
            {cultivar.varietyTag}
          </p>

          {/* Tiered Wholesale Slab Table */}
          <div className="mt-3.5 rounded-xl border border-stone-200 bg-stone-50/70 p-2.5">
            <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold text-stone-600">
              <span>Wholesale Tier Slabs</span>
              {lowestSlab && (
                <span className="text-emerald-800 tabular-nums">
                  Down to {formatInr(lowestSlab.unitPriceInr)}/{cultivar.unitLabel}
                </span>
              )}
            </div>
            <div className="divide-y divide-stone-200/80 text-xs">
              {cultivar.priceSlabs.map((slab) => (
                <div
                  key={`${cultivar.slug}-${slab.minQty}`}
                  className="flex items-center justify-between py-1 tabular-nums"
                >
                  <span className="text-stone-600">
                    {formatNumber(slab.minQty)}
                    {slab.maxQty ? `–${formatNumber(slab.maxQty)}` : "+"}{" "}
                    {cultivar.unitLabel}s
                  </span>
                  <span className="font-bold text-stone-900">
                    {formatInr(slab.unitPriceInr)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Live Batch Readiness Ledger (compact) */}
          <div className="mt-3.5">
            <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-stone-600">
              Live Batch Readiness Ledger
            </p>
            <BatchReadinessLedger
              batches={cultivar.batches}
              unitLabel={cultivar.unitLabel}
              compact
            />
          </div>
        </div>
      </div>

      {/* Wholesale Actions (Strictly MOQ-enforced) */}
      <div className="border-t border-stone-200 bg-stone-50/70 p-3.5">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onAddMoqLot(cultivar)}
            className="rounded-xl bg-emerald-800 px-3 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-900"
          >
            {draftQuantity > 0
              ? `+${formatNumber(cultivar.moq)} Lot (${formatNumber(draftQuantity)} in BOQ)`
              : `Add MOQ Lot (${formatNumber(cultivar.moq)})`}
          </button>
          <button
            type="button"
            onClick={() => onSizeByAcreage(cultivar.slug)}
            className="rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-stone-800 transition hover:bg-stone-100"
          >
            Size by Acreage
          </button>
        </div>
        <Link
          href={`/catalog/${cultivar.slug}`}
          className="mt-2 block text-center text-xs font-semibold text-emerald-800 hover:text-emerald-950 hover:underline"
        >
          Full Batch Ledger &amp; Technical Specs →
        </Link>
      </div>
    </article>
  );
}
