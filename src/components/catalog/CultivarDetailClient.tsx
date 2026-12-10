"use client";

import Link from "next/link";
import { AcreageCalculatorWidget } from "@/components/boq/AcreageCalculatorWidget";
import { useBoqDraft } from "@/components/boq/useBoqDraft";
import type { CatalogCultivar } from "@/lib/catalog-types";
import { formatNumber } from "@/lib/format";

interface CultivarDetailClientProps {
  cultivar: CatalogCultivar;
}

export function CultivarDetailClient({ cultivar }: CultivarDetailClientProps) {
  const { linesBySlug, hydrated, addMoqLot, activeLines } = useBoqDraft();
  const currentQty = linesBySlug[cultivar.slug]?.quantity ?? 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-900/15 bg-white p-4 shadow-sm sm:p-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-800">
            Wholesale BOQ Allocation
          </p>
          <p className="mt-0.5 text-sm text-stone-700">
            {hydrated && currentQty > 0 ? (
              <>
                Currently{" "}
                <strong className="text-emerald-900 tabular-nums">
                  {formatNumber(currentQty)} {cultivar.unitLabel}s
                </strong>{" "}
                allocated in your local BOQ draft.
              </>
            ) : (
              <>
                Minimum wholesale lot is{" "}
                <strong className="tabular-nums">
                  {formatNumber(cultivar.moq)} {cultivar.unitLabel}s
                </strong>
                .
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => addMoqLot(cultivar)}
            className="rounded-xl bg-emerald-800 px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-emerald-900"
          >
            Add +{formatNumber(cultivar.moq)} {cultivar.unitLabel}s to BOQ
          </button>
          <Link
            href="/#quick-boq-matrix"
            className="rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-xs font-semibold text-stone-800 hover:bg-stone-100"
          >
            Open Quick-BOQ Matrix ({hydrated ? activeLines.length : 0})
          </Link>
          <Link
            href="/proforma"
            className="rounded-xl border border-emerald-700 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
          >
            Proforma Quote →
          </Link>
        </div>
      </div>

      <AcreageCalculatorWidget
        cultivars={[cultivar]}
        selectedSlug={cultivar.slug}
        lockCultivar
      />
    </div>
  );
}
