"use client";

import Link from "next/link";
import { calculateSlabPricing } from "@/lib/calc";
import type { CatalogCultivar } from "@/lib/catalog-types";
import {
  formatInr,
  formatNumber,
  getCultivarDisplayImage,
} from "@/lib/format";
import {
  KISAN_UI,
  getCultivarCopy,
  getUnitCopy,
  useKisanI18n,
} from "@/lib/kisan-i18n";

interface CultivarCardProps {
  cultivar: CatalogCultivar;
  draftQuantity: number;
  selectedAcres: number;
  acreageInfo?: {
    recommendedQty: number;
    estimatedTotalInr: number;
  };
  onSetQuantity: (cultivar: CatalogCultivar, quantity: number) => void;
  onRemove: (slug: string) => void;
}

export function CultivarCard({
  cultivar,
  draftQuantity,
  selectedAcres,
  acreageInfo,
  onSetQuantity,
  onRemove,
}: CultivarCardProps) {
  const { lang, t } = useKisanI18n();
  const copy = getCultivarCopy(
    cultivar.slug,
    cultivar.name,
    cultivar.varietyTag,
    cultivar.category
  );
  const imageSrc = getCultivarDisplayImage(cultivar.imagePath);

  const unitSingular = getUnitCopy(cultivar.unitLabel, lang, false);
  const unitPlural = getUnitCopy(cultivar.unitLabel, lang, true);

  const addQty =
    selectedAcres > 0 && acreageInfo
      ? acreageInfo.recommendedQty
      : cultivar.moq;

  // Evaluate current active slab (from cart qty, or acreage preview qty, or MOQ)
  const previewQty = draftQuantity >= cultivar.moq ? draftQuantity : addQty;
  const activePricing = calculateSlabPricing({
    quantity: previewQty,
    moq: cultivar.moq,
    slabs: cultivar.priceSlabs,
    basePriceInr: cultivar.basePriceInr,
    gstRatePct: cultivar.gstRate,
  });

  const currentUnitPrice = activePricing.ok
    ? activePricing.unitPriceInr
    : cultivar.basePriceInr;
  const nextTier = activePricing.ok ? activePricing.nextTier : null;
  const isDiscountApplied =
    activePricing.ok && activePricing.unitPriceInr < cultivar.basePriceInr;

  const stepAmount =
    cultivar.category === "graft"
      ? 250
      : cultivar.category === "plug-tray"
        ? 25
        : 25;

  const isSelected = draftQuantity > 0;

  return (
    <article
      className={`flex flex-col justify-between overflow-hidden rounded-3xl border bg-white shadow-sm transition ${
        isSelected
          ? "border-emerald-700 ring-2 ring-emerald-700/20"
          : "border-stone-200 hover:border-emerald-700/40 hover:shadow-md"
      }`}
    >
      <div>
        {/* 1. Large 4:3 Image + Harvest Badge */}
        <Link
          href={`/catalog/${cultivar.slug}`}
          className="relative block aspect-[4/3] w-full overflow-hidden border-b border-stone-100 bg-stone-100"
        >
          <img
            src={imageSrc}
            alt={copy.name[lang]}
            width={720}
            height={540}
            loading="lazy"
            className="h-full w-full object-cover transition duration-300 hover:scale-[1.02]"
          />
          <span className="absolute left-3 top-3 rounded-full bg-emerald-950/90 px-3.5 py-1.5 text-xs font-extrabold text-white shadow-sm backdrop-blur-sm">
            {copy.harvestBadge[lang]}
          </span>
        </Link>

        <div className="p-4 sm:p-5">
          {/* 2. Bold Name + 1-line Simple Benefit */}
          <h3 className="text-lg font-extrabold leading-snug text-[#1C1917] sm:text-xl">
            <Link
              href={`/catalog/${cultivar.slug}`}
              className="hover:text-emerald-800 hover:underline"
            >
              {copy.name[lang]}
            </Link>
          </h3>
          <p className="mt-1 text-sm leading-snug text-stone-600">
            {copy.benefit[lang]}
          </p>

          {/* Acreage Recommendation Amber Badge */}
          {selectedAcres > 0 && acreageInfo && (
            <div className="mt-3 rounded-2xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-extrabold text-amber-950 tabular-nums sm:text-sm">
              {lang === "hi"
                ? `🚜 ${selectedAcres} एकड़ के लिए: ${formatNumber(acreageInfo.recommendedQty)} ${unitPlural} • ${formatInr(acreageInfo.estimatedTotalInr)}`
                : `🚜 For ${selectedAcres} Acres: ${formatNumber(acreageInfo.recommendedQty)} ${unitPlural} • ${formatInr(acreageInfo.estimatedTotalInr)}`}
            </div>
          )}

          {/* 3. Clean Price Box */}
          <div className="mt-3.5 rounded-2xl border border-stone-200 bg-[#FAF8F2] p-3.5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-xl font-extrabold text-[#1C1917] tabular-nums">
                {formatInr(currentUnitPrice)}{" "}
                <span className="text-sm font-bold text-stone-600">
                  / {unitSingular}
                </span>
              </p>
              <span className="text-xs font-bold text-stone-600 tabular-nums">
                {lang === "hi"
                  ? `कम से कम ${formatNumber(cultivar.moq)} ${unitPlural}`
                  : `Min. ${formatNumber(cultivar.moq)} ${unitPlural}`}
              </span>
            </div>

            <div className="mt-2 flex flex-wrap gap-1.5">
              {isDiscountApplied && (
                <span className="inline-flex items-center rounded-full bg-emerald-700 px-3 py-1 text-xs font-extrabold text-white">
                  {lang === "hi"
                    ? "✓ बड़ा थोक रेट लागू!"
                    : "✓ Bulk Discount Applied!"}
                </span>
              )}
              {nextTier ? (
                <span className="inline-flex items-center rounded-full border border-emerald-300 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-900 tabular-nums">
                  {lang === "hi"
                    ? `${formatNumber(nextTier.minQty)}+ पर ${formatInr(nextTier.unitPriceInr)}`
                    : `${formatNumber(nextTier.minQty)}+ at ${formatInr(nextTier.unitPriceInr)}`}
                </span>
              ) : (
                !isDiscountApplied && (
                  <span className="inline-flex items-center rounded-full bg-emerald-700 px-3 py-1 text-xs font-extrabold text-white">
                    {lang === "hi"
                      ? "✓ बड़ा थोक रेट लागू!"
                      : "✓ Best Bulk Rate Applied!"}
                  </span>
                )
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 4. Giant Thumb Action / Stepper */}
      <div className="border-t border-stone-200 bg-stone-50/80 p-4">
        {!isSelected ? (
          <button
            type="button"
            onClick={() => onSetQuantity(cultivar, addQty)}
            className="min-h-[52px] w-full rounded-2xl bg-emerald-700 px-4 py-3 text-base font-extrabold text-white shadow-sm transition hover:bg-emerald-800 active:scale-[0.99]"
          >
            {selectedAcres > 0 && acreageInfo
              ? lang === "hi"
                ? `+ ${formatNumber(addQty)} ${unitPlural} पर्ची में जोड़ें`
                : `+ Add ${formatNumber(addQty)} ${unitPlural}`
              : t(KISAN_UI.addToSlip)}
          </button>
        ) : (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2 rounded-2xl border border-emerald-700 bg-white p-1.5 shadow-sm">
              <button
                type="button"
                aria-label="Decrease quantity"
                onClick={() => {
                  const next = Math.max(cultivar.moq, draftQuantity - stepAmount);
                  onSetQuantity(cultivar, next);
                }}
                disabled={draftQuantity <= cultivar.moq}
                className="flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl bg-stone-100 text-xl font-extrabold text-[#1C1917] transition hover:bg-stone-200 disabled:opacity-40"
              >
                −
              </button>

              <div className="min-w-0 flex-1 text-center tabular-nums">
                <p className="text-sm font-extrabold text-[#1C1917]">
                  {formatNumber(draftQuantity)} {unitPlural}
                </p>
                {activePricing.ok ? (
                  <p className="text-xs font-bold text-emerald-800">
                    {formatInr(activePricing.totalInr)}
                    {activePricing.savingsVsBaseInr > 0 &&
                      ` (${lang === "hi" ? "बचत" : "Save"} ${formatInr(activePricing.savingsVsBaseInr)})`}
                  </p>
                ) : (
                  <p className="text-xs font-bold text-red-700">
                    {lang === "hi"
                      ? `कम से कम ${formatNumber(cultivar.moq)}`
                      : `Min ${formatNumber(cultivar.moq)}`}
                  </p>
                )}
              </div>

              <button
                type="button"
                aria-label="Increase quantity"
                onClick={() =>
                  onSetQuantity(cultivar, draftQuantity + stepAmount)
                }
                className="flex min-h-[48px] min-w-[48px] items-center justify-center rounded-xl bg-emerald-700 text-xl font-extrabold text-white transition hover:bg-emerald-800"
              >
                +
              </button>
            </div>

            {/* Quick Preset Chips: MOQ, Next Bulk Slab, Remove */}
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => onSetQuantity(cultivar, cultivar.moq)}
                  className={`min-h-[38px] rounded-xl border px-2.5 py-1 text-xs font-bold tabular-nums ${
                    draftQuantity === cultivar.moq
                      ? "border-emerald-700 bg-emerald-50 text-emerald-900"
                      : "border-stone-300 bg-white text-stone-700 hover:bg-stone-100"
                  }`}
                >
                  MOQ {formatNumber(cultivar.moq)}
                </button>
                {nextTier && (
                  <button
                    type="button"
                    onClick={() => onSetQuantity(cultivar, nextTier.minQty)}
                    className="min-h-[38px] rounded-xl border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-900 tabular-nums hover:bg-emerald-100"
                  >
                    {formatNumber(nextTier.minQty)}+ ({formatInr(nextTier.unitPriceInr)})
                  </button>
                )}
              </div>

              <button
                type="button"
                onClick={() => onRemove(cultivar.slug)}
                className="min-h-[38px] rounded-xl px-2.5 py-1 text-xs font-bold text-red-700 hover:bg-red-50"
              >
                {t(KISAN_UI.removeItem)}
              </button>
            </div>
          </div>
        )}
      </div>
    </article>
  );
}
