"use client";

import { useMemo, useState, type FormEvent } from "react";
import { formatInr, formatNumber } from "@/lib/format";
import {
  KISAN_UI,
  getCultivarCopy,
  getPlainTruckCopy,
  getUnitCopy,
  useKisanI18n,
} from "@/lib/kisan-i18n";
import {
  buildWhatsAppQuoteUrl,
  isValidGstin,
  isValidIndianPhone,
  normalizeGstin,
  normalizeIndianPhone,
  type ProformaQuoteRecord,
} from "@/lib/proforma-types";
import type { CatalogCultivar } from "@/lib/catalog-types";
import type { SlabPricingResult, TruckloadResult } from "@/lib/calc/types";

export interface ParchiDraftRow {
  cultivar: CatalogCultivar;
  quantity: number;
  selectedBatchCode?: string;
  pricing: Extract<SlabPricingResult, { ok: true }>;
}

interface KisanParchiModalProps {
  open: boolean;
  onClose: () => void;
  rows: readonly ParchiDraftRow[];
  totalUnits: number;
  grandTotalInr: number;
  totalSavingsInr: number;
  truckload: TruckloadResult;
  onQuoteCreated?: () => void;
  onClearDraft: () => void;
}

interface ApiProformaSuccess {
  ok: true;
  persisted: boolean;
  persistenceMode: "mysql" | "demo-unpersisted" | "db-fallback";
  quote: ProformaQuoteRecord;
}

interface ApiProformaFailure {
  ok: false;
  error: string;
  fieldErrors?: Record<string, string>;
  lineErrors?: Record<string, string>;
}

