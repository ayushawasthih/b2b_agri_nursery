"use client";

import { useMemo, useState } from "react";
import { AcreageCalculatorWidget } from "@/components/boq/AcreageCalculatorWidget";
import { QuickBoqMatrix } from "@/components/boq/QuickBoqMatrix";
import { useBoqDraft } from "@/components/boq/useBoqDraft";
import { SiteFooter, SiteHeader } from "@/components/layout/SiteShell";
import type { CultivarCategory } from "@/lib/calc/types";
import type { CatalogCultivar } from "@/lib/catalog-types";
import { CATEGORY_LABELS, formatNumber } from "@/lib/format";
import { CultivarCard } from "./CultivarCard";

interface CatalogWorkspaceProps {
  cultivars: readonly CatalogCultivar[];
}

type CategoryFilter = "all" | CultivarCategory;

const FILTER_TABS: ReadonlyArray<{ id: CategoryFilter; label: string }> = [
  { id: "all", label: "All Wholesale Lots" },
  { id: "graft", label: CATEGORY_LABELS.graft },
  { id: "plug-tray", label: CATEGORY_LABELS["plug-tray"] },
  { id: "bulk-seed", label: CATEGORY_LABELS["bulk-seed"] },
];

export function CatalogWorkspace({ cultivars }: CatalogWorkspaceProps) {
  const { linesBySlug, activeLines, hydrated, addMoqLot } = useBoqDraft();
  const [activeCategory, setActiveCategory] = useState<CategoryFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [calcSlug, setCalcSlug] = useState<string>(cultivars[0]?.slug ?? "");

  const filteredCultivars = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return cultivars.filter((c) => {
      if (activeCategory !== "all" && c.category !== activeCategory) {
        return false;
      }
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.botanicalName.toLowerCase().includes(q) ||
        c.varietyTag.toLowerCase().includes(q)
      );
    });
  }, [cultivars, activeCategory, searchQuery]);

  const totalDraftUnits = useMemo(
    () => activeLines.reduce((sum, line) => sum + line.quantity, 0),
    [activeLines]
  );

  const handleSizeByAcreage = (slug: string) => {
    setCalcSlug(slug);
    const el = document.getElementById("acreage-calculator");
    el?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handlePushedToBoq = () => {
    const el = document.getElementById("quick-boq-matrix");
    el?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="flex min-h-screen flex-col bg-stone-50 text-stone-900">
      <SiteHeader
        activeRoute="catalog"
        rightSlot={
          <a
            href="#quick-boq-matrix"
            className="rounded-lg border border-emerald-700 bg-emerald-50 px-3.5 py-2 text-emerald-900 hover:bg-emerald-100 tabular-nums"
          >
            Quick-BOQ ({hydrated ? activeLines.length : 0} lines ·{" "}
            {hydrated ? formatNumber(totalDraftUnits) : 0} units)
          </a>
        }
      />

      <main className="mx-auto w-full max-w-7xl flex-1 space-y-10 px-4 py-6 pb-28 sm:px-6 sm:py-8">
        {/* Category Filters & Catalog Grid */}
        <section id="catalog-grid" aria-labelledby="catalog-heading">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2
                id="catalog-heading"
                className="text-lg font-bold text-stone-900 sm:text-xl"
              >
                Certified Wholesale Cultivars &amp; Batch Readiness
              </h2>
              <p className="text-xs text-stone-600">
                All SKUs enforce commercial MOQs. Click any cultivar for full
                hardening ledger and rootstock specifications.
              </p>
            </div>

            <div className="w-full sm:w-72">
              <label htmlFor="catalog-search" className="sr-only">
                Search cultivars
              </label>
              <input
                id="catalog-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search Kesar, Guava, Tomato, Onion..."
                className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
              />
            </div>
          </div>

          {/* Filter Tabs */}
          <div
            role="tablist"
            aria-label="Cultivar category filter"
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

          {/* SKU Grid */}
          {filteredCultivars.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-dashed border-stone-300 bg-white p-10 text-center text-sm text-stone-600">
              No wholesale cultivars match &ldquo;{searchQuery}&rdquo;.
            </div>
          ) : (
            <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
              {filteredCultivars.map((cultivar) => (
                <CultivarCard
                  key={cultivar.slug}
                  cultivar={cultivar}
                  draftQuantity={linesBySlug[cultivar.slug]?.quantity ?? 0}
                  onAddMoqLot={addMoqLot}
                  onSizeByAcreage={handleSizeByAcreage}
                />
              ))}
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

        {/* Quick-BOQ Bulk Order Matrix + Sticky Truckload Meter */}
        <QuickBoqMatrix cultivars={cultivars} />
      </main>

      <SiteFooter />
    </div>
  );
}
