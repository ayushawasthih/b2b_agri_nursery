"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AcreageCalculatorWidget } from "@/components/boq/AcreageCalculatorWidget";
import { QuickBoqMatrix } from "@/components/boq/QuickBoqMatrix";
import { useBoqDraft } from "@/components/boq/useBoqDraft";
import { SiteFooter, SiteHeader } from "@/components/layout/SiteShell";
import { calculateSlabPricing, calculateTruckload } from "@/lib/calc";
import type { CultivarCategory, TruckLoadItem } from "@/lib/calc/types";
import type { CatalogCultivar } from "@/lib/catalog-types";
import {
  CATEGORY_LABELS,
  formatInr,
  formatNumber,
  getPlainTruckDeliveryText,
  getWhatsAppVideoTourUrl,
} from "@/lib/format";
import { CultivarCard } from "./CultivarCard";

interface CatalogWorkspaceProps {
  cultivars: readonly CatalogCultivar[];
}

type CategoryFilter = "all" | CultivarCategory;
type CatalogViewMode = "cards" | "table";

const FILTER_TABS: ReadonlyArray<{ id: CategoryFilter; label: string }> = [
  { id: "all", label: "All Plants & Seeds" },
  { id: "graft", label: CATEGORY_LABELS.graft },
  { id: "plug-tray", label: CATEGORY_LABELS["plug-tray"] },
  { id: "bulk-seed", label: CATEGORY_LABELS["bulk-seed"] },
];

const NURSERY_PROOF_CARDS = [
  {
    title: "Mother Orchard Blocks",
    caption: "True-to-type mother trees for healthy, sweet fruit harvests",
    image: "/images/nursery/mother-orchard-blocks.webp",
  },
  {
    title: "Hardened Grafted Saplings",
    caption: "Sun-hardened 30–45 days so plants survive strongly in your field",
    image: "/images/nursery/hardened-grafted-saplings.webp",
  },
  {
    title: "Disease-Free Polyhouse Trays",
    caption: "Insect-net protected trays with clean, strong white roots",
    image: "/images/nursery/disease-free-polyhouse-trays.webp",
  },
  {
    title: "Safe Farm-Gate Truck Delivery",
    caption: "Multi-shelf nursery trucks so plants reach safely without damage",
    image: "/images/nursery/safe-farm-gate-truck.webp",
  },
] as const;

