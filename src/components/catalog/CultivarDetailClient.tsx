"use client";

import Link from "next/link";
import { AcreageCalculatorWidget } from "@/components/boq/AcreageCalculatorWidget";
import { useBoqDraft } from "@/components/boq/useBoqDraft";
import type { CatalogCultivar } from "@/lib/catalog-types";
import { UNIT_PLAIN_LABELS, formatNumber } from "@/lib/format";

interface CultivarDetailClientProps {
  cultivar: CatalogCultivar;
}

export function CultivarDetailClient({ cultivar }: CultivarDetailClientProps) {
  const { linesBySlug, hydrated, setLineQuantity, activeLines } = useBoqDraft();
  const currentQty = linesBySlug[cultivar.slug]?.quantity ?? 0;
  const unitWord = UNIT_PLAIN_LABELS[cultivar.unitLabel];
  const defaultBatch =
    cultivar.batches.find((b) => b.status === "ready")?.batchCode ??
    cultivar.batches[0]?.batchCode;

  const setPreset = (qty: number) => {
    setLineQuantity(cultivar.slug, qty, {
      selectedBatchCode:
        linesBySlug[cultivar.slug]?.selectedBatchCode ?? defaultBatch,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-900/15 bg-white p-4 shadow-sm sm:p-5">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-800">
            Quick Add to Your Quote
          </p>
          <p className="mt-0.5 text-sm text-stone-700">
            {hydrated && currentQty > 0 ? (
              <>
                Selected:{" "}
                <strong className="text-emerald-900 tabular-nums">
                  {formatNumber(currentQty)} {unitWord}s
                </strong>{" "}
                in your instant quote list.
              </>
            ) : (
              <>
                Minimum order quantity is{" "}
                <strong className="tabular-nums">
                  {formatNumber(cultivar.moq)} {unitWord}s
                </strong>
                .
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setPreset(cultivar.moq)}
            className={`rounded-xl border px-3.5 py-2.5 text-xs font-bold transition tabular-nums ${
              currentQty === cultivar.moq
                ? "border-emerald-800 bg-emerald-800 text-white shadow-sm"
                : "border-emerald-700/40 bg-white text-emerald-900 hover:bg-emerald-50"
            }`}
          >
            Min. {formatNumber(cultivar.moq)}
          </button>
          <button
            type="button"
            onClick={() => setPreset(cultivar.moq * 2)}
            className={`rounded-xl border px-3.5 py-2.5 text-xs font-bold transition tabular-nums ${
              currentQty === cultivar.moq * 2
                ? "border-emerald-800 bg-emerald-800 text-white shadow-sm"
                : "border-emerald-700/40 bg-white text-emerald-900 hover:bg-emerald-50"
            }`}
          >
            2× ({formatNumber(cultivar.moq * 2)})
          </button>
          <Link
            href="/?view=table#quick-boq-matrix"
            className="rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-xs font-semibold text-stone-800 hover:bg-stone-100"
          >
            Open Fast Price List ({hydrated ? activeLines.length : 0})
          </Link>
          <Link
            href="/proforma"
            className="rounded-xl bg-emerald-800 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-900"
          >
            Instant Price Quote →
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
