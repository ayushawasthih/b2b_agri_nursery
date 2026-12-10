"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { calculateSlabPricing, calculateTruckload } from "@/lib/calc";
import type { TruckLoadItem } from "@/lib/calc/types";
import type { CatalogCultivar } from "@/lib/catalog-types";
import {
  CATEGORY_SHORT_LABELS,
  UNIT_PLAIN_LABELS,
  formatInr,
  formatNumber,
  getPlainTruckDeliveryText,
} from "@/lib/format";
import { useBoqDraft } from "./useBoqDraft";

interface QuickBoqMatrixProps {
  cultivars: readonly CatalogCultivar[];
}

export function QuickBoqMatrix({ cultivars }: QuickBoqMatrixProps) {
  const {
    linesBySlug,
    activeLines,
    hydrated,
    setLineQuantity,
    setLineBatch,
    removeLine,
    clearDraft,
  } = useBoqDraft();

  const [showActiveOnly, setShowActiveOnly] = useState(false);

  const visibleCultivars = useMemo(() => {
    if (!showActiveOnly) return cultivars;
    return cultivars.filter((c) => (linesBySlug[c.slug]?.quantity ?? 0) > 0);
  }, [cultivars, showActiveOnly, linesBySlug]);

  const evaluatedRows = useMemo(() => {
    return cultivars.map((cultivar) => {
      const draft = linesBySlug[cultivar.slug];
      const qty = draft?.quantity ?? 0;
      const pricing =
        qty > 0
          ? calculateSlabPricing({
              quantity: qty,
              moq: cultivar.moq,
              slabs: cultivar.priceSlabs,
              basePriceInr: cultivar.basePriceInr,
              gstRatePct: cultivar.gstRate,
            })
          : null;

      const selectedBatchCode =
        draft?.selectedBatchCode ??
        cultivar.batches.find((b) => b.status === "ready")?.batchCode ??
        cultivar.batches[0]?.batchCode ??
        "";

      return {
        cultivar,
        qty,
        draft,
        selectedBatchCode,
        pricing,
      };
    });
  }, [cultivars, linesBySlug]);

  const summary = useMemo(() => {
    let totalUnits = 0;
    let subtotalInr = 0;
    let gstInr = 0;
    let totalSavingsInr = 0;
    let moqViolations = 0;
    let validLines = 0;
    const truckItems: TruckLoadItem[] = [];

    for (const row of evaluatedRows) {
      if (row.qty <= 0) continue;
      totalUnits += row.qty;
      truckItems.push({
        polybagSize: row.cultivar.polybagSize,
        quantity: row.qty,
        label: row.cultivar.name,
      });

      if (row.pricing && row.pricing.ok) {
        validLines += 1;
        subtotalInr += row.pricing.subtotalInr;
        gstInr += row.pricing.gstInr;
        totalSavingsInr += row.pricing.savingsVsBaseInr;
      } else {
        moqViolations += 1;
      }
    }

    const truckload = calculateTruckload(truckItems);

    return {
      totalUnits,
      subtotalInr,
      gstInr,
      grandTotalInr: subtotalInr + gstInr,
      totalSavingsInr,
      moqViolations,
      validLines,
      truckload,
    };
  }, [evaluatedRows]);

  const rowMap = useMemo(
    () => new Map(evaluatedRows.map((r) => [r.cultivar.slug, r])),
    [evaluatedRows]
  );

  const canProceedToProforma =
    summary.validLines > 0 && summary.moqViolations === 0;

  return (
    <section
      id="quick-boq-matrix"
      aria-labelledby="quick-boq-heading"
      className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-stone-200 pb-4">
        <div>
          <span className="inline-flex items-center rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-800">
            Bulk Order Table · Instant Volume Discounts
          </span>
          <h2
            id="quick-boq-heading"
            className="mt-1.5 text-lg font-bold text-stone-900 sm:text-xl"
          >
            Fast Price List
          </h2>
          <p className="mt-0.5 text-xs text-stone-600">
            Enter quantities for multiple plants or seeds together. Apni zaroorat
            daalein aur turant bulk rate dekhein.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowActiveOnly((v) => !v)}
            className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
              showActiveOnly
                ? "border-emerald-700 bg-emerald-50 text-emerald-900"
                : "border-stone-300 bg-white text-stone-700 hover:bg-stone-50"
            }`}
          >
            {showActiveOnly
              ? `Showing Selected (${activeLines.length})`
              : `Selected Items (${hydrated ? activeLines.length : 0})`}
          </button>
          {activeLines.length > 0 && (
            <button
              type="button"
              onClick={clearDraft}
              className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-600 hover:bg-stone-100"
            >
              Clear List
            </button>
          )}
        </div>
      </div>

      <div className="mt-5 grid gap-6 xl:grid-cols-12">
        {/* Matrix / Mobile Cards */}
        <div className="min-w-0 xl:col-span-8">
          {visibleCultivars.length === 0 ? (
            <div className="rounded-xl border border-dashed border-stone-300 bg-stone-50 p-8 text-center">
              <p className="text-sm font-medium text-stone-700">
                No plants or seeds selected in your list yet.
              </p>
              <button
                type="button"
                onClick={() => setShowActiveOnly(false)}
                className="mt-3 rounded-lg bg-emerald-800 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-900"
              >
                Show All Plants &amp; Seeds
              </button>
            </div>
          ) : (
            <>
              {/* Mobile & Tablet Stacked Cards (< lg) */}
              <div className="space-y-3 lg:hidden">
                {visibleCultivars.map((cultivar) => {
                  const row = rowMap.get(cultivar.slug);
                  if (!row) return null;
                  const stepInc =
                    cultivar.category === "graft"
                      ? 1000
                      : cultivar.category === "plug-tray"
                        ? 50
                        : 25;

                  return (
                    <div
                      key={cultivar.slug}
                      className={`rounded-xl border p-3.5 transition ${
                        row.qty > 0
                          ? row.pricing?.ok
                            ? "border-emerald-300 bg-emerald-50/30"
                            : "border-red-300 bg-red-50/40"
                          : "border-stone-200 bg-white"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <span className="text-[11px] font-semibold uppercase tracking-wide text-emerald-800">
                            {CATEGORY_SHORT_LABELS[cultivar.category]} · Min.{" "}
                            {formatNumber(cultivar.moq)}
                          </span>
                          <h3 className="truncate text-sm font-bold text-stone-900">
                            {cultivar.name}
                          </h3>
                          <p className="text-[11px] text-stone-500">
                            From {formatInr(cultivar.basePriceInr)} /{" "}
                            {UNIT_PLAIN_LABELS[cultivar.unitLabel]}
                          </p>
                        </div>
                        {row.qty > 0 && (
                          <button
                            type="button"
                            onClick={() => removeLine(cultivar.slug)}
                            className="shrink-0 rounded-md px-2 py-1 text-[11px] font-medium text-stone-500 hover:bg-stone-200/70"
                          >
                            Remove
                          </button>
                        )}
                      </div>

                      <div className="mt-3 grid grid-cols-2 gap-2">
                        <div>
                          <label
                            htmlFor={`mob-qty-${cultivar.slug}`}
                            className="block text-[11px] font-medium text-stone-600"
                          >
                            Qty ({cultivar.unitLabel}s)
                          </label>
                          <input
                            id={`mob-qty-${cultivar.slug}`}
                            type="number"
                            min={0}
                            step={cultivar.category === "graft" ? 100 : 5}
                            value={row.qty === 0 ? "" : row.qty}
                            placeholder={`Min ${cultivar.moq}`}
                            onChange={(e) =>
                              setLineQuantity(
                                cultivar.slug,
                                Number(e.target.value || 0),
                                { selectedBatchCode: row.selectedBatchCode }
                              )
                            }
                            className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm font-semibold text-stone-900 tabular-nums focus:border-emerald-700 focus:outline-none"
                          />
                        </div>
                        <div>
                          <label
                            htmlFor={`mob-batch-${cultivar.slug}`}
                            className="block text-[11px] font-medium text-stone-600"
                          >
                            Ready Lot
                          </label>
                          <select
                            id={`mob-batch-${cultivar.slug}`}
                            value={row.selectedBatchCode}
                            onChange={(e) =>
                              setLineBatch(cultivar.slug, e.target.value)
                            }
                            disabled={row.qty === 0}
                            className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-2 py-1.5 text-xs text-stone-800 disabled:bg-stone-100 disabled:text-stone-400"
                          >
                            {cultivar.batches.map((b) => (
                              <option key={b.batchCode} value={b.batchCode}>
                                {b.batchCode} ({b.readyDate})
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="mt-2 flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setLineQuantity(cultivar.slug, cultivar.moq, {
                              selectedBatchCode: row.selectedBatchCode,
                            })
                          }
                          className="rounded-md border border-stone-300 bg-white px-2 py-1 text-[11px] font-semibold text-stone-700 hover:bg-stone-100"
                        >
                          MOQ ({formatNumber(cultivar.moq)})
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setLineQuantity(
                              cultivar.slug,
                              (row.qty || 0) + stepInc,
                              { selectedBatchCode: row.selectedBatchCode }
                            )
                          }
                          className="rounded-md border border-stone-300 bg-white px-2 py-1 text-[11px] font-semibold text-stone-700 hover:bg-stone-100"
                        >
                          +{formatNumber(stepInc)}
                        </button>
                      </div>

                      {row.pricing && (
                        <div className="mt-2.5 border-t border-stone-200/80 pt-2 text-xs">
                          {!row.pricing.ok ? (
                            <div className="flex items-center justify-between gap-2 text-red-700">
                              <span className="font-semibold">
                                BELOW MOQ: add {formatNumber(row.pricing.shortfall)}{" "}
                                more
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  setLineQuantity(cultivar.slug, cultivar.moq, {
                                    selectedBatchCode: row.selectedBatchCode,
                                  })
                                }
                                className="rounded bg-red-700 px-2 py-0.5 text-[11px] font-semibold text-white"
                              >
                                Snap MOQ
                              </button>
                            </div>
                          ) : (
                            <div className="space-y-1">
                              <div className="flex items-center justify-between">
                                <span className="font-medium text-emerald-800">
                                  {row.pricing.tierLabel} ·{" "}
                                  {formatInr(row.pricing.unitPriceInr)}/
                                  {cultivar.unitLabel}
                                </span>
                                <span className="font-bold text-stone-900 tabular-nums">
                                  {formatInr(row.pricing.subtotalInr)}
                                </span>
                              </div>
                              {row.pricing.nextTier && (
                                <p className="text-[11px] text-amber-800">
                                  Add {formatNumber(row.pricing.nextTier.unitsToUnlock)}{" "}
                                  more to unlock{" "}
                                  {formatInr(row.pricing.nextTier.unitPriceInr)}/
                                  {cultivar.unitLabel}
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Desktop Matrix Table (lg+) */}
              <div className="hidden overflow-hidden rounded-xl border border-stone-200 lg:block">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="bg-stone-100 text-[11px] font-semibold uppercase tracking-wide text-stone-600">
                    <tr>
                      <th className="px-3 py-2.5">Plant / Seed</th>
                      <th className="px-3 py-2.5">Ready Date</th>
                      <th className="px-3 py-2.5">Quantity</th>
                      <th className="px-3 py-2.5">Your Rate &amp; Savings</th>
                      <th className="px-3 py-2.5 text-right">Subtotal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-200">
                    {visibleCultivars.map((cultivar) => {
                      const row = rowMap.get(cultivar.slug);
                      if (!row) return null;
                      const stepInc =
                        cultivar.category === "graft"
                          ? 1000
                          : cultivar.category === "plug-tray"
                            ? 50
                            : 25;

                      return (
                        <tr
                          key={cultivar.slug}
                          className={
                            row.qty > 0
                              ? row.pricing?.ok
                                ? "bg-emerald-50/30"
                                : "bg-red-50/40"
                              : "hover:bg-stone-50"
                          }
                        >
                          <td className="px-3 py-3 align-top">
                            <p className="font-semibold text-stone-900">
                              {cultivar.name}
                            </p>
                            <p className="mt-0.5 text-[11px] text-stone-500">
                              {CATEGORY_SHORT_LABELS[cultivar.category]} · Min.{" "}
                              <strong className="text-stone-700 tabular-nums">
                                {formatNumber(cultivar.moq)}
                              </strong>{" "}
                              {UNIT_PLAIN_LABELS[cultivar.unitLabel]}s
                            </p>
                            {row.draft?.acresNote && (
                              <span className="mt-1 inline-block rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-medium text-emerald-900">
                                {row.draft.acresNote}
                              </span>
                            )}
                          </td>

                          <td className="px-3 py-3 align-top">
                            <select
                              aria-label={`Batch for ${cultivar.name}`}
                              value={row.selectedBatchCode}
                              onChange={(e) =>
                                setLineBatch(cultivar.slug, e.target.value)
                              }
                              disabled={row.qty === 0}
                              className="w-36 rounded-md border border-stone-300 bg-white px-2 py-1.5 text-[11px] text-stone-800 disabled:bg-stone-100 disabled:text-stone-400"
                            >
                              {cultivar.batches.map((b) => (
                                <option key={b.batchCode} value={b.batchCode}>
                                  {b.batchCode} · {b.readyDate}
                                </option>
                              ))}
                            </select>
                          </td>

                          <td className="px-3 py-3 align-top">
                            <div className="flex items-center gap-1.5">
                              <input
                                aria-label={`Quantity for ${cultivar.name}`}
                                type="number"
                                min={0}
                                step={cultivar.category === "graft" ? 100 : 5}
                                value={row.qty === 0 ? "" : row.qty}
                                placeholder={`≥ ${cultivar.moq}`}
                                onChange={(e) =>
                                  setLineQuantity(
                                    cultivar.slug,
                                    Number(e.target.value || 0),
                                    { selectedBatchCode: row.selectedBatchCode }
                                  )
                                }
                                className="w-24 rounded-md border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-stone-900 tabular-nums focus:border-emerald-700 focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  setLineQuantity(cultivar.slug, cultivar.moq, {
                                    selectedBatchCode: row.selectedBatchCode,
                                  })
                                }
                                className="rounded border border-stone-300 bg-white px-2 py-1 text-[11px] font-medium text-stone-700 hover:bg-stone-100"
                              >
                                MOQ
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setLineQuantity(
                                    cultivar.slug,
                                    (row.qty || 0) + stepInc,
                                    { selectedBatchCode: row.selectedBatchCode }
                                  )
                                }
                                className="rounded border border-stone-300 bg-white px-2 py-1 text-[11px] font-medium text-stone-700 hover:bg-stone-100"
                              >
                                +{formatNumber(stepInc)}
                              </button>
                            </div>
                          </td>

                          <td className="px-3 py-3 align-top">
                            {!row.pricing ? (
                              <span className="text-[11px] text-stone-400">
                                From {formatInr(cultivar.basePriceInr)}/
                                {cultivar.unitLabel}
                              </span>
                            ) : !row.pricing.ok ? (
                              <div className="space-y-1">
                                <span className="inline-block rounded bg-red-100 px-2 py-0.5 text-[11px] font-bold text-red-800">
                                  Min. {formatNumber(cultivar.moq)} required (-{formatNumber(row.pricing.shortfall)})
                                </span>
                                <p className="text-[11px] text-red-700">
                                  {row.pricing.message}
                                </p>
                              </div>
                            ) : (
                              <div className="space-y-0.5">
                                <span className="inline-block rounded bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-900">
                                  {row.pricing.tierLabel} ·{" "}
                                  {formatInr(row.pricing.unitPriceInr)}
                                </span>
                                {row.pricing.nextTier && (
                                  <p className="text-[11px] text-amber-800">
                                    +{formatNumber(row.pricing.nextTier.unitsToUnlock)}{" "}
                                    unlocks{" "}
                                    {formatInr(row.pricing.nextTier.unitPriceInr)}/
                                    {cultivar.unitLabel}
                                  </p>
                                )}
                              </div>
                            )}
                          </td>

                          <td className="px-3 py-3 text-right align-top tabular-nums">
                            {row.pricing?.ok ? (
                              <div>
                                <p className="font-bold text-stone-900">
                                  {formatInr(row.pricing.subtotalInr)}
                                </p>
                                {row.pricing.savingsVsBaseInr > 0 && (
                                  <p className="text-[11px] font-medium text-emerald-700">
                                    Save {formatInr(row.pricing.savingsVsBaseInr)}
                                  </p>
                                )}
                              </div>
                            ) : (
                              <span className="text-stone-400">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>

        {/* Sticky Truckload Meter & Instant Quote Totals */}
        <aside className="xl:col-span-4">
          <div className="sticky top-4 space-y-4 rounded-2xl border border-stone-200 bg-stone-900 p-4 text-stone-100 shadow-md sm:p-5">
            <div className="flex items-center justify-between border-b border-stone-700 pb-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
                  Nursery Delivery Estimate
                </p>
                <h3 className="text-base font-bold text-white">
                  Safe Truck Space &amp; Total
                </h3>
              </div>
              <span className="rounded-md bg-stone-800 px-2.5 py-1 text-xs font-semibold text-stone-200 tabular-nums">
                {formatNumber(summary.totalUnits)} units
              </span>
            </div>

            <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/40 p-3.5">
              <p className="text-xs font-bold text-emerald-300">
                {getPlainTruckDeliveryText(summary.truckload)}
              </p>
              <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-stone-700">
                <div
                  className="h-full rounded-full bg-emerald-400 transition-all duration-300"
                  style={{
                    width: `${Math.min(
                      100,
                      summary.truckload.recommendedTruck === "14ft-eicher"
                        ? summary.truckload.eicher14ft.utilizationPct
                        : summary.truckload.multiDeck22ft.utilizationPct
                    )}%`,
                  }}
                />
              </div>
              <p className="mt-2 text-[11px] text-stone-300">
                Plants travel on multi-shelf racks so branches and roots reach
                your farm safely.
              </p>
            </div>

            {/* Financial Totals */}
            <dl className="space-y-2 border-t border-stone-700 pt-3 text-xs">
              <div className="flex justify-between">
                <dt className="text-stone-400">Selected Plants / Seeds</dt>
                <dd className="font-semibold text-white tabular-nums">
                  {summary.validLines}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-stone-400">Plant Total (Ex-Nursery)</dt>
                <dd className="font-semibold text-white tabular-nums">
                  {formatInr(summary.subtotalInr)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-stone-400">GST (Agricultural Exempt)</dt>
                <dd className="font-semibold text-stone-200 tabular-nums">
                  {formatInr(summary.gstInr)}
                </dd>
              </div>
              {summary.totalSavingsInr > 0 && (
                <div className="flex justify-between text-emerald-300">
                  <dt>Bulk Quantity Savings</dt>
                  <dd className="font-semibold tabular-nums">
                    -{formatInr(summary.totalSavingsInr)}
                  </dd>
                </div>
              )}
              <div className="flex justify-between border-t border-stone-700 pt-2 text-sm font-bold text-white">
                <dt>Estimated Total</dt>
                <dd className="tabular-nums">{formatInr(summary.grandTotalInr)}</dd>
              </div>
            </dl>

            {summary.moqViolations > 0 && (
              <div className="rounded-lg border border-red-400/50 bg-red-950/60 px-3 py-2 text-xs text-red-200">
                {summary.moqViolations} item{summary.moqViolations > 1 ? "s are" : " is"}{" "}
                below the minimum lot size. Tap MOQ to adjust.
              </div>
            )}

            {canProceedToProforma ? (
              <Link
                href="/proforma"
                className="block w-full rounded-xl bg-emerald-500 px-4 py-3 text-center text-sm font-bold text-stone-950 transition hover:bg-emerald-400"
              >
                Get Instant Price Quote →
              </Link>
            ) : (
              <button
                type="button"
                disabled
                title="Add minimum lot quantities to continue"
                className="w-full cursor-not-allowed rounded-xl bg-stone-700 px-4 py-3 text-sm font-bold text-stone-400"
              >
                Select Plants to Get Price Quote
              </button>
            )}
          </div>
        </aside>
      </div>
    </section>
  );
}