export function KisanParchiModal({
  open,
  onClose,
  rows,
  totalUnits,
  grandTotalInr,
  totalSavingsInr,
  truckload,
  onClearDraft,
}: KisanParchiModalProps) {
  const { lang, t } = useKisanI18n();

  const [contactName, setContactName] = useState("");
  const [phone, setPhone] = useState("");
  const [villageOrDistrict, setVillageOrDistrict] = useState("");
  const [needGstBill, setNeedGstBill] = useState(false);
  const [organizationName, setOrganizationName] = useState("");
  const [gstin, setGstin] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [slipResult, setSlipResult] = useState<ApiProformaSuccess | null>(null);
  const [draftCleared, setDraftCleared] = useState(false);

  const recommendedTruck =
    truckload.recommendedTruck === "14ft-eicher"
      ? truckload.eicher14ft
      : truckload.multiDeck22ft;

  const truckText = getPlainTruckCopy(
    recommendedTruck.trucksRequired,
    recommendedTruck.utilizationPct,
    lang
  );

  const whatsappUrl = useMemo(() => {
    if (!slipResult) return "#";
    return buildWhatsAppQuoteUrl(slipResult.quote, lang);
  }, [slipResult, lang]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const errs: Record<string, string> = {};
    if (contactName.trim().length < 2) {
      errs.contactName =
        lang === "hi"
          ? "कृपया अपना पूरा नाम लिखें।"
          : "Please enter your full name.";
    }
    if (!isValidIndianPhone(phone)) {
      errs.phone =
        lang === "hi"
          ? "कृपया 10 अंकों का सही मोबाइल / WhatsApp नंबर लिखें।"
          : "Enter a valid 10-digit Indian mobile number.";
    }
    if (villageOrDistrict.trim().length < 2) {
      errs.deliveryDistrict =
        lang === "hi"
          ? "कृपया अपने गाँव या ज़िले का नाम लिखें।"
          : "Please enter your village or district.";
    }

    const cleanGstin = normalizeGstin(gstin);
    if (needGstBill && cleanGstin && !isValidGstin(cleanGstin)) {
      errs.gstin =
        lang === "hi"
          ? "15-अंक का सही GSTIN लिखें (उदा. 27AABCU9603R1ZM)।"
          : "Invalid 15-character GSTIN format.";
    }

    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      setError(
        lang === "hi"
          ? "कृपया ऊपर लाल रंग वाले बॉक्स सही करें।"
          : "Please check the highlighted fields."
      );
      return;
    }

    setFieldErrors({});
    setSubmitting(true);

    try {
      const response = await fetch("/api/proforma", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          buyerType: needGstBill && cleanGstin ? "fpo" : "orchardist",
          organizationName:
            needGstBill && organizationName.trim().length >= 2
              ? organizationName.trim()
              : contactName.trim(),
          contactName: contactName.trim(),
          phone: normalizeIndianPhone(phone),
          gstin: needGstBill && cleanGstin ? cleanGstin : undefined,
          isGstRegistered: Boolean(needGstBill && cleanGstin),
          deliveryDistrict: villageOrDistrict.trim(),
          items: rows.map((row) => ({
            slug: row.cultivar.slug,
            cultivarId: row.cultivar.id,
            quantity: row.quantity,
            preferredBatchCode: row.selectedBatchCode,
          })),
        }),
      });

      const data = (await response.json()) as
        | ApiProformaSuccess
        | ApiProformaFailure;

      if (!response.ok || !data.ok) {
        const failure = data as ApiProformaFailure;
        setFieldErrors(failure.fieldErrors ?? {});
        setError(
          failure.error ||
            (lang === "hi"
              ? "पर्ची बनाने में समस्या आई। कृपया दोबारा कोशिश करें।"
              : "Unable to create slip. Please try again.")
        );
        return;
      }

      setDraftCleared(false);
      setSlipResult(data);

      // Attempt to open pre-filled WhatsApp slip immediately; the printable slip also stays on screen.
      const waHref = buildWhatsAppQuoteUrl(data.quote, lang);
      try {
        window.open(waHref, "_blank", "noopener,noreferrer");
      } catch {
        // Ignore popup blocks; explicit WhatsApp button is prominently shown on the slip
      }
    } catch {
      setError(
        lang === "hi"
          ? "इंटरनेट की समस्या हुई। कृपया दोबारा प्रयास करें।"
          : "Network error. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const quote = slipResult?.quote;
  const bookingTokenInr = quote
    ? Math.round(quote.totalInr * 0.25 * 100) / 100
    : 0;
  const dispatchBalanceInr = quote
    ? Math.round((quote.totalInr - bookingTokenInr) * 100) / 100
    : 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="kisan-parchi-title"
      className="fixed inset-0 z-50 flex items-end justify-center overflow-y-auto bg-black/55 p-0 sm:items-center sm:p-4 print:static print:block print:bg-white print:p-0"
      onClick={() => {
        if (!submitting) onClose();
      }}
    >
      <div
        className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl border border-stone-200 bg-white p-5 shadow-2xl sm:rounded-3xl sm:p-7 print:max-h-none print:overflow-visible print:rounded-none print:border-0 print:p-0 print:shadow-none"
        onClick={(e) => e.stopPropagation()}
      >
        {!quote ? (
          <>
            {/* 3-Box Kisan Parchi Input Form */}
            <div className="flex items-start justify-between gap-3 border-b border-stone-200 pb-4">
              <div>
                <h2
                  id="kisan-parchi-title"
                  className="text-xl font-extrabold text-[#1C1917] sm:text-2xl"
                >
                  {t(KISAN_UI.parchiTitle)}
                </h2>
                <p className="mt-1 text-sm text-stone-600">
                  {t(KISAN_UI.parchiSub)}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label={t(KISAN_UI.closeLabel)}
                className="min-h-[48px] min-w-[48px] rounded-2xl border border-stone-200 bg-stone-50 px-3 text-base font-bold text-stone-700 hover:bg-stone-100"
              >
                ✕
              </button>
            </div>

            {/* Compact Summary Strip */}
            <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50/80 p-3.5 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2 font-bold text-emerald-950">
                <span>
                  {rows.length}{" "}
                  {lang === "hi"
                    ? `किस्में · ${formatNumber(totalUnits)} कुल`
                    : `varieties · ${formatNumber(totalUnits)} units`}
                </span>
                <span className="text-lg text-emerald-800 tabular-nums">
                  {formatInr(grandTotalInr)}
                </span>
              </div>
              <p className="mt-1 text-xs font-semibold text-emerald-900">
                {truckText}
                {totalSavingsInr > 0 &&
                  ` · ${lang === "hi" ? "थोक बचत" : "Bulk savings"}: ${formatInr(totalSavingsInr)}`}
              </p>
            </div>

            <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="kp-name"
                  className="block text-sm font-extrabold text-[#1C1917]"
                >
                  {t(KISAN_UI.field1Label)}
                </label>
                <input
                  id="kp-name"
                  type="text"
                  required
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  placeholder={t(KISAN_UI.field1Placeholder)}
                  className="mt-1.5 min-h-[52px] w-full rounded-2xl border border-stone-300 bg-white px-4 py-3 text-base font-medium text-[#1C1917] focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                />
                {fieldErrors.contactName && (
                  <p className="mt-1 text-xs font-semibold text-red-700">
                    {fieldErrors.contactName}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="kp-phone"
                  className="block text-sm font-extrabold text-[#1C1917]"
                >
                  {t(KISAN_UI.field2Label)}
                </label>
                <input
                  id="kp-phone"
                  type="tel"
                  inputMode="numeric"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder={t(KISAN_UI.field2Placeholder)}
                  className="mt-1.5 min-h-[52px] w-full rounded-2xl border border-stone-300 bg-white px-4 py-3 text-base font-semibold text-[#1C1917] tabular-nums focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                />
                {fieldErrors.phone && (
                  <p className="mt-1 text-xs font-semibold text-red-700">
                    {fieldErrors.phone}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="kp-village"
                  className="block text-sm font-extrabold text-[#1C1917]"
                >
                  {t(KISAN_UI.field3Label)}
                </label>
                <input
                  id="kp-village"
                  type="text"
                  required
                  value={villageOrDistrict}
                  onChange={(e) => setVillageOrDistrict(e.target.value)}
                  placeholder={t(KISAN_UI.field3Placeholder)}
                  className="mt-1.5 min-h-[52px] w-full rounded-2xl border border-stone-300 bg-white px-4 py-3 text-base font-medium text-[#1C1917] focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                />
                {fieldErrors.deliveryDistrict && (
                  <p className="mt-1 text-xs font-semibold text-red-700">
                    {fieldErrors.deliveryDistrict}
                  </p>
                )}
              </div>

              {/* Optional GST / Subsidy Checkbox */}
              <div className="rounded-2xl border border-stone-200 bg-[#FAF8F2] p-3.5">
                <label className="flex min-h-[44px] cursor-pointer items-center gap-3 text-sm font-bold text-stone-800">
                  <input
                    type="checkbox"
                    checked={needGstBill}
                    onChange={(e) => setNeedGstBill(e.target.checked)}
                    className="h-5 w-5 rounded border-stone-400 text-emerald-700 focus:ring-emerald-700"
                  />
                  <span>{t(KISAN_UI.gstCheckboxLabel)}</span>
                </label>

                {needGstBill && (
                  <div className="mt-3 grid gap-3 border-t border-stone-200 pt-3 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="kp-firm"
                        className="block text-xs font-bold text-stone-700"
                      >
                        {t(KISAN_UI.firmLabel)}
                      </label>
                      <input
                        id="kp-firm"
                        type="text"
                        value={organizationName}
                        onChange={(e) => setOrganizationName(e.target.value)}
                        placeholder={
                          lang === "hi" ? "जैसे: सह्याद्रि FPO" : "e.g. Sahyadri FPO"
                        }
                        className="mt-1 min-h-[48px] w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-[#1C1917]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="kp-gstin"
                        className="block text-xs font-bold text-stone-700"
                      >
                        {t(KISAN_UI.gstinLabel)}
                      </label>
                      <input
                        id="kp-gstin"
                        type="text"
                        maxLength={15}
                        value={gstin}
                        onChange={(e) => setGstin(e.target.value.toUpperCase())}
                        placeholder="27AABCU9603R1ZM"
                        className="mt-1 min-h-[48px] w-full rounded-xl border border-stone-300 bg-white px-3 py-2 font-mono text-sm uppercase text-[#1C1917]"
                      />
                      {fieldErrors.gstin && (
                        <p className="mt-1 text-xs font-semibold text-red-700">
                          {fieldErrors.gstin}
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {error && (
                <div className="rounded-2xl border border-red-300 bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="min-h-[56px] w-full rounded-2xl bg-emerald-700 px-5 py-3.5 text-base font-extrabold text-white shadow-md transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:bg-stone-300"
              >
                {submitting
                  ? t(KISAN_UI.submittingParchiBtn)
                  : t(KISAN_UI.submitParchiBtn)}
              </button>
            </form>
          </>
        ) : (
          /* Printable Kisan Price Slip */
          <div className="space-y-5">
            <div className="print:hidden flex items-center justify-between gap-3">
              <span className="inline-flex items-center rounded-full bg-emerald-100 px-3 py-1 text-xs font-extrabold text-emerald-900">
                ✓{" "}
                {lang === "hi"
                  ? "पर्ची तैयार है — WhatsApp व प्रिंट दोनों उपलब्ध"
                  : "Slip Ready — Print or Send on WhatsApp"}
              </span>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] rounded-xl border border-stone-300 bg-white px-3.5 text-xs font-bold text-stone-700 hover:bg-stone-50"
              >
                ✕ {t(KISAN_UI.closeLabel)}
              </button>
            </div>

            <article
              id="kisan-printable-slip"
              className="rounded-2xl border-2 border-stone-900 bg-white p-5 print:border-0 print:p-0"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 border-b-2 border-stone-900 pb-4">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                    {t(KISAN_UI.brandTitle)}
                  </p>
                  <h2
                    id="kisan-parchi-title"
                    className="mt-0.5 text-2xl font-extrabold text-[#1C1917]"
                  >
                    {t(KISAN_UI.slipTitle)}
                  </h2>
                  <p className="text-xs text-stone-600">
                    {lang === "hi"
                      ? "NHB प्रमाणित नर्सरी · HSN 0602 / 1209 (0% कृषि GST)"
                      : "NHB Certified Farm Nursery · HSN 0602 / 1209 (0% Agri GST)"}
                  </p>
                </div>

                <div className="rounded-xl border border-stone-300 bg-[#FAF8F2] px-3.5 py-2 text-right text-xs">
                  <p className="text-stone-500">
                    {lang === "hi" ? "पर्ची नं." : "Slip No."}
                  </p>
                  <p className="font-mono text-sm font-extrabold text-[#1C1917]">
                    {quote.quoteNumber}
                  </p>
                  <p className="mt-0.5 text-stone-600">
                    {quote.issuedAtIso.slice(0, 10)}
                  </p>
                </div>
              </div>

              <div className="mt-4 grid gap-3 rounded-xl border border-stone-200 bg-[#FAF8F2] p-3.5 text-sm sm:grid-cols-2">
                <div>
                  <p className="text-xs font-semibold text-stone-500">
                    {lang === "hi" ? "किसान / खरीदार" : "Farmer / Buyer"}
                  </p>
                  <p className="font-extrabold text-[#1C1917]">
                    {quote.contactName}
                  </p>
                  <p className="text-xs text-stone-700 tabular-nums">
                    +91 {quote.phone}
                  </p>
                  {quote.organizationName !== quote.contactName && (
                    <p className="mt-0.5 text-xs font-semibold text-stone-800">
                      {quote.organizationName}
                    </p>
                  )}
                  {quote.gstin && (
                    <p className="font-mono text-xs text-stone-700">
                      GSTIN: {quote.gstin}
                    </p>
                  )}
                </div>

                <div>
                  <p className="text-xs font-semibold text-stone-500">
                    {lang === "hi" ? "डिलीवरी स्थान" : "Delivery Location"}
                  </p>
                  <p className="font-extrabold text-[#1C1917]">
                    {quote.deliveryDistrict}
                    {quote.deliveryState !== "India / Direct"
                      ? `, ${quote.deliveryState}`
                      : ""}
                  </p>
                  <p className="mt-1 text-xs font-semibold text-emerald-800">
                    {truckText}
                  </p>
                </div>
              </div>

              <div className="mt-4 overflow-x-auto rounded-xl border border-stone-300">
                <table className="w-full border-collapse text-left text-sm">
                  <thead className="bg-stone-100 text-xs font-bold text-stone-700">
                    <tr>
                      <th className="px-3 py-2.5">
                        {lang === "hi" ? "पौधा / बीज" : "Plant / Seed"}
                      </th>
                      <th className="px-3 py-2.5 text-right">
                        {lang === "hi" ? "संख्या" : "Qty"}
                      </th>
                      <th className="px-3 py-2.5 text-right">
                        {lang === "hi" ? "रेट" : "Rate"}
                      </th>
                      <th className="px-3 py-2.5 text-right">
                        {lang === "hi" ? "राशि" : "Amount"}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-200 tabular-nums">
                    {quote.items.map((item) => {
                      const copy = getCultivarCopy(item.slug, item.name);
                      const unitText = getUnitCopy(
                        item.unitLabel as "sapling" | "tray" | "kg",
                        lang,
                        true
                      );
                      return (
                        <tr key={item.slug}>
                          <td className="px-3 py-2.5 font-bold text-[#1C1917]">
                            {copy.name[lang]}
                          </td>
                          <td className="px-3 py-2.5 text-right text-stone-700">
                            {formatNumber(item.quantity)} {unitText}
                          </td>
                          <td className="px-3 py-2.5 text-right text-stone-700">
                            {formatInr(item.unitPriceInr)}
                          </td>
                          <td className="px-3 py-2.5 text-right font-extrabold text-[#1C1917]">
                            {formatInr(item.lineTotalInr)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-stone-200 bg-[#FAF8F2] p-3.5 text-xs space-y-1.5">
                  <p className="font-extrabold text-[#1C1917]">
                    {lang === "hi" ? "बुकिंग व भुगतान नियम" : "Booking & Payment Schedule"}
                  </p>
                  <p className="text-stone-700 tabular-nums">
                    •{" "}
                    <strong>
                      {lang === "hi" ? "25% बुकिंग टोकन:" : "25% Booking Token:"}
                    </strong>{" "}
                    {formatInr(bookingTokenInr)}
                  </p>
                  <p className="text-stone-700 tabular-nums">
                    •{" "}
                    <strong>
                      {lang === "hi"
                        ? "75% गाड़ी लोडिंग पर:"
                        : "75% at Truck Loading:"}
                    </strong>{" "}
                    {formatInr(dispatchBalanceInr)}
                  </p>
                  <p className="text-stone-500">
                    {lang === "hi"
                      ? "नोट: जीवित पौधों पर 0% GST है। यह पर्ची 7 दिनों तक मान्य है।"
                      : "Note: 0% GST on live agricultural plants. Valid for 7 days."}
                  </p>
                </div>

                <div className="rounded-xl border border-stone-300 bg-stone-50 p-3.5 text-sm space-y-1.5 tabular-nums">
                  <div className="flex justify-between text-xs text-stone-600">
                    <span>
                      {lang === "hi" ? "पौधों का कुल दाम" : "Subtotal"}
                    </span>
                    <span className="font-bold text-[#1C1917]">
                      {formatInr(quote.subtotalInr)}
                    </span>
                  </div>
                  <div className="flex justify-between text-xs text-stone-600">
                    <span>
                      {lang === "hi" ? "GST (कृषि छूट)" : "GST (0% Live Plants)"}
                    </span>
                    <span className="font-bold text-[#1C1917]">
                      {formatInr(quote.gstInr)}
                    </span>
                  </div>
                  {quote.totalSavingsInr > 0 && (
                    <div className="flex justify-between text-xs font-bold text-emerald-800">
                      <span>{lang === "hi" ? "थोक बचत" : "Bulk Savings"}</span>
                      <span>-{formatInr(quote.totalSavingsInr)}</span>
                    </div>
                  )}
                  <div className="flex justify-between border-t border-stone-300 pt-2 text-base font-extrabold text-[#1C1917]">
                    <span>{lang === "hi" ? "कुल राशि" : "Grand Total"}</span>
                    <span>{formatInr(quote.totalInr)}</span>
                  </div>
                </div>
              </div>
            </article>

            {/* Slip Actions (hidden on print) */}
            <div className="print:hidden space-y-2.5">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-[54px] w-full items-center justify-center rounded-2xl bg-emerald-700 px-5 py-3 text-base font-extrabold text-white shadow-md transition hover:bg-emerald-800"
              >
                {t(KISAN_UI.sendWhatsappBtn)}
              </a>

              <div className="grid gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="min-h-[48px] rounded-2xl border border-stone-300 bg-white px-4 py-2.5 text-sm font-bold text-[#1C1917] hover:bg-stone-50"
                >
                  {t(KISAN_UI.printSlipBtn)}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClearDraft();
                    setDraftCleared(true);
                  }}
                  disabled={draftCleared}
                  className="min-h-[48px] rounded-2xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-sm font-bold text-amber-950 hover:bg-amber-100 disabled:opacity-60"
                >
                  {draftCleared
                    ? lang === "hi"
                      ? "✓ पर्ची खाली की गई"
                      : "✓ Draft Cleared"
                    : lang === "hi"
                      ? "नई पर्ची के लिए लिस्ट साफ करें"
                      : "Clear List for New Order"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
