"use client";

import {
  POLYBAG_SPEC_LABELS,
  formatInr,
  formatNumber,
  getPlainTruckDeliveryText,
} from "@/lib/format";
import {
  BUYER_TYPE_LABELS,
  TRANSPORT_MODE_LABELS,
  buildWhatsAppQuoteUrl,
  type ProformaQuoteRecord,
} from "@/lib/proforma-types";

interface ProformaInvoiceViewProps {
  quote: ProformaQuoteRecord;
  persisted: boolean;
  persistenceMode: "mysql" | "demo-unpersisted" | "db-fallback";
  onEditNewQuote: () => void;
  onClearBoqDraft: () => void;
  draftCleared: boolean;
}

function formatDateDisplay(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso.slice(0, 10);
  return date.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function ProformaInvoiceView({
  quote,
  persisted,
  persistenceMode,
  onEditNewQuote,
  onClearBoqDraft,
  draftCleared,
}: ProformaInvoiceViewProps) {
  const bookingTokenInr = Math.round(quote.totalInr * 0.25 * 100) / 100;
  const balanceBeforeDispatchInr =
    Math.round((quote.totalInr - bookingTokenInr) * 100) / 100;
  const whatsappUrl = buildWhatsAppQuoteUrl(quote);

  return (
    <div className="space-y-5">
      {/* Top Action Bar (hidden when printing) */}
      <div className="print:hidden flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/90 p-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-emerald-800 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-white">
              Instant Price Quote Ready
            </span>
            <span
              className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                persisted
                  ? "border-emerald-300 bg-white text-emerald-900"
                  : "border-amber-300 bg-amber-50 text-amber-900"
              }`}
            >
              {persisted
                ? "Recorded in Inquiry Ledger (MySQL)"
                : persistenceMode === "db-fallback"
                  ? "Canonical Quote (DB Offline Fallback)"
                  : "Canonical Quote (Local Demo Mode)"}
            </span>
          </div>
          <p className="mt-1 text-xs text-stone-700">
            Quote <strong className="font-mono">{quote.quoteNumber}</strong>{" "}
            re-validated server-side. Print/Save A4 PDF directly or send to our
            WhatsApp Dispatch Desk.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-semibold text-stone-900 shadow-sm hover:bg-stone-100"
          >
            Print / Save as PDF
          </button>
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-800"
          >
            Send Quote to Dispatch Desk on WhatsApp →
          </a>
        </div>
      </div>

      {/* Printable Proforma Document */}
      <article
        id="printable-proforma-invoice"
        className="rounded-2xl border border-stone-300 bg-white p-4 shadow-sm sm:p-8 print:rounded-none print:border-0 print:p-0 print:shadow-none"
      >
        {/* Header */}
        <div className="flex flex-col justify-between gap-4 border-b-2 border-stone-900 pb-5 sm:flex-row">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-widest text-emerald-800">
              Commercial B2B Wholesale Quotation
            </p>
            <h2 className="mt-0.5 text-xl font-extrabold tracking-tight text-stone-900 sm:text-2xl">
              PROFORMA INVOICE
            </h2>
            <p className="mt-1 text-xs font-semibold text-stone-800">
              Hi-Tech Commercial Agri-Nursery &amp; Mother-Block Complex
            </p>
            <p className="text-xs text-stone-600">
              NH-48 Horticultural Belt · Accredited Sapling &amp; Plug-Tray
              Facility · HSN 0602 / 1209
            </p>
          </div>

          <dl className="grid grid-cols-2 gap-x-4 gap-y-1.5 rounded-xl border border-stone-200 bg-stone-50 p-3 text-xs sm:min-w-[260px]">
            <dt className="text-stone-500">Quote No.</dt>
            <dd className="text-right font-mono font-bold text-stone-900">
              {quote.quoteNumber}
            </dd>
            <dt className="text-stone-500">Issue Date</dt>
            <dd className="text-right font-semibold text-stone-800">
              {formatDateDisplay(quote.issuedAtIso)}
            </dd>
            <dt className="text-stone-500">Valid Till</dt>
            <dd className="text-right font-semibold text-stone-800">
              {formatDateDisplay(quote.validUntilIso)}
            </dd>
            <dt className="text-stone-500">Payment Mode</dt>
            <dd className="text-right font-semibold text-emerald-800">
              NEFT / RTGS (No COD)
            </dd>
          </dl>
        </div>

        {/* Buyer & Logistics Grid */}
        <div className="mt-5 grid gap-4 border-b border-stone-200 pb-5 sm:grid-cols-2">
          <div className="rounded-xl border border-stone-200 bg-stone-50/60 p-3.5 text-xs">
            <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
              Billed / Consigned To
            </p>
            <p className="mt-1 text-sm font-bold text-stone-900">
              {quote.organizationName}
            </p>
            <p className="text-stone-700">
              {BUYER_TYPE_LABELS[quote.buyerType]}
            </p>
            <p className="mt-1.5 text-stone-700">
              Attn: <strong>{quote.contactName}</strong> · +91 {quote.phone}
            </p>
            <p className="mt-0.5 text-stone-700">
              GSTIN:{" "}
              <span className="font-mono font-semibold text-stone-900">
                {quote.gstin ?? "Unregistered / Agricultural Exempt"}
              </span>
            </p>
          </div>

          <div className="rounded-xl border border-stone-200 bg-stone-50/60 p-3.5 text-xs">
            <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
              Dispatch &amp; Multi-Deck Plan
            </p>
            <p className="mt-1 text-sm font-bold text-stone-900">
              {quote.deliveryDistrict}, {quote.deliveryState}
            </p>
            <p className="mt-0.5 text-stone-700">
              Mode: <strong>{TRANSPORT_MODE_LABELS[quote.transportMode]}</strong>
            </p>
            <p className="mt-0.5 text-stone-700">
              Target Window: <strong>{quote.targetDispatchWindow}</strong>
            </p>
            <p className="mt-1.5 font-medium text-emerald-900">
              {getPlainTruckDeliveryText(quote.truckload)}
            </p>
          </div>
        </div>

        {/* Line Items: Mobile Cards (< md, hidden when printing) */}
        <div className="mt-5 space-y-2.5 md:hidden print:hidden">
          {quote.items.map((item, idx) => (
            <div
              key={item.slug}
              className="rounded-xl border border-stone-200 bg-stone-50/60 p-3 text-xs"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[11px] font-semibold text-stone-500">
                    #{idx + 1} · HSN {item.hsnCode}
                  </span>
                  <h3 className="font-bold text-stone-900">{item.name}</h3>
                  <p className="text-[11px] text-stone-600">
                    {POLYBAG_SPEC_LABELS[item.polybagSize]} · Batch{" "}
                    <span className="font-mono font-semibold">
                      {item.batchCode}
                    </span>{" "}
                    ({item.hardeningDays}d hardening)
                  </p>
                </div>
                <span className="font-bold text-stone-900 tabular-nums">
                  {formatInr(item.lineTotalInr)}
                </span>
              </div>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-stone-200 pt-2 text-[11px] text-stone-700 tabular-nums">
                <span>
                  {formatNumber(item.quantity)} {item.unitLabel}s ×{" "}
                  {formatInr(item.unitPriceInr)}
                </span>
                <span className="font-medium text-emerald-800">
                  {item.tierLabel}
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* Line Items: Formal A4 Table (md+ and always in print) */}
        <div className="mt-5 hidden overflow-x-auto rounded-xl border border-stone-300 md:block print:block print:rounded-none">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="bg-stone-100 text-[11px] font-bold uppercase tracking-wide text-stone-700">
              <tr>
                <th className="px-3 py-2.5">#</th>
                <th className="px-3 py-2.5">Cultivar &amp; Pack Spec</th>
                <th className="px-3 py-2.5">HSN</th>
                <th className="px-3 py-2.5">Batch / Hardening</th>
                <th className="px-3 py-2.5 text-right">Qty</th>
                <th className="px-3 py-2.5 text-right">Slab Rate</th>
                <th className="px-3 py-2.5 text-right">GST</th>
                <th className="px-3 py-2.5 text-right">Line Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-200">
              {quote.items.map((item, idx) => (
                <tr key={item.slug}>
                  <td className="px-3 py-2.5 text-stone-500 tabular-nums">
                    {idx + 1}
                  </td>
                  <td className="px-3 py-2.5">
                    <p className="font-semibold text-stone-900">{item.name}</p>
                    <p className="text-[11px] text-stone-500">
                      {POLYBAG_SPEC_LABELS[item.polybagSize]} · {item.tierLabel}
                    </p>
                  </td>
                  <td className="px-3 py-2.5 font-mono text-stone-700">
                    {item.hsnCode}
                  </td>
                  <td className="px-3 py-2.5">
                    <p className="font-mono font-semibold text-stone-900">
                      {item.batchCode}
                    </p>
                    <p className="text-[11px] text-stone-500">
                      Ready {item.batchReadyDate} ({item.hardeningDays}d)
                    </p>
                  </td>
                  <td className="px-3 py-2.5 text-right font-semibold text-stone-900 tabular-nums">
                    {formatNumber(item.quantity)} {item.unitLabel}s
                  </td>
                  <td className="px-3 py-2.5 text-right text-stone-800 tabular-nums">
                    {formatInr(item.unitPriceInr)}
                  </td>
                  <td className="px-3 py-2.5 text-right text-stone-600 tabular-nums">
                    {item.gstRatePct}%
                  </td>
                  <td className="px-3 py-2.5 text-right font-bold text-stone-900 tabular-nums">
                    {formatInr(item.lineTotalInr)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Totals & Booking Schedule */}
        <div className="mt-5 grid gap-5 sm:grid-cols-12">
          <div className="rounded-xl border border-stone-200 bg-stone-50 p-3.5 text-xs sm:col-span-7">
            <p className="font-bold uppercase tracking-wide text-stone-700">
              4-Stage Dispatch &amp; Payment Terms
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-4 text-[11px] text-stone-600">
              <li>
                <strong>25% Batch-Lock Booking Token:</strong>{" "}
                <span className="font-semibold text-stone-900 tabular-nums">
                  {formatInr(bookingTokenInr)}
                </span>{" "}
                upon confirming polyhouse batch reservation.
              </li>
              <li>
                <strong>75% Pre-Dispatch Balance:</strong>{" "}
                <span className="font-semibold text-stone-900 tabular-nums">
                  {formatInr(balanceBeforeDispatchInr)}
                </span>{" "}
                prior to Multi-Deck loading &amp; hardening sign-off.
              </li>
              <li>
                <strong>Delivery Guidance:</strong>{" "}
                {getPlainTruckDeliveryText(quote.truckload)}
              </li>
              <li>
                <strong>Live Agricultural Material:</strong> Strictly B2B
                wholesale; no COD. Valid for 7 calendar days subject to batch
                stock availability.
              </li>
            </ul>
          </div>

          <div className="rounded-xl border border-stone-300 bg-stone-50 p-4 text-xs sm:col-span-5">
            <dl className="space-y-2">
              <div className="flex justify-between">
                <dt className="text-stone-600">Total Wholesale Units</dt>
                <dd className="font-semibold text-stone-900 tabular-nums">
                  {formatNumber(quote.totalUnits)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-stone-600">Ex-Nursery Subtotal</dt>
                <dd className="font-semibold text-stone-900 tabular-nums">
                  {formatInr(quote.subtotalInr)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-stone-600">Total GST</dt>
                <dd className="font-semibold text-stone-900 tabular-nums">
                  {formatInr(quote.gstInr)}
                </dd>
              </div>
              {quote.totalSavingsInr > 0 && (
                <div className="flex justify-between text-emerald-800">
                  <dt>Wholesale Slab Savings</dt>
                  <dd className="font-semibold tabular-nums">
                    -{formatInr(quote.totalSavingsInr)}
                  </dd>
                </div>
              )}
              <div className="flex justify-between border-t border-stone-300 pt-2 text-sm font-extrabold text-stone-900">
                <dt>Proforma Grand Total</dt>
                <dd className="tabular-nums">{formatInr(quote.totalInr)}</dd>
              </div>
            </dl>
          </div>
        </div>
      </article>

      {/* Bottom Post-Quote Controls (hidden when printing) */}
      <div className="print:hidden flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200 bg-white p-4">
        <button
          type="button"
          onClick={onEditNewQuote}
          className="rounded-xl border border-stone-300 bg-white px-4 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-100"
        >
          ← Modify Buyer Details / BOQ
        </button>
        <div className="flex flex-wrap items-center gap-2">
          {!draftCleared ? (
            <button
              type="button"
              onClick={onClearBoqDraft}
              className="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100"
            >
              Clear Saved BOQ Draft
            </button>
          ) : (
            <span className="text-xs font-semibold text-emerald-800">
              BOQ draft cleared from local storage.
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
