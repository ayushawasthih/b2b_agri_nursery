"use client";

import { useEffect, useMemo, useState } from "react";
import { QuickBoqMatrix } from "@/components/boq/QuickBoqMatrix";
import { useBoqDraft } from "@/components/boq/useBoqDraft";
import {
  KisanParchiModal,
  type ParchiDraftRow,
} from "@/components/kisan/KisanParchiModal";
import { SiteFooter, SiteHeader } from "@/components/layout/SiteShell";
import {
  calculateRequiredSaplings,
  calculateSlabPricing,
  calculateTruckload,
} from "@/lib/calc";
import type { CultivarCategory, TruckLoadItem } from "@/lib/calc/types";
import type { CatalogCultivar } from "@/lib/catalog-types";
import {
  formatInr,
  formatNumber,
  getWhatsAppVideoTourUrl,
} from "@/lib/format";
import {
  KISAN_UI,
  getPlainTruckCopy,
  useKisanI18n,
} from "@/lib/kisan-i18n";
import { CultivarCard } from "./CultivarCard";

interface CatalogWorkspaceProps {
  cultivars: readonly CatalogCultivar[];
}

type CategoryFilter = "all" | CultivarCategory;

const ACREAGE_PILLS = [0, 1, 2, 5, 10] as const;

export function CatalogWorkspace({ cultivars }: CatalogWorkspaceProps) {
  const { lang, t } = useKisanI18n();
  const {
    linesBySlug,
    activeLines,
    hydrated,
    setLineQuantity,
    removeLine,
    clearDraft,
  } = useBoqDraft();

  const [activeCategory, setActiveCategory] = useState<CategoryFilter>("all");
  const [selectedAcres, setSelectedAcres] = useState<number>(0);
  const [showTableView, setShowTableView] = useState(false);
  const [parchiOpen, setParchiOpen] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.location.search.includes("view=table")) {
      setShowTableView(true);
    }
  }, []);

  const cultivarBySlug = useMemo(
    () => new Map(cultivars.map((c) => [c.slug, c])),
    [cultivars]
  );

  const filteredCultivars = useMemo(() => {
    if (activeCategory === "all") return cultivars;
    return cultivars.filter((c) => c.category === activeCategory);
  }, [cultivars, activeCategory]);

  // Pre-compute acreage quantities & prices for Step 2 pills
  const acreageBySlug = useMemo(() => {
    if (selectedAcres <= 0) {
      return new Map<
        string,
        { recommendedQty: number; estimatedTotalInr: number }
      >();
    }

    const map = new Map<
      string,
      { recommendedQty: number; estimatedTotalInr: number }
    >();

    for (const c of cultivars) {
      const res = calculateRequiredSaplings({
        acres: selectedAcres,
        rowSpacingFt: c.defaultRowSpacingFt,
        plantSpacingFt: c.defaultPlantSpacingFt,
        cavitiesPerTray: c.category === "plug-tray" ? c.unitsPerPack : undefined,
      });

      const rawQty =
        c.category === "plug-tray" && res.recommendedTrays
          ? res.recommendedTrays
          : c.category === "bulk-seed"
            ? Math.max(c.moq, Math.ceil(selectedAcres * 4))
            : res.totalRequiredSaplings;

      const recommendedQty = Math.max(c.moq, rawQty);
      const pricing = calculateSlabPricing({
        quantity: recommendedQty,
        moq: c.moq,
        slabs: c.priceSlabs,
        basePriceInr: c.basePriceInr,
        gstRatePct: c.gstRate,
      });

      map.set(c.slug, {
        recommendedQty,
        estimatedTotalInr: pricing.ok
          ? pricing.totalInr
          : recommendedQty * c.basePriceInr,
      });
    }

    return map;
  }, [cultivars, selectedAcres]);

  // Evaluate active cart draft
  const draftEval = useMemo(() => {
    const validRows: ParchiDraftRow[] = [];
    let totalUnits = 0;
    let grandTotalInr = 0;
    let totalSavingsInr = 0;
    let moqViolations = 0;
    const truckItems: TruckLoadItem[] = [];

    for (const line of activeLines) {
      const cultivar = cultivarBySlug.get(line.slug);
      if (!cultivar || line.quantity <= 0) continue;

      totalUnits += line.quantity;
      truckItems.push({
        polybagSize: cultivar.polybagSize,
        quantity: line.quantity,
        label: cultivar.name,
      });

      const pricing = calculateSlabPricing({
        quantity: line.quantity,
        moq: cultivar.moq,
        slabs: cultivar.priceSlabs,
        basePriceInr: cultivar.basePriceInr,
        gstRatePct: cultivar.gstRate,
      });

      const batchCode =
        line.selectedBatchCode ??
        cultivar.batches.find((b) => b.status === "ready")?.batchCode ??
        cultivar.batches[0]?.batchCode;

      if (pricing.ok) {
        validRows.push({
          cultivar,
          quantity: line.quantity,
          selectedBatchCode: batchCode,
          pricing,
        });
        grandTotalInr += pricing.totalInr;
        totalSavingsInr += pricing.savingsVsBaseInr;
      } else {
        moqViolations += 1;
      }
    }

    const truckload = calculateTruckload(truckItems);
    const activeTruck =
      truckload.recommendedTruck === "14ft-eicher"
        ? truckload.eicher14ft
        : truckload.multiDeck22ft;

    return {
      validRows,
      totalUnits,
      grandTotalInr,
      totalSavingsInr,
      moqViolations,
      truckload,
      truckCopy: getPlainTruckCopy(
        activeTruck.trucksRequired,
        activeTruck.utilizationPct,
        lang
      ),
    };
  }, [activeLines, cultivarBySlug, lang]);

  const handleSetQuantity = (cultivar: CatalogCultivar, quantity: number) => {
    const defaultBatch =
      cultivar.batches.find((b) => b.status === "ready")?.batchCode ??
      cultivar.batches[0]?.batchCode;
    const acresNote =
      selectedAcres > 0 ? `${selectedAcres} acre lot` : undefined;
    setLineQuantity(cultivar.slug, quantity, {
      selectedBatchCode:
        linesBySlug[cultivar.slug]?.selectedBatchCode ?? defaultBatch,
      acresNote,
    });
  };

  const categoryTiles: ReadonlyArray<{
    id: CategoryFilter;
    title: { hi: string; en: string };
    image: string;
    count: number;
  }> = [
    {
      id: "all",
      title: { hi: "सभी पौधे व बीज", en: "All Plants & Seeds" },
      image: "/images/nursery/mother-orchard-blocks.webp",
      count: cultivars.length,
    },
    {
      id: "graft",
      title: { hi: "🥭 फल के पौधे", en: "🥭 Fruit Plants" },
      image: "/images/cultivars/kesar-mango-graft.webp",
      count: cultivars.filter((c) => c.category === "graft").length,
    },
    {
      id: "plug-tray",
      title: { hi: "🌱 सब्ज़ी की पौध", en: "🌱 Vegetable Trays" },
      image: "/images/cultivars/arka-rakshak-tomato-plug.webp",
      count: cultivars.filter((c) => c.category === "plug-tray").length,
    },
    {
      id: "bulk-seed",
      title: { hi: "🌾 खेत के बीज", en: "🌾 Crop Seeds" },
      image: "/images/cultivars/bhima-super-onion-seed.webp",
      count: cultivars.filter((c) => c.category === "bulk-seed").length,
    },
  ];

  const videoTourUrl = getWhatsAppVideoTourUrl(lang);
  const showStickyBar =
    hydrated &&
    draftEval.validRows.length > 0 &&
    draftEval.moqViolations === 0 &&
    !showTableView;

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF8F2] text-[#1C1917]">
      {/* Hide background site when printing the Kisan Parchi slip modal */}
      <div className={parchiOpen ? "print:hidden" : ""}>
        <SiteHeader activeRoute="catalog" />

        <main className="mx-auto w-full max-w-6xl flex-1 space-y-8 px-3 py-5 pb-36 sm:px-6 sm:py-8">
          {/* Clean 2-Column Hero Card */}
          <section
            aria-labelledby="kisan-hero-heading"
            className="overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-sm"
          >
            <div className="grid items-center md:grid-cols-12">
              <div className="p-5 sm:p-8 md:col-span-7">
                <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-xs font-extrabold text-emerald-900 sm:text-sm">
                  ✓ {t(KISAN_UI.heroBadge)}
                </span>

                <h1
                  id="kisan-hero-heading"
                  className="mt-3 text-2xl font-extrabold leading-tight tracking-tight text-[#1C1917] sm:text-4xl"
                >
                  {t(KISAN_UI.heroHeadline)}
                </h1>

                <p className="mt-3 text-base leading-relaxed text-stone-700 sm:text-lg">
                  {t(KISAN_UI.heroSubline)}
                </p>

                <div className="mt-5">
                  <a
                    href={videoTourUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[56px] w-full items-center justify-center rounded-2xl bg-emerald-700 px-6 py-3.5 text-center text-base font-extrabold text-white shadow-md transition hover:bg-emerald-800 sm:w-auto sm:text-lg"
                  >
                    {t(KISAN_UI.whatsappVideoBtn)}
                  </a>
                </div>
              </div>

              <div className="h-56 w-full border-t border-stone-100 bg-stone-100 sm:h-72 md:col-span-5 md:h-full md:border-l md:border-t-0">
                <img
                  src="/images/nursery/hardened-grafted-saplings.webp"
                  alt={t(KISAN_UI.heroHeadline)}
                  width={720}
                  height={540}
                  className="h-full w-full object-cover"
                />
              </div>
            </div>
          </section>

          {showTableView ? (
            <section aria-label="Fast Price-List Table" className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setShowTableView(false)}
                  className="min-h-[48px] rounded-2xl border border-stone-300 bg-white px-4 py-2 text-sm font-bold text-[#1C1917] hover:bg-stone-100"
                >
                  ← {lang === "hi" ? "फोटो कार्ड व्यू पर वापस जाएं" : "Back to Photo Cards"}
                </button>
              </div>
              <QuickBoqMatrix cultivars={cultivars} />
            </section>
          ) : (
            <>
              {/* Step 1: 4 Giant Picture Category Tiles */}
              <section aria-labelledby="step1-heading" className="space-y-3">
                <h2
                  id="step1-heading"
                  className="text-lg font-extrabold text-[#1C1917] sm:text-xl"
                >
                  {t(KISAN_UI.step1Heading)}
                </h2>

                <div
                  role="tablist"
                  aria-label={t(KISAN_UI.step1Heading)}
                  className="grid grid-cols-2 gap-3 lg:grid-cols-4"
                >
                  {categoryTiles.map((tile) => {
                    const isSelected = activeCategory === tile.id;
                    return (
                      <button
                        key={tile.id}
                        role="tab"
                        aria-selected={isSelected}
                        type="button"
                        onClick={() => setActiveCategory(tile.id)}
                        className={`flex min-h-[120px] flex-col overflow-hidden rounded-3xl border text-left transition active:scale-[0.99] ${
                          isSelected
                            ? "border-emerald-700 bg-emerald-50/70 ring-4 ring-emerald-700/25 shadow-sm"
                            : "border-stone-200 bg-white hover:border-emerald-700/40"
                        }`}
                      >
                        <img
                          src={tile.image}
                          alt={tile.title[lang]}
                          width={360}
                          height={220}
                          className="h-24 w-full object-cover sm:h-28"
                        />
                        <div className="flex flex-1 items-center justify-between gap-2 px-3.5 py-3">
                          <span className="text-sm font-extrabold text-[#1C1917] sm:text-base">
                            {tile.title[lang]}
                          </span>
                          <span
                            className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-extrabold tabular-nums ${
                              isSelected
                                ? "bg-emerald-700 text-white"
                                : "bg-stone-100 text-stone-700"
                            }`}
                          >
                            {tile.count}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Step 2: 1-Tap Farm Acreage Pill Bar */}
              <section
                aria-labelledby="step2-heading"
                className="rounded-3xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5"
              >
                <div className="flex flex-col gap-1">
                  <h2
                    id="step2-heading"
                    className="text-lg font-extrabold text-[#1C1917] sm:text-xl"
                  >
                    {t(KISAN_UI.step2Heading)}
                  </h2>
                  <p className="text-sm text-stone-600">
                    {t(KISAN_UI.step2Sub)}
                  </p>
                </div>

                <div className="mt-3.5 flex flex-wrap gap-2.5">
                  {ACREAGE_PILLS.map((acres) => {
                    const isActive = selectedAcres === acres;
                    const label =
                      acres === 0
                        ? t(KISAN_UI.customQtyPill)
                        : lang === "hi"
                          ? `${acres} एकड़ खेत`
                          : `${acres} Acre${acres > 1 ? "s" : ""}`;

                    return (
                      <button
                        key={acres}
                        type="button"
                        onClick={() => setSelectedAcres(acres)}
                        className={`min-h-[48px] rounded-2xl border px-4 py-2.5 text-sm font-extrabold transition sm:text-base ${
                          isActive
                            ? "border-amber-500 bg-amber-400 text-[#1C1917] shadow-sm ring-2 ring-amber-400/40"
                            : "border-stone-300 bg-[#FAF8F2] text-stone-800 hover:bg-stone-100"
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Step 3: 3-Fact Plant Cards */}
              <section aria-labelledby="step3-heading" className="space-y-4">
                <h2
                  id="step3-heading"
                  className="text-lg font-extrabold text-[#1C1917] sm:text-xl"
                >
                  {t(KISAN_UI.step3Heading)}
                </h2>

                <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                  {filteredCultivars.map((cultivar) => (
                    <CultivarCard
                      key={cultivar.slug}
                      cultivar={cultivar}
                      draftQuantity={linesBySlug[cultivar.slug]?.quantity ?? 0}
                      selectedAcres={selectedAcres}
                      acreageInfo={acreageBySlug.get(cultivar.slug)}
                      onSetQuantity={handleSetQuantity}
                      onRemove={removeLine}
                    />
                  ))}
                </div>
              </section>
            </>
          )}
        </main>

        <SiteFooter />
      </div>

      {/* Sticky Dark-Emerald Bottom Bar */}
      {showStickyBar && (
        <div className="print:hidden fixed bottom-3 left-1/2 z-30 w-[calc(100%-1.25rem)] max-w-5xl -translate-x-1/2 rounded-3xl border border-emerald-500/40 bg-emerald-950 p-3.5 text-white shadow-2xl sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline gap-2 tabular-nums">
                <span className="text-base font-extrabold text-white sm:text-lg">
                  {formatInr(draftEval.grandTotalInr)}
                </span>
                <span className="text-xs font-bold text-emerald-200 sm:text-sm">
                  •{" "}
                  {lang === "hi"
                    ? `${draftEval.validRows.length} किस्में (${formatNumber(draftEval.totalUnits)} कुल)`
                    : `${draftEval.validRows.length} items (${formatNumber(draftEval.totalUnits)} units)`}
                </span>
                {draftEval.totalSavingsInr > 0 && (
                  <span className="rounded-full bg-amber-400 px-2.5 py-0.5 text-xs font-extrabold text-[#1C1917]">
                    {lang === "hi"
                      ? `बचत ${formatInr(draftEval.totalSavingsInr)}`
                      : `Save ${formatInr(draftEval.totalSavingsInr)}`}
                  </span>
                )}
              </div>
              <p className="mt-0.5 truncate text-xs font-semibold text-emerald-100/90">
                {draftEval.truckCopy}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setParchiOpen(true)}
              className="min-h-[50px] w-full rounded-2xl bg-amber-400 px-5 py-2.5 text-base font-extrabold text-[#1C1917] shadow-sm transition hover:bg-amber-300 sm:w-auto"
            >
              {t(KISAN_UI.getFirmQuoteBtn)}
            </button>
          </div>
        </div>
      )}

      {/* Inline 3-Box Kisan Parchi Modal & Printable Slip */}
      <KisanParchiModal
        open={parchiOpen}
        onClose={() => setParchiOpen(false)}
        rows={draftEval.validRows}
        totalUnits={draftEval.totalUnits}
        grandTotalInr={draftEval.grandTotalInr}
        totalSavingsInr={draftEval.totalSavingsInr}
        truckload={draftEval.truckload}
        onClearDraft={clearDraft}
      />
    </div>
  );
}
