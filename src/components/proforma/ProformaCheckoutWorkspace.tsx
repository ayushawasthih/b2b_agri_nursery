"use client";

import Link from "next/link";
import { useMemo, useState, type FormEvent } from "react";
import { useBoqDraft } from "@/components/boq/useBoqDraft";
import { SiteFooter, SiteHeader } from "@/components/layout/SiteShell";
import { calculateSlabPricing, calculateTruckload } from "@/lib/calc";
import type { TruckLoadItem } from "@/lib/calc/types";
import type { CatalogCultivar } from "@/lib/catalog-types";
import {
  UNIT_PLAIN_LABELS,
  formatInr,
  formatNumber,
  getPlainTruckDeliveryText,
} from "@/lib/format";
import {
  BUYER_TYPES,
  BUYER_TYPE_LABELS,
  DISPATCH_WINDOWS,
  INDIAN_STATES,
  TRANSPORT_MODES,
  type BuyerType,
  type ProformaQuoteRecord,
  type TransportMode,
  getGstinStateHint,
  isValidGstin,
  isValidIndianPhone,
  normalizeGstin,
  normalizeIndianPhone,
} from "@/lib/proforma-types";
import { ProformaInvoiceView } from "./ProformaInvoiceView";

interface ProformaCheckoutWorkspaceProps {
  cultivars: readonly CatalogCultivar[];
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

const PLAIN_TRANSPORT_LABELS: Record<TransportMode, string> = {
  "nursery-multideck": "Safe Nursery Truck Delivery (Farm-Gate)",
  "ex-nursery-pickup": "Self-Pickup From Nursery Farm",
};

const PIPELINE_STAGES = [
  {
    step: 1,
    title: "Your Plants & Quantities",
    subtitle: "Minimum lot rates applied automatically",
  },
  {
    step: 2,
    title: "Your Name & Village / District",
    subtitle: "Just 3 quick fields — no GST needed",
  },
  {
    step: 3,
    title: "Instant Price Quote PDF",
    subtitle: "Download A4 bill or send on WhatsApp",
  },
  {
    step: 4,
    title: "Safe Nursery Truck Dispatch",
    subtitle: "Healthy hardened plants sent to your farm",
  },
] as const;

export function ProformaCheckoutWorkspace({
  cultivars,
}: ProformaCheckoutWorkspaceProps) {
  const {
    activeLines,
    hydrated,
    setLineQuantity,
    removeLine,
    clearDraft,
  } = useBoqDraft();

  const cultivarBySlug = useMemo(
    () => new Map(cultivars.map((c) => [c.slug, c])),
    [cultivars]
  );

  // Core 3-field form state
  const [contactName, setContactName] = useState("");
  const [phone, setPhone] = useState("");
  const [deliveryState, setDeliveryState] = useState<string>("Maharashtra");
  const [deliveryDistrict, setDeliveryDistrict] = useState("");

  // Optional GST / Subsidy / Firm details toggle
  const [showGstBillingOptions, setShowGstBillingOptions] = useState(false);
  const [buyerType, setBuyerType] = useState<BuyerType>("orchardist");
  const [organizationName, setOrganizationName] = useState("");
  const [isGstRegistered, setIsGstRegistered] = useState(false);
  const [gstin, setGstin] = useState("");
  const [targetDispatchWindow, setTargetDispatchWindow] = useState<string>(
    DISPATCH_WINDOWS[0]
  );
  const [transportMode, setTransportMode] =
    useState<TransportMode>("nursery-multideck");

  // Submission state
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submittedResult, setSubmittedResult] =
    useState<ApiProformaSuccess | null>(null);
  const [draftCleared, setDraftCleared] = useState(false);

