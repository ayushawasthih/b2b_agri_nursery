"use client";

import Link from "next/link";
import { useMemo, useState, type FormEvent } from "react";
import { useBoqDraft } from "@/components/boq/useBoqDraft";
import { SiteFooter, SiteHeader } from "@/components/layout/SiteShell";
import { calculateSlabPricing, calculateTruckload } from "@/lib/calc";
import type { TruckLoadItem } from "@/lib/calc/types";
import type { CatalogCultivar } from "@/lib/catalog-types";
import {
  POLYBAG_SPEC_LABELS,
  formatInr,
  formatNumber,
} from "@/lib/format";
import {
  BUYER_TYPES,
  BUYER_TYPE_LABELS,
  DISPATCH_WINDOWS,
  INDIAN_STATES,
  TRANSPORT_MODES,
  TRANSPORT_MODE_LABELS,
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

const PIPELINE_STAGES = [
  {
    step: 1,
    title: "BOQ & Batch Allocation",
    subtitle: "MOQ-enforced SKUs & polyhouse lots",
  },
  {
    step: 2,
    title: "Buyer & GST/FPO Details",
    subtitle: "Consignee, GSTIN & delivery zone",
  },
  {
    step: 3,
    title: "Proforma & Booking Token",
    subtitle: "Server-verified A4 quote & WhatsApp",
  },
  {
    step: 4,
    title: "Hardening & Multi-Deck Dispatch",
    subtitle: "25% lock → shade-net sign-off → truck",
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

  // Form state
  const [buyerType, setBuyerType] = useState<BuyerType>("orchardist");
  const [organizationName, setOrganizationName] = useState("");
  const [contactName, setContactName] = useState("");
  const [phone, setPhone] = useState("");
  const [isGstRegistered, setIsGstRegistered] = useState(false);
  const [gstin, setGstin] = useState("");
  const [deliveryState, setDeliveryState] = useState<string>("Maharashtra");
  const [deliveryDistrict, setDeliveryDistrict] = useState("");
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
    buyerType === "fpo" ||
    buyerType === "sub-nursery" ||
    buyerType === "tender";

  const currentStage = submittedResult
    ? 3
    : evaluatedDraft.rows.length > 0 && evaluatedDraft.moqViolations === 0
      ? 2
      : 1;

  const validateClientFields = (): Record<string, string> => {
    const errors: Record<string, string> = {};
    if (organizationName.trim().length < 2) {
      errors.organizationName =
        "Enter orchard, FPO, sub-nursery, or department name.";
    }
    if (contactName.trim().length < 2) {
      errors.contactName = "Enter contact person name.";
    }
    if (!isValidIndianPhone(phone)) {
      errors.phone =
        "Enter a valid 10-digit Indian mobile number (starts with 6–9).";
    }
    const cleanGstin = normalizeGstin(gstin);
    if (showGstRequiredOption && isGstRegistered && !cleanGstin) {
      errors.gstin =
        "GSTIN is required when marked as GST-registered.";
    } else if (cleanGstin && !isValidGstin(cleanGstin)) {
      errors.gstin =
        "Invalid 15-character GSTIN format (e.g. 27AABCU9603R1ZM).";
    }
    if (deliveryDistrict.trim().length < 2) {
      errors.deliveryDistrict = "Enter delivery district / taluka.";
    }
    return errors;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    if (evaluatedDraft.rows.length === 0) {
      setSubmitError("Your BOQ draft is empty. Add wholesale SKUs first.");
      return;
    }
    if (evaluatedDraft.moqViolations > 0) {
      setSubmitError(
        "One or more lines are below MOQ. Snap all lines to MOQ before generating a Proforma."
      );
      return;
    }

    const clientErrs = validateClientFields();
    if (Object.keys(clientErrs).length > 0) {
      setFieldErrors(clientErrs);
      setSubmitError("Please fix the highlighted buyer details below.");
      return;
    }
    setFieldErrors({});
    setSubmitting(true);

    try {
      const response = await fetch("/api/proforma", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          buyerType,
          organizationName: organizationName.trim(),
          contactName: contactName.trim(),
          phone: normalizeIndianPhone(phone),
          gstin: normalizeGstin(gstin) || undefined,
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
            : failure.error || "Unable to generate proforma quote."
        );
        return;
      }

      setDraftCleared(false);
      setSubmittedResult(data);
    } catch {
      setSubmitError(
        "Network error while generating proforma quote. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-stone-50 text-stone-900 print:min-h-0 print:bg-white">
      <SiteHeader
        activeRoute="proforma"
        title="Proforma Quotation & Multi-Deck Booking Desk"
        subtitle="4-Stage B2B Dispatch Pipeline"
      />

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-6 pb-28 sm:px-6 sm:py-8 print:max-w-none print:p-0">
        {/* 4-Stage Pipeline Banner (hidden on print) */}
        <section
          aria-label="4-Stage B2B Dispatch Pipeline"
          className="print:hidden rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5"
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-emerald-800">
                4-Stage B2B Dispatch Pipeline
              </p>
              <h2 className="text-base font-bold text-stone-900 sm:text-lg">
                Verify MOQs, Consignee GSTIN &amp; Generate Printable Proforma
              </h2>
            </div>
            <span className="rounded-md bg-stone-100 px-2.5 py-1 text-[11px] font-semibold text-stone-700">
              No Courier COD · 25% Batch-Lock Token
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
            Loading your saved BOQ draft…
          </div>
        ) : evaluatedDraft.rows.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-8 text-center">
            <h2 className="text-base font-bold text-stone-900">
              No Wholesale Lots in Your BOQ Draft
            </h2>
            <p className="mt-1 text-xs text-stone-600">
              Add MOQ-compliant grafted saplings, plug trays, or bulk seeds from
              the catalog or Quick-BOQ Matrix first.
            </p>
            <Link
              href="/#quick-boq-matrix"
              className="mt-4 inline-block rounded-xl bg-emerald-800 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-900"
            >
              Go to Quick-BOQ Matrix →
            </Link>
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Left Column: Stage 1 Review + Stage 2 Buyer Form */}
            <div className="min-w-0 space-y-6 lg:col-span-8">
              {/* Stage 1: BOQ & Batch Allocation */}
              <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 pb-3">
                  <div>
                    <h2 className="text-base font-bold text-stone-900">
                      1. BOQ &amp; Batch Allocation ({evaluatedDraft.rows.length}{" "}
                      SKUs)
                    </h2>
                    <p className="text-xs text-stone-500">
                      Prices are re-verified server-side against canonical
                      wholesale slabs.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {evaluatedDraft.moqViolations > 0 && (
                      <button
                        type="button"
                        onClick={handleSnapAllToMoq}
                        className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-700"
                      >
                        Snap All Lines to MOQ
                      </button>
                    )}
                    <Link
                      href="/#quick-boq-matrix"
                      className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-100"
                    >
                      Edit in Matrix
                    </Link>
                  </div>
                </div>

                <div className="mt-3 space-y-2.5">
                  {evaluatedDraft.rows.map(({ line, cultivar, pricing, batch }) => (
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
                            {POLYBAG_SPEC_LABELS[cultivar.polybagSize]} · Batch{" "}
                            <span className="font-mono font-semibold text-stone-800">
                              {batch?.batchCode ?? "ON-DEMAND"}
                            </span>{" "}
                            {batch ? `(Ready ${batch.readyDate})` : ""}
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <span className="font-bold text-stone-900 tabular-nums">
                            {formatNumber(line.quantity)} {cultivar.unitLabel}s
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
                            BELOW_MOQ: {pricing.message}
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
                            Snap to {formatNumber(cultivar.moq)}
                          </button>
                        </div>
                      ) : (
                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-stone-200/80 pt-2">
                          <span className="font-medium text-emerald-800">
                            {pricing.tierLabel} · {formatInr(pricing.unitPriceInr)}
                            /{cultivar.unitLabel}
                          </span>
                          <span className="font-bold text-stone-900 tabular-nums">
                            {formatInr(pricing.subtotalInr)}
                          </span>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </section>

              {/* Stage 2: Buyer & GST/FPO Details Form */}
              <form
                onSubmit={handleSubmit}
                noValidate
                className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-6"
              >
                <div className="border-b border-stone-200 pb-3">
                  <h2 className="text-base font-bold text-stone-900">
                    2. Buyer &amp; GST / FPO Consignee Details
                  </h2>
                  <p className="text-xs text-stone-500">
                    Required to issue an official GST Proforma Invoice and lock
                    your polyhouse batch allocation.
                  </p>
                </div>

                <div className="mt-4 space-y-4">
                  {/* Buyer Classification */}
                  <div>
                    <span className="block text-xs font-semibold text-stone-700">
                      Buyer Classification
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
                        Organization / Orchard / FPO Name *
                      </label>
                      <input
                        id="pf-org"
                        type="text"
                        required
                        value={organizationName}
                        onChange={(e) => setOrganizationName(e.target.value)}
                        placeholder="e.g. Sahyadri Orchardists FPO"
                        className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm text-stone-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                      />
                      {fieldErrors.organizationName && (
                        <p className="mt-1 text-[11px] font-medium text-red-700">
                          {fieldErrors.organizationName}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="pf-contact"
                        className="block text-xs font-semibold text-stone-700"
                      >
                        Authorized Contact Person *
                      </label>
                      <input
                        id="pf-contact"
                        type="text"
                        required
                        value={contactName}
                        onChange={(e) => setContactName(e.target.value)}
                        placeholder="e.g. Rajesh Deshmukh"
                        className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm text-stone-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                      />
                      {fieldErrors.contactName && (
                        <p className="mt-1 text-[11px] font-medium text-red-700">
                          {fieldErrors.contactName}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="pf-phone"
                        className="block text-xs font-semibold text-stone-700"
                      >
                        WhatsApp / Mobile Number (India) *
                      </label>
                      <input
                        id="pf-phone"
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="9876543210 or +91 9876543210"
                        className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm text-stone-900 tabular-nums focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                      />
                      {fieldErrors.phone && (
                        <p className="mt-1 text-[11px] font-medium text-red-700">
                          {fieldErrors.phone}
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
                      <input
                        id="pf-gstin"
                        type="text"
                        maxLength={15}
                        value={gstin}
                        onChange={(e) => setGstin(e.target.value.toUpperCase())}
                        placeholder="e.g. 27AABCU9603R1ZM"
                        className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 font-mono text-sm uppercase text-stone-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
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
                          Entity is GST-registered (enforces valid 15-char GSTIN)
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
                        htmlFor="pf-state"
                        className="block text-xs font-semibold text-stone-700"
                      >
                        Delivery State *
                      </label>
                      <select
                        id="pf-state"
                        value={deliveryState}
                        onChange={(e) => setDeliveryState(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                      >
                        {INDIAN_STATES.map((stateName) => (
                          <option key={stateName} value={stateName}>
                            {stateName}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="pf-district"
                        className="block text-xs font-semibold text-stone-700"
                      >
                        Delivery District / Taluka *
                      </label>
                      <input
                        id="pf-district"
                        type="text"
                        required
                        value={deliveryDistrict}
                        onChange={(e) => setDeliveryDistrict(e.target.value)}
                        placeholder="e.g. Nashik / Niphad"
                        className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm text-stone-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                      />
                      {fieldErrors.deliveryDistrict && (
                        <p className="mt-1 text-[11px] font-medium text-red-700">
                          {fieldErrors.deliveryDistrict}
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
                        Target Dispatch Window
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
                        Transport Mode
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
                            {TRANSPORT_MODE_LABELS[mode]}
                          </label>
                        ))}
                      </div>
                    </div>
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
                    className="w-full rounded-xl bg-emerald-800 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-emerald-900 disabled:cursor-not-allowed disabled:bg-stone-300 disabled:text-stone-500"
                  >
                    {submitting
                      ? "Re-Validating Slabs & Generating Proforma…"
                      : evaluatedDraft.moqViolations > 0
                        ? "Resolve MOQ Shortfalls to Generate Proforma"
                        : "Generate Official GST Proforma Quote →"}
                  </button>
                </div>
              </form>
            </div>

            {/* Right Column: Sticky Freight & Financial Preview */}
            <aside className="lg:col-span-4">
              <div className="sticky top-4 space-y-4 rounded-2xl border border-stone-200 bg-stone-900 p-4 text-stone-100 shadow-md sm:p-5">
                <div className="border-b border-stone-700 pb-3">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
                    Dispatch &amp; Quote Summary
                  </p>
                  <h2 className="text-base font-bold text-white">
                    {formatNumber(evaluatedDraft.totalUnits)} Wholesale Units
                  </h2>
                </div>

                <div className="space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-stone-400">14ft Eicher Fit</span>
                    <span className="font-semibold text-white tabular-nums">
                      {evaluatedDraft.truckload.eicher14ft.utilizationPct}% (
                      {evaluatedDraft.truckload.eicher14ft.trucksRequired} truck
                      {evaluatedDraft.truckload.eicher14ft.trucksRequired === 1
                        ? ""
                        : "s"}
                      )
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-stone-400">22ft Multi-Deck Fit</span>
                    <span className="font-semibold text-white tabular-nums">
                      {evaluatedDraft.truckload.multiDeck22ft.utilizationPct}% (
                      {evaluatedDraft.truckload.multiDeck22ft.trucksRequired}{" "}
                      truck
                      {evaluatedDraft.truckload.multiDeck22ft
                        .trucksRequired === 1
                        ? ""
                        : "s"}
                      )
                    </span>
                  </div>
                  <p className="rounded-lg bg-stone-800 px-3 py-2 text-[11px] text-stone-200">
                    {evaluatedDraft.truckload.recommendationReason}
                  </p>
                </div>

                <dl className="space-y-2 border-t border-stone-700 pt-3 text-xs">
                  <div className="flex justify-between">
                    <dt className="text-stone-400">Subtotal (Ex-Nursery)</dt>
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
                      <dt>Slab Savings</dt>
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