export function CatalogWorkspace({ cultivars }: CatalogWorkspaceProps) {
  const { linesBySlug, activeLines, hydrated, setLineQuantity } = useBoqDraft();
  const [activeCategory, setActiveCategory] = useState<CategoryFilter>("all");
  const [viewMode, setViewMode] = useState<CatalogViewMode>("cards");
  const [searchQuery, setSearchQuery] = useState("");
  const [calcSlug, setCalcSlug] = useState<string>(cultivars[0]?.slug ?? "");

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (
      window.location.hash === "#quick-boq-matrix" ||
      window.location.search.includes("view=table")
    ) {
      setViewMode("table");
    }
  }, []);

  const cultivarBySlug = useMemo(
    () => new Map(cultivars.map((c) => [c.slug, c])),
    [cultivars]
  );

  const filteredCultivars = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return cultivars.filter((c) => {
      if (activeCategory !== "all" && c.category !== activeCategory) {
        return false;
      }
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.varietyTag.toLowerCase().includes(q) ||
        CATEGORY_LABELS[c.category].toLowerCase().includes(q)
      );
    });
  }, [cultivars, activeCategory, searchQuery]);

  const draftSummary = useMemo(() => {
    let totalUnits = 0;
    let totalInr = 0;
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
      if (pricing.ok) {
        totalInr += pricing.totalInr;
      }
    }

    const truckload = calculateTruckload(truckItems);
    return {
      totalUnits,
      totalInr,
      truckSummary: getPlainTruckDeliveryText(truckload),
    };
  }, [activeLines, cultivarBySlug]);

  const handleSetPresetQuantity = (
    cultivar: CatalogCultivar,
    quantity: number
  ) => {
    const defaultBatch =
      cultivar.batches.find((b) => b.status === "ready")?.batchCode ??
      cultivar.batches[0]?.batchCode;
    setLineQuantity(cultivar.slug, quantity, {
      selectedBatchCode:
        linesBySlug[cultivar.slug]?.selectedBatchCode ?? defaultBatch,
    });
  };

  const handleSizeByAcreage = (slug: string) => {
    setCalcSlug(slug);
    const el = document.getElementById("acreage-calculator");
    el?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handlePushedToBoq = () => {
    setViewMode("table");
    const el = document.getElementById("catalog-grid");
    el?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const videoTourUrl = getWhatsAppVideoTourUrl();

  return (
    <div className="flex min-h-screen flex-col bg-stone-50 text-stone-900">
      <SiteHeader
        activeRoute="catalog"
        rightSlot={
          <button
            type="button"
            onClick={() => {
              setViewMode("table");
              document
                .getElementById("catalog-grid")
                ?.scrollIntoView({ behavior: "smooth", block: "start" });
            }}
            className="rounded-lg border border-emerald-700 bg-emerald-50 px-3.5 py-2 text-emerald-900 hover:bg-emerald-100 tabular-nums"
          >
            Fast Price List ({hydrated ? activeLines.length : 0} selected)
          </button>
        }
      />

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-10 px-4 py-6 pb-32 sm:px-6 sm:py-8">
        {/* Visual Hero + 4-Card "Inside Our Nursery" Proof Strip */}
        <section
          aria-labelledby="hero-heading"
          className="overflow-hidden rounded-3xl border border-emerald-900/15 bg-gradient-to-br from-emerald-950 via-emerald-900 to-stone-900 p-5 text-white shadow-md sm:p-8"
        >
          <div className="max-w-3xl">
            <span className="inline-flex items-center rounded-full bg-emerald-800/80 px-3 py-1 text-xs font-semibold text-emerald-100 ring-1 ring-emerald-400/30">
              Direct From Our Nursery Farm • No Middlemen
            </span>
            <h2
              id="hero-heading"
              className="mt-3 text-2xl font-extrabold leading-tight tracking-tight text-white sm:text-4xl"
            >
              Healthy Grafted Fruit Plants, Vegetable Seedlings &amp; Crop Seeds
              — Direct From Our Farm
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-emerald-100/90 sm:text-base">
              True-to-type mango, guava, pomegranate, banana plants, and
              disease-free vegetable trays grown in our own mother blocks —
              packed safely in multi-shelf nursery trucks for your farm gate.
            </p>
            <p className="mt-1 text-xs text-emerald-200/85">
              Seedhe hamari nursery se swasth aur pakke paudhe — check plants
              live on video call before booking.
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <a
                href={videoTourUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-3 text-sm font-extrabold text-stone-950 shadow-sm transition hover:bg-amber-300"
              >
                Request Live WhatsApp Video Tour →
              </a>
              <a
                href="#catalog-grid"
                className="rounded-xl border border-emerald-400/40 bg-emerald-900/60 px-4 py-3 text-sm font-bold text-white transition hover:bg-emerald-800"
              >
                Browse All Plants &amp; Seeds
              </a>
              <a
                href="#acreage-calculator"
                className="rounded-xl border border-white/25 bg-white/10 px-4 py-3 text-sm font-semibold text-emerald-50 transition hover:bg-white/20"
              >
                Calculate by Acres
              </a>
            </div>
          </div>

          {/* 4-Card Inside Our Nursery Visual Proof Strip */}
          <div className="mt-7 border-t border-white/15 pt-6">
            <p className="mb-3 text-xs font-bold uppercase tracking-wider text-emerald-200">
              Inside Our Nursery — See Where Your Plants Grow
            </p>
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
              {NURSERY_PROOF_CARDS.map((card) => (
                <div
                  key={card.title}
                  className="overflow-hidden rounded-2xl border border-white/15 bg-white/10 backdrop-blur-sm"
                >
                  <img
                    src={card.image}
                    alt={card.title}
                    width={720}
                    height={450}
                    className="h-36 w-full object-cover"
                  />
                  <div className="p-3">
                    <h3 className="text-sm font-bold text-white">
                      {card.title}
                    </h3>
                    <p className="mt-0.5 text-xs leading-snug text-emerald-100/85">
                      {card.caption}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Category Filters & View Switcher */}
        <section id="catalog-grid" aria-labelledby="catalog-heading">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <h2
                id="catalog-heading"
                className="text-xl font-extrabold text-stone-900 sm:text-2xl"
              >
                All Plants &amp; Seeds
              </h2>
              <p className="mt-0.5 text-xs text-stone-600 sm:text-sm">
                Pick a plant to tap a quick quantity, or switch to Fast
                Price-List Table to order multiple varieties at once.
              </p>
            </div>

            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
              {/* View Switcher */}
              <div
                role="group"
                aria-label="Catalog view mode"
                className="inline-flex rounded-xl border border-stone-300 bg-white p-1 shadow-sm"
              >
                <button
                  type="button"
                  onClick={() => setViewMode("cards")}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                    viewMode === "cards"
                      ? "bg-emerald-800 text-white shadow-sm"
                      : "text-stone-700 hover:bg-stone-100"
                  }`}
                >
                  Photo Cards
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("table")}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition ${
                    viewMode === "table"
                      ? "bg-emerald-800 text-white shadow-sm"
                      : "text-stone-700 hover:bg-stone-100"
                  }`}
                >
                  Fast Price-List Table
                </button>
              </div>

              {viewMode === "cards" && (
                <div className="w-full sm:w-72">
                  <label htmlFor="catalog-search" className="sr-only">
                    Search plants and seeds
                  </label>
                  <input
                    id="catalog-search"
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search Mango, Guava, Tomato, Onion..."
                    className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                  />
                </div>
              )}
            </div>
          </div>

          {viewMode === "cards" ? (
            <>
              {/* Filter Tabs */}
              <div
                role="tablist"
                aria-label="Plant and seed category filter"
                className="mt-4 flex flex-wrap gap-2"
              >
                {FILTER_TABS.map((tab) => {
                  const isSelected = activeCategory === tab.id;
                  const count =
                    tab.id === "all"
                      ? cultivars.length
                      : cultivars.filter((c) => c.category === tab.id).length;

                  return (
                    <button
                      key={tab.id}
                      role="tab"
                      aria-selected={isSelected}
                      type="button"
                      onClick={() => setActiveCategory(tab.id)}
                      className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                        isSelected
                          ? "border-emerald-800 bg-emerald-800 text-white shadow-sm"
                          : "border-stone-300 bg-white text-stone-700 hover:bg-stone-100"
                      }`}
                    >
                      {tab.label} ({count})
                    </button>
                  );
                })}
              </div>

              {/* Photo Cards Grid */}
              {filteredCultivars.length === 0 ? (
                <div className="mt-6 rounded-2xl border border-dashed border-stone-300 bg-white p-10 text-center text-sm text-stone-600">
                  No plants or seeds match &ldquo;{searchQuery}&rdquo;.
                </div>
              ) : (
                <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
                  {filteredCultivars.map((cultivar) => (
                    <CultivarCard
                      key={cultivar.slug}
                      cultivar={cultivar}
                      draftQuantity={linesBySlug[cultivar.slug]?.quantity ?? 0}
                      onSetQuantity={handleSetPresetQuantity}
                      onSizeByAcreage={handleSizeByAcreage}
                    />
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="mt-5">
              <QuickBoqMatrix cultivars={cultivars} />
            </div>
          )}
        </section>

        {/* Acreage-to-Sapling Client Calculator */}
        <AcreageCalculatorWidget
          cultivars={cultivars}
          selectedSlug={calcSlug}
          onSelectSlug={setCalcSlug}
          onPushedToBoq={handlePushedToBoq}
        />
      </main>

      {/* Sticky Quick Quote Bar when items are selected in Photo Cards mode */}
      {hydrated && activeLines.length > 0 && viewMode === "cards" && (
        <div className="fixed bottom-3 left-1/2 z-30 w-[calc(100%-1.5rem)] max-w-5xl -translate-x-1/2 rounded-2xl border border-emerald-500/40 bg-stone-900/95 p-3.5 text-white shadow-xl backdrop-blur">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-bold text-emerald-300 tabular-nums">
                {activeLines.length} variet
                {activeLines.length === 1 ? "y" : "ies"} selected ·{" "}
                {formatNumber(draftSummary.totalUnits)} total units · Est.{" "}
                {formatInr(draftSummary.totalInr)}
              </p>
              <p className="truncate text-[11px] text-stone-300">
                {draftSummary.truckSummary}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setViewMode("table");
                  document
                    .getElementById("catalog-grid")
                    ?.scrollIntoView({ behavior: "smooth", block: "start" });
                }}
                className="rounded-xl border border-stone-600 bg-stone-800 px-3 py-2 text-xs font-semibold text-stone-100 hover:bg-stone-700"
              >
                Open Fast Price List
              </button>
              <Link
                href="/proforma"
                className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-extrabold text-stone-950 transition hover:bg-emerald-400"
              >
                Get Instant Price Quote →
              </Link>
            </div>
          </div>
        </div>
      )}

      <SiteFooter />
    </div>
  );
}