  const evaluatedDraft = useMemo(() => {
    const rows = activeLines
      .map((line) => {
        const cultivar = cultivarBySlug.get(line.slug);
        if (!cultivar) return null;

        const pricing = calculateSlabPricing({
          quantity: line.quantity,
          moq: cultivar.moq,
          slabs: cultivar.priceSlabs,
          basePriceInr: cultivar.basePriceInr,
          gstRatePct: cultivar.gstRate,
        });

        const batch =
          cultivar.batches.find(
            (b) => b.batchCode === line.selectedBatchCode
          ) ??
          cultivar.batches.find((b) => b.status === "ready") ??
          cultivar.batches[0];

        return { line, cultivar, pricing, batch };
      })
      .filter((r): r is NonNullable<typeof r> => r !== null);

    let totalUnits = 0;
    let subtotalInr = 0;
    let gstInr = 0;
    let totalSavingsInr = 0;
    let moqViolations = 0;
    const truckItems: TruckLoadItem[] = [];

    for (const row of rows) {
      totalUnits += row.line.quantity;
      truckItems.push({
        polybagSize: row.cultivar.polybagSize,
        quantity: row.line.quantity,
        label: row.cultivar.name,
      });

      if (row.pricing.ok) {
        subtotalInr += row.pricing.subtotalInr;
        gstInr += row.pricing.gstInr;
        totalSavingsInr += row.pricing.savingsVsBaseInr;
      } else {
        moqViolations += 1;
      }
    }

    const truckload = calculateTruckload(truckItems);

    return {
      rows,
      totalUnits,
      subtotalInr,
      gstInr,
      grandTotalInr: subtotalInr + gstInr,
      totalSavingsInr,
      moqViolations,
      truckload,
    };
  }, [activeLines, cultivarBySlug]);

  const handleSnapAllToMoq = () => {
    for (const row of evaluatedDraft.rows) {
      if (!row.pricing.ok && row.line.quantity < row.cultivar.moq) {
        setLineQuantity(row.cultivar.slug, row.cultivar.moq, {
          selectedBatchCode: row.batch?.batchCode,
        });
      }
    }
  };

  const gstHint = useMemo(() => getGstinStateHint(gstin), [gstin]);
  const showGstRequiredOption =
    showGstBillingOptions &&
    (buyerType === "fpo" ||
      buyerType === "sub-nursery" ||
      buyerType === "tender");

  const currentStage = submittedResult
    ? 3
    : evaluatedDraft.rows.length > 0 && evaluatedDraft.moqViolations === 0
      ? 2
      : 1;

