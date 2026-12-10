import type { CatalogBatch } from "@/lib/catalog-types";
import { BATCH_STATUS_META, formatNumber } from "@/lib/format";

interface BatchReadinessLedgerProps {
  batches: readonly CatalogBatch[];
  unitLabel: string;
  compact?: boolean;
}

export function BatchReadinessLedger({
  batches,
  unitLabel,
  compact = false,
}: BatchReadinessLedgerProps) {
  if (batches.length === 0) {
    return (
      <div className="rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-xs text-stone-500">
        No active production batches scheduled. Contact desk for custom contract propagation.
      </div>
    );
  }

  if (compact) {
    return (
      <div className="space-y-1.5">
        {batches.map((batch) => {
          const meta = BATCH_STATUS_META[batch.status];
          return (
            <div
              key={batch.batchCode}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-stone-200 bg-stone-50/80 px-2.5 py-2 text-xs"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-mono font-semibold text-stone-900">
                    {batch.batchCode}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium ${meta.badgeClass}`}
                  >
                    <span className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`} />
                    {meta.label}
                  </span>
                </div>
                <p className="mt-0.5 truncate text-[11px] text-stone-500">
                  {batch.polyhouseBlock} · {batch.hardeningDays}d hardening
                </p>
              </div>
              <div className="text-right tabular-nums">
                <p className="font-semibold text-stone-900">
                  {formatNumber(batch.netAvailableQty)} {unitLabel}s net
                </p>
                <p className="text-[11px] text-stone-500">
                  Ready {batch.readyDate}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div>
      {/* Mobile stacked cards (< sm) */}
      <div className="space-y-2.5 sm:hidden">
        {batches.map((batch) => {
          const meta = BATCH_STATUS_META[batch.status];
          return (
            <div
              key={batch.batchCode}
              className="rounded-xl border border-stone-200 bg-white p-3.5 shadow-sm"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs font-bold text-stone-900">
                  {batch.batchCode}
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${meta.badgeClass}`}
                >
                  <span className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`} />
                  {meta.label}
                </span>
              </div>
              <dl className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
                <div>
                  <dt className="text-stone-500">Ready Date</dt>
                  <dd className="font-semibold text-stone-900 tabular-nums">
                    {batch.readyDate}
                  </dd>
                </div>
                <div>
                  <dt className="text-stone-500">Hardening</dt>
                  <dd className="font-semibold text-stone-900 tabular-nums">
                    {batch.hardeningDays} days
                  </dd>
                </div>
                <div>
                  <dt className="text-stone-500">Net Available</dt>
                  <dd className="font-semibold text-emerald-800 tabular-nums">
                    {formatNumber(batch.netAvailableQty)} {unitLabel}s
                  </dd>
                </div>
                <div>
                  <dt className="text-stone-500">Reserved / Total</dt>
                  <dd className="text-stone-700 tabular-nums">
                    {formatNumber(batch.reservedQty)} / {formatNumber(batch.availableQty)}
                  </dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-stone-500">Polyhouse / Yard Block</dt>
                  <dd className="font-medium text-stone-800">{batch.polyhouseBlock}</dd>
                </div>
              </dl>
            </div>
          );
        })}
      </div>

      {/* Desktop table (sm+) */}
      <div className="hidden overflow-hidden rounded-xl border border-stone-200 bg-white sm:block">
        <table className="w-full border-collapse text-left text-xs">
          <thead className="bg-stone-100/80 text-[11px] font-semibold uppercase tracking-wide text-stone-600">
            <tr>
              <th className="px-3.5 py-2.5">Batch Code</th>
              <th className="px-3.5 py-2.5">Stage</th>
              <th className="px-3.5 py-2.5">Ready Date</th>
              <th className="px-3.5 py-2.5">Hardening</th>
              <th className="px-3.5 py-2.5">Block / Zone</th>
              <th className="px-3.5 py-2.5 text-right">Available</th>
              <th className="px-3.5 py-2.5 text-right">Reserved</th>
              <th className="px-3.5 py-2.5 text-right">Net Open</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-200">
            {batches.map((batch) => {
              const meta = BATCH_STATUS_META[batch.status];
              return (
                <tr key={batch.batchCode} className="hover:bg-stone-50/70">
                  <td className="px-3.5 py-2.5 font-mono font-semibold text-stone-900">
                    {batch.batchCode}
                  </td>
                  <td className="px-3.5 py-2.5">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium ${meta.badgeClass}`}
                    >
                      <span className={`h-1.5 w-1.5 rounded-full ${meta.dotClass}`} />
                      {meta.label}
                    </span>
                  </td>
                  <td className="px-3.5 py-2.5 font-medium text-stone-800 tabular-nums">
                    {batch.readyDate}
                  </td>
                  <td className="px-3.5 py-2.5 text-stone-700 tabular-nums">
                    {batch.hardeningDays} days
                  </td>
                  <td className="px-3.5 py-2.5 text-stone-600">
                    {batch.polyhouseBlock}
                  </td>
                  <td className="px-3.5 py-2.5 text-right text-stone-700 tabular-nums">
                    {formatNumber(batch.availableQty)}
                  </td>
                  <td className="px-3.5 py-2.5 text-right text-stone-500 tabular-nums">
                    {formatNumber(batch.reservedQty)}
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-semibold text-emerald-800 tabular-nums">
                    {formatNumber(batch.netAvailableQty)} {unitLabel}s
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
