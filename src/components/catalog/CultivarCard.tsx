"use client";

import Link from "next/link";
import type { CatalogCultivar } from "@/lib/catalog-types";
import {
  CATEGORY_SHORT_LABELS,
  UNIT_PLAIN_LABELS,
  formatInr,
  formatNumber,
  getCultivarDisplayImage,
  getMaturityBadge,
} from "@/lib/format";

interface CultivarCardProps {
  cultivar: CatalogCultivar;
  draftQuantity: number;
  onSetQuantity: (cultivar: CatalogCultivar, quantity: number) => void;
  onSizeByAcreage: (slug: string) => void;
}

export function CultivarCard({
  cultivar,
  draftQuantity,
  onSetQuantity,
  onSizeByAcreage,
}: CultivarCardProps) {
  const lowestSlab = cultivar.priceSlabs[cultivar.priceSlabs.length - 1];
  const startingPrice = lowestSlab?.unitPriceInr ?? cultivar.basePriceInr;
  const unitWord = UNIT_PLAIN_LABELS[cultivar.unitLabel];
  const maturityBadge = getMaturityBadge(cultivar.slug);
  const imageSrc = getCultivarDisplayImage(cultivar.imagePath);

  const readyQty = cultivar.batches
    .filter((b) => b.status === "ready")
    .reduce((sum, b) => sum + b.netAvailableQty, 0);

  const nextBatch = cultivar.batches[0];
  const availabilityText =
    readyQty > 0
      ? `Ready Now • ${formatNumber(readyQty)} ${unitWord}s in stock`
      : nextBatch
        ? `Ready ${nextBatch.readyDate} • ${formatNumber(nextBatch.netAvailableQty)} ${unitWord}s`
        : "Available on Advance Booking";

  const minQty = cultivar.moq;
  const doubleQty = cultivar.moq * 2;
  const isMinSelected = draftQuantity === minQty;
  const isDoubleSelected = draftQuantity === doubleQty;

  return (
    <article className="flex flex-col justify-between overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm transition hover:border-emerald-700/40 hover:shadow-md">
      <div>
        {/* Large Visual Photo Area */}
        <Link
          href={`/catalog/${cultivar.slug}`}
          className="relative block overflow-hidden border-b border-stone-100 bg-stone-100"
        >
          <img
            src={imageSrc}
            alt={cultivar.name}
            width={720}
            height={450}
            loading="lazy"
            className="h-52 w-full object-cover transition duration-300 hover:scale-[1.02]"
          />
          <span className="absolute left-3 top-3 rounded-full bg-emerald-950/90 px-3 py-1 text-[11px] font-bold text-white shadow-sm backdrop-blur-sm">
            {maturityBadge}
          </span>
          {draftQuantity > 0 && (
            <span className="absolute right-3 top-3 rounded-full bg-amber-400 px-2.5 py-1 text-[11px] font-extrabold text-stone-950 shadow-sm tabular-nums">
              ✓ {formatNumber(draftQuantity)} in quote
            </span>
          )}
        </Link>

        <div className="p-4 sm:p-5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">
            {CATEGORY_SHORT_LABELS[cultivar.category]}
          </p>

          <h3 className="mt-1 text-lg font-extrabold leading-snug text-stone-900">
            <Link
              href={`/catalog/${cultivar.slug}`}
              className="hover:text-emerald-800 hover:underline"
            >
              {cultivar.name}
            </Link>
          </h3>

          <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-emerald-800">
            <span
              className={`inline-block h-2 w-2 rounded-full ${
                readyQty > 0 ? "bg-emerald-600" : "bg-amber-500"
              }`}
            />
            {availabilityText}
          </p>

          {/* Plain Starting Price */}
          <div className="mt-3.5 rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2.5">
            <p className="text-base font-extrabold text-stone-900 tabular-nums">
              From {formatInr(startingPrice)} / {unitWord}
              <span className="ml-1.5 text-xs font-semibold text-stone-600">
                • Min. {formatNumber(cultivar.moq)}
              </span>
            </p>
            {startingPrice < cultivar.basePriceInr && (
              <p className="mt-0.5 text-[11px] text-stone-500 tabular-nums">
                Standard min. lot rate: {formatInr(cultivar.basePriceInr)}/
                {unitWord} · Lower rates on bigger orders
              </p>
            )}
          </div>
        </div>
      </div>

      {/* 1-Tap Quantity Preset Pills & Details Link */}
      <div className="border-t border-stone-200 bg-stone-50/70 p-4">
        <p className="mb-2 text-[11px] font-semibold text-stone-600">
          Tap to add to your quote:
        </p>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => onSetQuantity(cultivar, minQty)}
            className={`rounded-full border px-3 py-1.5 text-xs font-bold transition tabular-nums ${
              isMinSelected
                ? "border-emerald-800 bg-emerald-800 text-white shadow-sm"
                : "border-emerald-700/40 bg-white text-emerald-900 hover:bg-emerald-50"
            }`}
          >
            Min. {formatNumber(minQty)}
          </button>
          <button
            type="button"
            onClick={() => onSetQuantity(cultivar, doubleQty)}
            className={`rounded-full border px-3 py-1.5 text-xs font-bold transition tabular-nums ${
              isDoubleSelected
                ? "border-emerald-800 bg-emerald-800 text-white shadow-sm"
                : "border-emerald-700/40 bg-white text-emerald-900 hover:bg-emerald-50"
            }`}
          >
            2× ({formatNumber(doubleQty)})
          </button>
          <button
            type="button"
            onClick={() => onSizeByAcreage(cultivar.slug)}
            className="rounded-full border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-800 transition hover:bg-stone-100"
          >
            Calculate by Acres
          </button>
        </div>

        <Link
          href={`/catalog/${cultivar.slug}`}
          className="mt-3 block text-center text-xs font-semibold text-emerald-800 hover:text-emerald-950 hover:underline"
        >
          View Details, Spacing &amp; Bulk Rates →
        </Link>
      </div>
    </article>
  );
}
