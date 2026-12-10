"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ORCHARD_SPACING_PRESETS,
  calculateRequiredSaplings,
  calculateSlabPricing,
} from "@/lib/calc";
import type { CatalogCultivar } from "@/lib/catalog-types";
import {
  UNIT_PLAIN_LABELS,
  formatInr,
  formatNumber,
} from "@/lib/format";
import { useBoqDraft } from "./useBoqDraft";

interface AcreageCalculatorWidgetProps {
  cultivars: readonly CatalogCultivar[];
  selectedSlug?: string;
  onSelectSlug?: (slug: string) => void;
  onPushedToBoq?: (slug: string, pushedQty: number) => void;
  lockCultivar?: boolean;
}

export function AcreageCalculatorWidget({
  cultivars,
  selectedSlug,
  onSelectSlug,
  onPushedToBoq,
  lockCultivar = false,
}: AcreageCalculatorWidgetProps) {
  const { pushCalculatedQuantity } = useBoqDraft();

  const [internalSlug, setInternalSlug] = useState<string>(
    selectedSlug ?? cultivars[0]?.slug ?? ""
  );
  const activeSlug = selectedSlug ?? internalSlug;

  const selectedCultivar = useMemo(
    () => cultivars.find((c) => c.slug === activeSlug) ?? cultivars[0],
    [cultivars, activeSlug]
  );

  const [acresText, setAcresText] = useState("5");
  const [rowSpacingText, setRowSpacingText] = useState(
    String(selectedCultivar?.defaultRowSpacingFt ?? 10)
  );
  const [plantSpacingText, setPlantSpacingText] = useState(
    String(selectedCultivar?.defaultPlantSpacingFt ?? 5)
  );
  const [selectedPresetId, setSelectedPresetId] = useState<string>("custom");
  const [pushedFeedback, setPushedFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedCultivar) return;
    setRowSpacingText(String(selectedCultivar.defaultRowSpacingFt));
    setPlantSpacingText(String(selectedCultivar.defaultPlantSpacingFt));
    setSelectedPresetId("custom");
    setPushedFeedback(null);
  }, [selectedCultivar?.slug]);

  const handleCultivarChange = (slug: string) => {
    setInternalSlug(slug);
    onSelectSlug?.(slug);
  };

  const handlePresetChange = (presetId: string) => {
    setSelectedPresetId(presetId);
    const preset = ORCHARD_SPACING_PRESETS.find((p) => p.id === presetId);
    if (preset) {
      setRowSpacingText(String(preset.rowSpacingFt));
      setPlantSpacingText(String(preset.plantSpacingFt));
    }
  };

  const calculation = useMemo(() => {
    if (!selectedCultivar) return null;
    const acres = Number(acresText);
    const rowFt = Number(rowSpacingText);
    const plantFt = Number(plantSpacingText);

    if (
      !Number.isFinite(acres) ||
      acres <= 0 ||
      !Number.isFinite(rowFt) ||
      rowFt <= 0 ||
      !Number.isFinite(plantFt) ||
      plantFt <= 0
    ) {
      return { error: "Enter positive numbers for acreage and spacing (ft)." } as const;
    }

    const result = calculateRequiredSaplings({
      acres,
      rowSpacingFt: rowFt,
      plantSpacingFt: plantFt,
      cavitiesPerTray:
        selectedCultivar.category === "plug-tray"
          ? selectedCultivar.unitsPerPack
          : undefined,
    });

    const rawOrderUnits =
      selectedCultivar.category === "plug-tray" && result.recommendedTrays
        ? result.recommendedTrays
        : selectedCultivar.category === "bulk-seed"
          ? Math.max(selectedCultivar.moq, Math.ceil(acres * 4))
          : result.totalRequiredSaplings;

    const snappedOrderUnits = Math.max(rawOrderUnits, selectedCultivar.moq);
    const wasSnappedToMoq = rawOrderUnits < selectedCultivar.moq;

    const pricing = calculateSlabPricing({
      quantity: snappedOrderUnits,
      moq: selectedCultivar.moq,
      slabs: selectedCultivar.priceSlabs,
      basePriceInr: selectedCultivar.basePriceInr,
      gstRatePct: selectedCultivar.gstRate,
    });

    return {
      result,
      rawOrderUnits,
      snappedOrderUnits,
      wasSnappedToMoq,
      pricing,
    } as const;
  }, [acresText, rowSpacingText, plantSpacingText, selectedCultivar]);

  if (!selectedCultivar) return null;

  const handlePush = () => {
    if (!calculation || "error" in calculation) return;
    const note = `${acresText} ac @ ${rowSpacingText}×${plantSpacingText} ft (+5% buffer)`;
    const pushed = pushCalculatedQuantity(
      selectedCultivar,
      calculation.snappedOrderUnits,
      note
    );
    setPushedFeedback(
      `Added ${formatNumber(pushed)} ${UNIT_PLAIN_LABELS[selectedCultivar.unitLabel]}s to your Fast Price List.`
    );
    onPushedToBoq?.(selectedCultivar.slug, pushed);
  };

  return (
    <section
      id="acreage-calculator"
      aria-labelledby="acreage-calc-heading"
      className="rounded-2xl border border-emerald-900/15 bg-white p-4 shadow-sm sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-stone-200 pb-4">
        <div>
          <span className="inline-flex items-center rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-800">
            Free Orchard Planner · Includes +5% Extra Gap-Fill Plants
          </span>
          <h2
            id="acreage-calc-heading"
            className="mt-1.5 text-lg font-bold text-stone-900 sm:text-xl"
          >
            Calculate Plants by Acres
          </h2>
          <p className="mt-0.5 text-xs text-stone-600">
            Apne khet ke acre aur paudhe ki doori daalein — turant jaanein kitne
            paudhe lagenge.
          </p>
        </div>
        <span className="rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1 text-xs font-medium text-stone-700">
          1 Acre = 43,560 sq ft
        </span>
      </div>

      <div className="mt-4 grid gap-5 lg:grid-cols-12">
        {/* Inputs */}
        <div className="space-y-3.5 lg:col-span-6">
          {!lockCultivar && (
            <div>
              <label
                htmlFor="calc-cultivar"
                className="block text-xs font-semibold text-stone-700"
              >
                Choose Plant or Seed
              </label>
              <select
                id="calc-cultivar"
                value={selectedCultivar.slug}
                onChange={(e) => handleCultivarChange(e.target.value)}
                className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm font-medium text-stone-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
              >
                {cultivars.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.name} (Min. {formatNumber(c.moq)}{" "}
                    {UNIT_PLAIN_LABELS[c.unitLabel]}s)
                  </option>
                ))}
              </select>
              <p className="mt-1 text-[11px] text-stone-500">
                Kaun sa paudha ya beej lagana hai chunein · Min. lot{" "}
                {formatNumber(selectedCultivar.moq)}{" "}
                {UNIT_PLAIN_LABELS[selectedCultivar.unitLabel]}s
              </p>
            </div>
          )}

          <div>
            <label
              htmlFor="calc-preset"
              className="block text-xs font-semibold text-stone-700"
            >
              Planting Spacing Preset
            </label>
            <select
              id="calc-preset"
              value={selectedPresetId}
              onChange={(e) => handlePresetChange(e.target.value)}
              className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-800 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
            >
              <option value="custom">
                Recommended ({selectedCultivar.defaultRowSpacingFt} ×{" "}
                {selectedCultivar.defaultPlantSpacingFt} ft) / Custom
              </option>
              {ORCHARD_SPACING_PRESETS.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.label}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label
                htmlFor="calc-acres"
                className="block text-xs font-semibold text-stone-700"
              >
                Acres
              </label>
              <span className="block text-[10px] text-stone-500">
                Kitne acre?
              </span>
              <input
                id="calc-acres"
                type="number"
                min="0.25"
                step="0.25"
                value={acresText}
                onChange={(e) => {
                  setAcresText(e.target.value);
                  setPushedFeedback(null);
                }}
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm font-semibold text-stone-900 tabular-nums focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
              />
            </div>
            <div>
              <label
                htmlFor="calc-row-ft"
                className="block text-xs font-semibold text-stone-700"
              >
                Row (ft)
              </label>
              <span className="block text-[10px] text-stone-500">
                Line doori
              </span>
              <input
                id="calc-row-ft"
                type="number"
                min="0.25"
                step="0.5"
                value={rowSpacingText}
                onChange={(e) => {
                  setRowSpacingText(e.target.value);
                  setSelectedPresetId("custom");
                  setPushedFeedback(null);
                }}
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm font-semibold text-stone-900 tabular-nums focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
              />
            </div>
            <div>
              <label
                htmlFor="calc-plant-ft"
                className="block text-xs font-semibold text-stone-700"
              >
                Plant (ft)
              </label>
              <span className="block text-[10px] text-stone-500">
                Paudhe doori
              </span>
              <input
                id="calc-plant-ft"
                type="number"
                min="0.25"
                step="0.25"
                value={plantSpacingText}
                onChange={(e) => {
                  setPlantSpacingText(e.target.value);
                  setSelectedPresetId("custom");
                  setPushedFeedback(null);
                }}
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm font-semibold text-stone-900 tabular-nums focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {[1, 2.5, 5, 10, 25, 50].map((acrePreset) => (
              <button
                key={acrePreset}
                type="button"
                onClick={() => {
                  setAcresText(String(acrePreset));
                  setPushedFeedback(null);
                }}
                className={`rounded-md border px-2.5 py-1 text-xs font-medium transition ${
                  Number(acresText) === acrePreset
                    ? "border-emerald-700 bg-emerald-50 text-emerald-900"
                    : "border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100"
                }`}
              >
                {acrePreset} ac
              </button>
            ))}
          </div>
        </div>

        {/* Live Output */}
        <div className="flex flex-col justify-between rounded-xl border border-stone-200 bg-stone-50 p-4 lg:col-span-6">
          {!calculation || "error" in calculation ? (
            <p className="text-sm font-medium text-amber-800">
              {calculation?.error ?? "Select a cultivar to calculate."}
            </p>
          ) : (
            <>
              <div>
                <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-3">
                  <div className="rounded-lg bg-white p-2.5 shadow-sm ring-1 ring-stone-200/80">
                    <p className="text-stone-500">Plants / Acre</p>
                    <p className="mt-0.5 text-base font-bold text-stone-900 tabular-nums">
                      {formatNumber(calculation.result.plantsPerAcre)}
                    </p>
                  </div>
                  <div className="rounded-lg bg-white p-2.5 shadow-sm ring-1 ring-stone-200/80">
                    <p className="text-stone-500">Base Stand</p>
                    <p className="mt-0.5 text-base font-bold text-stone-900 tabular-nums">
                      {formatNumber(calculation.result.baseSaplings)}
                    </p>
                  </div>
                  <div className="col-span-2 rounded-lg bg-emerald-900 p-2.5 text-white shadow-sm sm:col-span-1">
                    <p className="text-emerald-200">+5% Buffer Total</p>
                    <p className="mt-0.5 text-base font-bold tabular-nums">
                      {formatNumber(calculation.result.totalRequiredSaplings)}
                    </p>
                  </div>
                </div>

                {selectedCultivar.category === "plug-tray" &&
                  calculation.result.recommendedTrays !== undefined && (
                    <div className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
                      Requires{" "}
                      <strong className="tabular-nums">
                        {formatNumber(calculation.result.recommendedTrays)}
                      </strong>{" "}
                      pro-trays ({selectedCultivar.unitsPerPack} cavities/tray)
                      to cover{" "}
                      {formatNumber(calculation.result.totalRequiredSaplings)}{" "}
                      seedlings.
                    </div>
                  )}

                {selectedCultivar.category === "bulk-seed" && (
                  <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                    Bulk seed SKU is billed per kg (MOQ{" "}
                    {formatNumber(selectedCultivar.moq)} kg). Estimated stand
                    requires ~{formatNumber(calculation.snappedOrderUnits)} kg
                    seed lot.
                  </div>
                )}

                {calculation.wasSnappedToMoq && (
                  <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                    Field calculation is{" "}
                    <strong className="tabular-nums">
                      {formatNumber(calculation.rawOrderUnits)}
                    </strong>{" "}
                    {selectedCultivar.unitLabel}s — pushing to BOQ snaps up to
                    the wholesale MOQ of{" "}
                    <strong className="tabular-nums">
                      {formatNumber(selectedCultivar.moq)}
                    </strong>{" "}
                    {selectedCultivar.unitLabel}s.
                  </div>
                )}

                {calculation.pricing.ok && (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-stone-200 bg-white px-3 py-2.5 text-xs">
                    <div>
                      <span className="font-semibold text-stone-900">
                        {calculation.pricing.tierLabel}
                      </span>
                      <p className="text-stone-500 tabular-nums">
                        {formatInr(calculation.pricing.unitPriceInr)} /{" "}
                        {selectedCultivar.unitLabel}
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="text-[11px] text-stone-500">
                        Estimated Total
                      </span>
                      <p className="text-sm font-bold text-emerald-800 tabular-nums">
                        {formatInr(calculation.pricing.subtotalInr)}
                      </p>
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-4">
                <button
                  type="button"
                  onClick={handlePush}
                  className="w-full rounded-xl bg-emerald-800 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-900 focus:outline-none focus:ring-2 focus:ring-emerald-700 focus:ring-offset-2"
                >
                  Add {formatNumber(calculation.snappedOrderUnits)}{" "}
                  {UNIT_PLAIN_LABELS[selectedCultivar.unitLabel]}s to Fast Price
                  List
                </button>
                {pushedFeedback && (
                  <p className="mt-2 text-center text-xs font-semibold text-emerald-800">
                    {pushedFeedback}
                  </p>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