  const validateClientFields = (): Record<string, string> => {
    const errors: Record<string, string> = {};
    if (contactName.trim().length < 2) {
      errors.contactName = "Please enter your full name.";
    }
    if (!isValidIndianPhone(phone)) {
      errors.phone =
        "Enter a valid 10-digit Indian mobile / WhatsApp number (starts with 6–9).";
    }
    if (deliveryDistrict.trim().length < 2) {
      errors.deliveryDistrict = "Enter your delivery district or taluka.";
    }

    if (showGstBillingOptions) {
      const cleanGstin = normalizeGstin(gstin);
      if (showGstRequiredOption && isGstRegistered && !cleanGstin) {
        errors.gstin = "GSTIN is required when marked as GST-registered.";
      } else if (cleanGstin && !isValidGstin(cleanGstin)) {
        errors.gstin =
          "Invalid 15-character GSTIN format (e.g. 27AABCU9603R1ZM).";
      }
    }
    return errors;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    if (evaluatedDraft.rows.length === 0) {
      setSubmitError("Your quote list is empty. Add plants or seeds first.");
      return;
    }
    if (evaluatedDraft.moqViolations > 0) {
      setSubmitError(
        "One or more items are below minimum lot quantity. Tap Snap to Min. before continuing."
      );
      return;
    }

    const clientErrs = validateClientFields();
    if (Object.keys(clientErrs).length > 0) {
      setFieldErrors(clientErrs);
      setSubmitError("Please check the highlighted fields below.");
      return;
    }
    setFieldErrors({});
    setSubmitting(true);

    const effectiveBuyerType: BuyerType = showGstBillingOptions
      ? buyerType
      : "orchardist";
    const effectiveOrgName = showGstBillingOptions
      ? organizationName.trim() || contactName.trim()
      : contactName.trim();
    const effectiveGstin = showGstBillingOptions
      ? normalizeGstin(gstin) || undefined
      : undefined;

    try {
      const response = await fetch("/api/proforma", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          buyerType: effectiveBuyerType,
          organizationName: effectiveOrgName,
          contactName: contactName.trim(),
          phone: normalizeIndianPhone(phone),
          gstin: effectiveGstin,
          isGstRegistered: showGstRequiredOption ? isGstRegistered : false,
          deliveryState,
          deliveryDistrict: deliveryDistrict.trim(),
          targetDispatchWindow,
          transportMode,
          items: evaluatedDraft.rows.map((row) => ({
            slug: row.cultivar.slug,
            cultivarId: row.cultivar.id,
            quantity: row.line.quantity,
            preferredBatchCode: row.batch?.batchCode,
          })),
        }),
      });

      const data = (await response.json()) as
        | ApiProformaSuccess
        | ApiProformaFailure;

      if (!response.ok || !data.ok) {
        const failure = data as ApiProformaFailure;
        setFieldErrors(failure.fieldErrors ?? {});
        const lineMsgs = Object.values(failure.lineErrors ?? {});
        setSubmitError(
          lineMsgs.length > 0
            ? `${failure.error} (${lineMsgs.join("; ")})`
            : failure.error || "Unable to generate instant price quote."
        );
        return;
      }

      setDraftCleared(false);
      setSubmittedResult(data);
    } catch {
      setSubmitError(
        "Network error while creating your quote. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-stone-50 text-stone-900 print:min-h-0 print:bg-white">
      <SiteHeader
        activeRoute="proforma"
        title="Instant Price Quote & Farm Delivery Booking"
        subtitle="3-Step Simple Nursery Quote"
      />

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-6 pb-28 sm:px-6 sm:py-8 print:max-w-none print:p-0">
        {/* 4-Step Overview Banner (hidden on print) */}
        <section
          aria-label="Simple Quote Steps"
          className="print:hidden rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5"
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-emerald-800">
                Fast Farmer &amp; Orchard Booking
              </p>
              <h2 className="text-base font-bold text-stone-900 sm:text-lg">
                Get Your Printable Price Quote &amp; WhatsApp Confirmation
              </h2>
            </div>
            <span className="rounded-md bg-stone-100 px-2.5 py-1 text-[11px] font-semibold text-stone-700">
              No GST Required for Farmers · Safe Nursery Truck Delivery
            </span>
          </div>

          <ol className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {PIPELINE_STAGES.map((stage) => {
              const isDone = stage.step < currentStage;
              const isActive = stage.step === currentStage;
              return (
                <li
                  key={stage.step}
                  className={`rounded-xl border px-3 py-2.5 text-xs transition ${
                    isActive
                      ? "border-emerald-700 bg-emerald-50 text-emerald-950"
                      : isDone
                        ? "border-emerald-200 bg-emerald-50/40 text-emerald-900"
                        : "border-stone-200 bg-stone-50 text-stone-600"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                        isActive
                          ? "bg-emerald-800 text-white"
                          : isDone
                            ? "bg-emerald-600 text-white"
                            : "bg-stone-300 text-stone-700"
                      }`}
                    >
                      {isDone ? "✓" : stage.step}
                    </span>
                    <span className="font-bold">{stage.title}</span>
                  </div>
                  <p className="mt-1 pl-7 text-[11px] opacity-85">
                    {stage.subtitle}
                  </p>
                </li>
              );
            })}
          </ol>
        </section>

        {submittedResult ? (
          <ProformaInvoiceView
            quote={submittedResult.quote}
            persisted={submittedResult.persisted}
            persistenceMode={submittedResult.persistenceMode}
            onEditNewQuote={() => setSubmittedResult(null)}
            onClearBoqDraft={() => {
              clearDraft();
              setDraftCleared(true);
            }}
            draftCleared={draftCleared}
          />
        ) : !hydrated ? (
          <div className="rounded-2xl border border-stone-200 bg-white p-8 text-center text-sm text-stone-500">
            Loading your selected plants…
          </div>
        ) : evaluatedDraft.rows.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-8 text-center">
            <h2 className="text-base font-bold text-stone-900">
              No Plants or Seeds Selected Yet
            </h2>
            <p className="mt-1 text-xs text-stone-600">
              Pehle apni pasand ke paudhe ya beej chunein — fir yahan turant
              price quote banayein.
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <Link
                href="/"
                className="inline-block rounded-xl bg-emerald-800 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-900"
              >
                Browse All Plants &amp; Seeds →
              </Link>
              <Link
                href="/?view=table#quick-boq-matrix"
                className="inline-block rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-xs font-semibold text-stone-700 hover:bg-stone-100"
              >
                Open Fast Price List
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Left Column: Selected Plants + Frictionless 3-Field Form */}
            <div className="min-w-0 space-y-6 lg:col-span-8">
              {/* Stage 1: Selected Plants */}
              <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 pb-3">
                  <div>
                    <h2 className="text-base font-bold text-stone-900">
                      1. Your Selected Plants &amp; Seeds (
                      {evaluatedDraft.rows.length})
                    </h2>
                    <p className="text-xs text-stone-500">
                      Bulk slab discounts are applied automatically on your
                      order.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {evaluatedDraft.moqViolations > 0 && (
                      <button
                        type="button"
                        onClick={handleSnapAllToMoq}
                        className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-700"
                      >
                        Fix Minimum Lots
                      </button>
                    )}
                    <Link
                      href="/?view=table#quick-boq-matrix"
                      className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-100"
                    >
                      Edit in Fast Price List
                    </Link>
                  </div>
                </div>

                <div className="mt-3 space-y-2.5">
                  {evaluatedDraft.rows.map(
                    ({ line, cultivar, pricing, batch }) => {
                      const unitWord = UNIT_PLAIN_LABELS[cultivar.unitLabel];
                      return (
                        <div
                          key={cultivar.slug}
                          className={`rounded-xl border p-3 text-xs ${
                            pricing.ok
                              ? "border-stone-200 bg-stone-50/70"
                              : "border-red-300 bg-red-50/60"
                          }`}
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="min-w-0">
                              <h3 className="font-bold text-stone-900">
                                {cultivar.name}
                              </h3>
                              <p className="mt-0.5 text-[11px] text-stone-600">
                                {batch
                                  ? `Ready ${batch.readyDate}`
                                  : "Fresh nursery lot"}
                              </p>
                            </div>

                            <div className="flex items-center gap-2">
                              <span className="font-bold text-stone-900 tabular-nums">
                                {formatNumber(line.quantity)} {unitWord}s
                              </span>
                              <button
                                type="button"
                                onClick={() => removeLine(cultivar.slug)}
                                className="rounded px-2 py-0.5 text-[11px] font-medium text-stone-500 hover:bg-stone-200"
                              >
                                Remove
                              </button>
                            </div>
                          </div>

                          {!pricing.ok ? (
                            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-red-700">
                              <span className="font-semibold">
                                Minimum {formatNumber(cultivar.moq)} {unitWord}s
                                required
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  setLineQuantity(cultivar.slug, cultivar.moq, {
                                    selectedBatchCode: batch?.batchCode,
                                  })
                                }
                                className="rounded bg-red-700 px-2.5 py-1 text-[11px] font-semibold text-white"
                              >
                                Set Min. {formatNumber(cultivar.moq)}
                              </button>
                            </div>
                          ) : (
                            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-stone-200/80 pt-2">
                              <span className="font-medium text-emerald-800">
                                {pricing.tierLabel} ·{" "}
                                {formatInr(pricing.unitPriceInr)}/{unitWord}
                              </span>
                              <span className="font-bold text-stone-900 tabular-nums">
                                {formatInr(pricing.subtotalInr)}
                              </span>
                            </div>
                          )}
                        </div>
                      );
                    }
                  )}
                </div>
              </section>

              {/* Stage 2: Frictionless 3-Field Farmer Checkout */}
              <form
                onSubmit={handleSubmit}
                noValidate
                className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-6"
              >
                <div className="border-b border-stone-200 pb-3">
                  <h2 className="text-base font-bold text-stone-900">
                    2. Where Should We Send Your Price Quote?
                  </h2>
                  <p className="text-xs text-stone-500">
                    Bas yeh 3 jaankari bharein — turant aapka quote aur WhatsApp
                    message tayyar ho jayega.
                  </p>
                </div>

                <div className="mt-4 space-y-4">
                  {/* Field 1: Full Name */}
                  <div>
                    <label
                      htmlFor="pf-contact"
                      className="block text-xs font-bold text-stone-800"
                    >
                      1. Full Name *
                    </label>
                    <p className="text-[11px] text-stone-500">
                      Apna poora naam likhein (e.g. Rajesh Patel)
                    </p>
                    <input
                      id="pf-contact"
                      type="text"
                      required
                      value={contactName}
                      onChange={(e) => setContactName(e.target.value)}
                      placeholder="e.g. Rajesh Deshmukh"
                      className="mt-1.5 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm text-stone-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                    />
                    {fieldErrors.contactName && (
                      <p className="mt-1 text-[11px] font-medium text-red-700">
                        {fieldErrors.contactName}
                      </p>
                    )}
                  </div>

                  {/* Field 2: Mobile / WhatsApp Number */}
                  <div>
                    <label
                      htmlFor="pf-phone"
                      className="block text-xs font-bold text-stone-800"
                    >
                      2. Mobile / WhatsApp Number *
                    </label>
                    <p className="text-[11px] text-stone-500">
                      Quote PDF aur live nursery video isi WhatsApp number par
                      milega
                    </p>
                    <input
                      id="pf-phone"
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="10-digit mobile number (e.g. 9876543210)"
                      className="mt-1.5 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm text-stone-900 tabular-nums focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                    />
                    {fieldErrors.phone && (
                      <p className="mt-1 text-[11px] font-medium text-red-700">
                        {fieldErrors.phone}
                      </p>
                    )}
                  </div>

                  {/* Field 3: Delivery State + District */}
                  <div>
                    <span className="block text-xs font-bold text-stone-800">
                      3. Delivery State &amp; District *
                    </span>
                    <p className="text-[11px] text-stone-500">
                      Aapka rajya aur jila chunein jahan paudhe bhejne hain
                    </p>
                    <div className="mt-1.5 grid gap-3 sm:grid-cols-2">
                      <div>
                        <label htmlFor="pf-state" className="sr-only">
                          Delivery State
                        </label>
                        <select
                          id="pf-state"
                          value={deliveryState}
                          onChange={(e) => setDeliveryState(e.target.value)}
                          className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-stone-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                        >
                          {INDIAN_STATES.map((stateName) => (
                            <option key={stateName} value={stateName}>
                              {stateName}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label htmlFor="pf-district" className="sr-only">
                          Delivery District
                        </label>
                        <input
                          id="pf-district"
                          type="text"
                          required
                          value={deliveryDistrict}
                          onChange={(e) => setDeliveryDistrict(e.target.value)}
                          placeholder="District / Taluka (e.g. Nashik)"
                          className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm text-stone-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                        />
                        {fieldErrors.deliveryDistrict && (
                          <p className="mt-1 text-[11px] font-medium text-red-700">
                            {fieldErrors.deliveryDistrict}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Optional GST / Subsidy / Firm Toggle */}
                  <div className="rounded-xl border border-stone-200 bg-stone-50/70 p-3.5">
                    <button
                      type="button"
                      onClick={() => setShowGstBillingOptions((v) => !v)}
                      aria-expanded={showGstBillingOptions}
                      className="flex w-full items-center justify-between text-left text-xs font-bold text-emerald-900 hover:text-emerald-700"
                    >
                      <span>
                        + Need a GST Invoice or Subsidy Bill? (Optional)
                      </span>
                      <span className="rounded-md border border-emerald-200 bg-white px-2 py-0.5 text-[11px]">
                        {showGstBillingOptions ? "Hide" : "Open"}
                      </span>
                    </button>
                    <p className="mt-0.5 text-[11px] text-stone-500">
                      FPO, Nursery Dealer, Govt. Tender ya bank subsidy ke liye
                      yahan firm &amp; GSTIN daal sakte hain.
                    </p>

                    {showGstBillingOptions && (
                      <div className="mt-4 space-y-4 border-t border-stone-200 pt-4">
                        {/* Buyer Category */}
                        <div>
                          <span className="block text-xs font-semibold text-stone-700">
                            Buyer Category
                          </span>
                          <div className="mt-1.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                            {BUYER_TYPES.map((type) => (
                              <button
                                key={type}
                                type="button"
                                onClick={() => setBuyerType(type)}
                                className={`rounded-xl border px-3 py-2 text-left text-xs font-semibold transition ${
                                  buyerType === type
                                    ? "border-emerald-800 bg-emerald-50 text-emerald-950 ring-1 ring-emerald-800"
                                    : "border-stone-300 bg-white text-stone-700 hover:bg-stone-50"
                                }`}
                              >
                                {BUYER_TYPE_LABELS[type]}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                          <div>
                            <label
                              htmlFor="pf-org"
                              className="block text-xs font-semibold text-stone-700"
                            >
                              Organization / Farm / FPO Name (Optional)
                            </label>
                            <p className="text-[11px] text-stone-500">
                              Khaali chhodne par aapka naam bill par aayega
                            </p>
                            <input
                              id="pf-org"
                              type="text"
                              value={organizationName}
                              onChange={(e) =>
                                setOrganizationName(e.target.value)
                              }
                              placeholder="e.g. Sahyadri Orchardists FPO"
                              className="mt-1 w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                            />
                            {fieldErrors.organizationName && (
                              <p className="mt-1 text-[11px] font-medium text-red-700">
                                {fieldErrors.organizationName}
                              </p>
                            )}
                          </div>

                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <label
                                htmlFor="pf-gstin"
                                className="block text-xs font-semibold text-stone-700"
                              >
                                GSTIN{" "}
                                {showGstRequiredOption && isGstRegistered
                                  ? "*"
                                  : "(Optional)"}
                              </label>
                              {gstHint && (
                                <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-900">
                                  State: {gstHint}
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-stone-500">
                              15-digit GSTIN (agar GST bill chahiye toh)
                            </p>
                            <input
                              id="pf-gstin"
                              type="text"
                              maxLength={15}
                              value={gstin}
                              onChange={(e) =>
                                setGstin(e.target.value.toUpperCase())
                              }
                              placeholder="e.g. 27AABCU9603R1ZM"
                              className="mt-1 w-full rounded-xl border border-stone-300 bg-white px-3 py-2 font-mono text-sm uppercase text-stone-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                            />
                            {showGstRequiredOption && (
                              <label className="mt-1.5 flex items-center gap-2 text-[11px] text-stone-700">
                                <input
                                  type="checkbox"
                                  checked={isGstRegistered}
                                  onChange={(e) =>
                                    setIsGstRegistered(e.target.checked)
                                  }
                                  className="rounded border-stone-300 text-emerald-800 focus:ring-emerald-700"
                                />
                                Entity is GST-registered (requires valid
                                15-char GSTIN)
                              </label>
                            )}
                            {fieldErrors.gstin && (
                              <p className="mt-1 text-[11px] font-medium text-red-700">
                                {fieldErrors.gstin}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                          <div>
                            <label
                              htmlFor="pf-window"
                              className="block text-xs font-semibold text-stone-700"
                            >
                              When Do You Want Delivery?
                            </label>
                            <select
                              id="pf-window"
                              value={targetDispatchWindow}
                              onChange={(e) =>
                                setTargetDispatchWindow(e.target.value)
                              }
                              className="mt-1 w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                            >
                              {DISPATCH_WINDOWS.map((win) => (
                                <option key={win} value={win}>
                                  {win}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <span className="block text-xs font-semibold text-stone-700">
                              Delivery Preference
                            </span>
                            <div className="mt-1 grid grid-cols-1 gap-1.5">
                              {TRANSPORT_MODES.map((mode) => (
                                <label
                                  key={mode}
                                  className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium ${
                                    transportMode === mode
                                      ? "border-emerald-700 bg-emerald-50 text-emerald-950"
                                      : "border-stone-300 bg-white text-stone-700"
                                  }`}
                                >
                                  <input
                                    type="radio"
                                    name="transportMode"
                                    value={mode}
                                    checked={transportMode === mode}
                                    onChange={() => setTransportMode(mode)}
                                    className="text-emerald-800 focus:ring-emerald-700"
                                  />
                                  {PLAIN_TRANSPORT_LABELS[mode]}
                                </label>
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {submitError && (
                    <div className="rounded-xl border border-red-300 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800">
                      {submitError}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={
                      submitting || evaluatedDraft.moqViolations > 0
                    }
                    className="w-full rounded-xl bg-emerald-800 px-5 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-900 disabled:cursor-not-allowed disabled:bg-stone-300 disabled:text-stone-500"
                  >
                    {submitting
                      ? "Creating Your Instant Price Quote…"
                      : evaluatedDraft.moqViolations > 0
                        ? "Fix Minimum Lots Above to Continue"
                        : "Get Instant Price Quote →"}
                  </button>
                </div>
              </form>
            </div>

            {/* Right Column: Sticky Plain-Language Truck & Total Summary */}
            <aside className="lg:col-span-4">
              <div className="sticky top-4 space-y-4 rounded-2xl border border-stone-200 bg-stone-900 p-4 text-stone-100 shadow-md sm:p-5">
                <div className="border-b border-stone-700 pb-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
                    Your Quote Summary
                  </p>
                  <h2 className="text-base font-bold text-white">
                    {formatNumber(evaluatedDraft.totalUnits)} Total Units
                  </h2>
                </div>

                <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/40 p-3">
                  <p className="text-xs font-bold text-emerald-300">
                    {getPlainTruckDeliveryText(evaluatedDraft.truckload)}
                  </p>
                  <p className="mt-1 text-[11px] text-stone-300">
                    Plants are packed on multi-shelf nursery racks so branches
                    stay safe during road transport.
                  </p>
                </div>

                <dl className="space-y-2 border-t border-stone-700 pt-3 text-xs">
                  <div className="flex justify-between">
                    <dt className="text-stone-400">Plant Total (Ex-Nursery)</dt>
                    <dd className="font-semibold text-white tabular-nums">
                      {formatInr(evaluatedDraft.subtotalInr)}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-stone-400">GST</dt>
                    <dd className="font-semibold text-stone-200 tabular-nums">
                      {formatInr(evaluatedDraft.gstInr)}
                    </dd>
                  </div>
                  {evaluatedDraft.totalSavingsInr > 0 && (
                    <div className="flex justify-between text-emerald-300">
                      <dt>Bulk Quantity Savings</dt>
                      <dd className="font-semibold tabular-nums">
                        -{formatInr(evaluatedDraft.totalSavingsInr)}
                      </dd>
                    </div>
                  )}
                  <div className="flex justify-between border-t border-stone-700 pt-2 text-sm font-bold text-white">
                    <dt>Estimated Total</dt>
                    <dd className="tabular-nums">
                      {formatInr(evaluatedDraft.grandTotalInr)}
                    </dd>
                  </div>
                </dl>
              </div>
            </aside>
          </div>
        )}
      </main>

      <SiteFooter />
    </div>
  );
}
