"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import type { DistributorContractRow } from "@/app/api/distributor-access/route";
import { useBoqDraft } from "@/components/boq/useBoqDraft";
import type { CatalogCultivar } from "@/lib/catalog-types";
import {
  CATEGORY_SHORT_LABELS,
  POLYBAG_SPEC_LABELS,
  formatInr,
  formatNumber,
} from "@/lib/format";

const DISTRIBUTOR_SESSION_KEY = "htn_distributor_unlocked_v1";

interface DistributorUnlockPayload {
  unlocked: true;
  distributorTierCode: string;
  verifiedEntity: {
    organizationName: string;
    contactName: string;
    phone: string;
    regType: string;
    regNumber: string;
    seasonalVolumeUnits: number;
  };
  advanceBookingTerms: string;
  rateMatrix: DistributorContractRow[];
}

interface ContractPortalClientProps {
  cultivars: readonly CatalogCultivar[];
  pinRequired: boolean;
}

const LEAD_TIME_SCHEDULES = [
  {
    program: "Grafted Vegetable & Cucurbit Plug-Trays",
    leadTime: "60–90 Days",
    minLot: "500+ Pro-Trays (49,000+ plugs)",
    advanceTerm: "30% Booking Advance at Sowing",
    notes: "Custom rootstock/scion combinations raised in thrips-proof polyhouses.",
  },
  {
    program: "Mother-Block Fruit Grafts (Mango / Guava / Citrus)",
    leadTime: "4–6 Months",
    minLot: "10,000+ Grafted Saplings",
    advanceTerm: "30% Advance · 70% Pre-Dispatch",
    notes: "Dedicated rootstock sowing, softwood/veneer grafting & 30–45d hardening.",
  },
  {
    program: "Tissue-Culture Hardened Banana (G9) & Bulk Seed Lots",
    leadTime: "45–75 Days",
    minLot: "20,000+ Plants / 500+ kg Seed",
    advanceTerm: "30% Advance · Batch Tag Allocation",
    notes: "DBT-indexed lab batches with secondary shade-net acclimatization.",
  },
] as const;

export function ContractPortalClient({
  cultivars,
  pinRequired,
}: ContractPortalClientProps) {
  const router = useRouter();
  const { pushCalculatedQuantity } = useBoqDraft();

  const [organizationName, setOrganizationName] = useState("");
  const [contactName, setContactName] = useState("");
  const [phone, setPhone] = useState("");
  const [regType, setRegType] = useState<"gstin" | "nursery-reg" | "fpo-cin">(
    "gstin"
  );
  const [regNumber, setRegNumber] = useState("");
  const [seasonalVolumeUnits, setSeasonalVolumeUnits] = useState("15000");
  const [accessPin, setAccessPin] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [unlockedData, setUnlockedData] =
    useState<DistributorUnlockPayload | null>(null);

  useEffect(() => {
    try {
      const saved = window.sessionStorage.getItem(DISTRIBUTOR_SESSION_KEY);
      if (!saved) return;
      const parsed = JSON.parse(saved) as DistributorUnlockPayload;
      if (parsed?.unlocked && Array.isArray(parsed.rateMatrix)) {
        setUnlockedData(parsed);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setFieldErrors({});
    setSubmitting(true);

    try {
      const res = await fetch("/api/distributor-access", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organizationName,
          contactName,
          phone,
          regType,
          regNumber,
          seasonalVolumeUnits: Number(seasonalVolumeUnits),
          accessPin: accessPin || undefined,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.ok) {
        setError(data.error || "Unable to verify distributor credentials.");
        setFieldErrors(data.fieldErrors ?? {});
        return;
      }

      setUnlockedData(data as DistributorUnlockPayload);
      try {
        window.sessionStorage.setItem(
          DISTRIBUTOR_SESSION_KEY,
          JSON.stringify(data)
        );
      } catch {
        // ignore storage errors
      }
    } catch {
      setError("Network error while verifying distributor access.");
    } finally {
      setSubmitting(false);
    }
  };

  const handlePushContractLot = (row: DistributorContractRow) => {
    const cultivar = cultivars.find((c) => c.slug === row.slug);
    if (!cultivar) return;
    pushCalculatedQuantity(
      cultivar,
      row.contractMinQty,
      `Contract Tier (${unlockedData?.distributorTierCode ?? "DIST"})`
    );
    router.push("/proforma");
  };

  const handleLockPortal = () => {
    setUnlockedData(null);
    try {
      window.sessionStorage.removeItem(DISTRIBUTOR_SESSION_KEY);
    } catch {
      // ignore
    }
  };

  const configuredWa = (
    process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ??
    process.env.NEXT_PUBLIC_DISPATCH_WHATSAPP ??
    ""
  ).replace(/\D/g, "");
  const whatsappNumber =
    configuredWa.length >= 10 ? configuredWa : "919800000000";

  const whatsappContractUrl = unlockedData
    ? `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(
        `CONTRACT GRAFTING INQUIRY\nTier Code: ${unlockedData.distributorTierCode}\nEntity: ${unlockedData.verifiedEntity.organizationName} (${unlockedData.verifiedEntity.regNumber})\nContact: ${unlockedData.verifiedEntity.contactName} (+91 ${unlockedData.verifiedEntity.phone})\nSeasonal Commitment: ${formatNumber(unlockedData.verifiedEntity.seasonalVolumeUnits)} units`
      )}`
    : "#";

  return (
    <div className="space-y-8">
      {/* Public Lead-Time & Contract Terms */}
      <section className="grid gap-4 md:grid-cols-3">
        {LEAD_TIME_SCHEDULES.map((item) => (
          <div
            key={item.program}
            className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm"
          >
            <span className="inline-block rounded-md bg-emerald-900 px-2.5 py-0.5 text-[11px] font-bold text-white">
              Lead Time: {item.leadTime}
            </span>
            <h2 className="mt-2.5 text-base font-bold text-stone-900">
              {item.program}
            </h2>
            <p className="mt-1.5 text-xs text-stone-600">{item.notes}</p>
            <dl className="mt-3 space-y-1 border-t border-stone-200 pt-3 text-xs">
              <div className="flex justify-between gap-2">
                <dt className="text-stone-500">Min Contract Lot</dt>
                <dd className="font-semibold text-stone-900">{item.minLot}</dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt className="text-stone-500">Booking Terms</dt>
                <dd className="font-semibold text-emerald-800">
                  {item.advanceTerm}
                </dd>
              </div>
            </dl>
          </div>
        ))}
      </section>

      {/* Gated Portal */}
      {!unlockedData ? (
        <section className="rounded-2xl border border-emerald-900/15 bg-white p-4 shadow-sm sm:p-6">
          <div className="border-b border-stone-200 pb-4">
            <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-amber-900">
              Trade-Gated Margin Matrix · Sub-Nurseries &amp; FPOs Only
            </span>
            <h2 className="mt-1.5 text-lg font-bold text-stone-900 sm:text-xl">
              Unlock Ex-Polyhouse Distributor &amp; Advance-Contract Rates
            </h2>
            <p className="mt-0.5 text-xs text-stone-600">
              Distributor contract margins are hidden from public retail view.
              Verify your GSTIN, Nursery Registration, or FPO CIN to reveal
              contract pricing.
            </p>
          </div>

          <form
            onSubmit={handleSubmit}
            noValidate
            className="mt-5 grid gap-4 sm:grid-cols-2"
          >
            <div>
              <label
                htmlFor="dist-org"
                className="block text-xs font-semibold text-stone-700"
              >
                Sub-Nursery / FPO / Estate Name *
              </label>
              <input
                id="dist-org"
                type="text"
                required
                value={organizationName}
                onChange={(e) => setOrganizationName(e.target.value)}
                placeholder="e.g. Krishi Vikas Agro Nursery"
                className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
              />
              {fieldErrors.organizationName && (
                <p className="mt-1 text-[11px] font-medium text-red-700">
                  {fieldErrors.organizationName}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="dist-contact"
                className="block text-xs font-semibold text-stone-700"
              >
                Proprietor / Director Name *
              </label>
              <input
                id="dist-contact"
                type="text"
                required
                value={contactName}
                onChange={(e) => setContactName(e.target.value)}
                placeholder="e.g. Mahesh Kulkarni"
                className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
              />
              {fieldErrors.contactName && (
                <p className="mt-1 text-[11px] font-medium text-red-700">
                  {fieldErrors.contactName}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="dist-phone"
                className="block text-xs font-semibold text-stone-700"
              >
                Mobile / WhatsApp Number *
              </label>
              <input
                id="dist-phone"
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="9876543210"
                className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm tabular-nums"
              />
              {fieldErrors.phone && (
                <p className="mt-1 text-[11px] font-medium text-red-700">
                  {fieldErrors.phone}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="dist-vol"
                className="block text-xs font-semibold text-stone-700"
              >
                Target Seasonal Volume (min 5,000 units) *
              </label>
              <input
                id="dist-vol"
                type="number"
                min={5000}
                step={1000}
                value={seasonalVolumeUnits}
                onChange={(e) => setSeasonalVolumeUnits(e.target.value)}
                className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm font-semibold tabular-nums"
              />
              {fieldErrors.seasonalVolumeUnits && (
                <p className="mt-1 text-[11px] font-medium text-red-700">
                  {fieldErrors.seasonalVolumeUnits}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="dist-regtype"
                className="block text-xs font-semibold text-stone-700"
              >
                Registration Type *
              </label>
              <select
                id="dist-regtype"
                value={regType}
                onChange={(e) =>
                  setRegType(
                    e.target.value as "gstin" | "nursery-reg" | "fpo-cin"
                  )
                }
                className="mt-1 w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm"
              >
                <option value="gstin">15-Char GSTIN</option>
                <option value="nursery-reg">
                  State Horticulture Nursery Reg. No.
                </option>
                <option value="fpo-cin">FPO / Co-op CIN Number</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="dist-regno"
                className="block text-xs font-semibold text-stone-700"
              >
                Registration / GSTIN Number *
              </label>
              <input
                id="dist-regno"
                type="text"
                required
                value={regNumber}
                onChange={(e) => setRegNumber(e.target.value.toUpperCase())}
                placeholder={
                  regType === "gstin"
                    ? "27AABCU9603R1ZM"
                    : "MH-NUR-2024-8841"
                }
                className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 font-mono text-sm uppercase"
              />
              {fieldErrors.regNumber && (
                <p className="mt-1 text-[11px] font-medium text-red-700">
                  {fieldErrors.regNumber}
                </p>
              )}
            </div>

            {pinRequired && (
              <div className="sm:col-span-2">
                <label
                  htmlFor="dist-pin"
                  className="block text-xs font-semibold text-stone-700"
                >
                  Partner Distributor PIN *
                </label>
                <input
                  id="dist-pin"
                  type="password"
                  required
                  value={accessPin}
                  onChange={(e) => setAccessPin(e.target.value)}
                  placeholder="Enter partner PIN"
                  className="mt-1 w-full max-w-xs rounded-xl border border-stone-300 px-3 py-2 text-sm"
                />
                {fieldErrors.accessPin && (
                  <p className="mt-1 text-[11px] font-medium text-red-700">
                    {fieldErrors.accessPin}
                  </p>
                )}
              </div>
            )}

            {error && (
              <div className="sm:col-span-2 rounded-xl border border-red-300 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800">
                {error}
              </div>
            )}

            <div className="sm:col-span-2">
              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-xl bg-emerald-800 px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-emerald-900 disabled:bg-stone-300 sm:w-auto"
              >
                {submitting
                  ? "Verifying B2B Credentials…"
                  : "Unlock Ex-Polyhouse Contract Rate Matrix →"}
              </button>
            </div>
          </form>
        </section>
      ) : (
        <section className="space-y-4 rounded-2xl border border-emerald-300 bg-white p-4 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-stone-200 pb-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-emerald-800 px-2.5 py-0.5 text-[11px] font-bold text-white">
                  UNLOCKED · {unlockedData.distributorTierCode}
                </span>
                <span className="text-xs font-semibold text-emerald-900">
                  {unlockedData.advanceBookingTerms}
                </span>
              </div>
              <h2 className="mt-1.5 text-lg font-bold text-stone-900">
                Ex-Polyhouse Distributor &amp; Advance-Contract Rate Matrix
              </h2>
              <p className="text-xs text-stone-600">
                Verified for{" "}
                <strong>{unlockedData.verifiedEntity.organizationName}</strong>{" "}
                ({unlockedData.verifiedEntity.regNumber})
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <a
                href={whatsappContractUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-800"
              >
                WhatsApp Contract Desk →
              </a>
              <button
                type="button"
                onClick={handleLockPortal}
                className="rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-100"
              >
                Lock / Switch Entity
              </button>
            </div>
          </div>

          {/* Mobile Cards (< md) */}
          <div className="space-y-2.5 md:hidden">
            {unlockedData.rateMatrix.map((row) => (
              <div
                key={row.slug}
                className="rounded-xl border border-stone-200 bg-stone-50/70 p-3.5 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-bold uppercase text-emerald-800">
                      {CATEGORY_SHORT_LABELS[row.category]} · Save{" "}
                      {row.marginVsSpotPct}%
                    </span>
                    <h3 className="font-bold text-stone-900">{row.name}</h3>
                    <p className="text-[11px] text-stone-500">
                      {row.leadTimeWindow}
                    </p>
                  </div>
                  <span className="font-extrabold text-emerald-800 tabular-nums">
                    {formatInr(row.contractPriceInr)}/{row.unitLabel}
                  </span>
                </div>

                <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-stone-200 pt-2">
                  <span className="text-[11px] text-stone-600 tabular-nums">
                    Contract Min: {formatNumber(row.contractMinQty)}{" "}
                    {row.unitLabel}s
                  </span>
                  <button
                    type="button"
                    onClick={() => handlePushContractLot(row)}
                    className="rounded-lg bg-emerald-800 px-3 py-1.5 text-[11px] font-semibold text-white"
                  >
                    Push to Proforma →
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Desktop Matrix (md+) */}
          <div className="hidden overflow-x-auto rounded-xl border border-stone-200 md:block">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="bg-stone-100 text-[11px] font-bold uppercase text-stone-600">
                <tr>
                  <th className="px-3.5 py-2.5">Cultivar &amp; Pack</th>
                  <th className="px-3.5 py-2.5">Lead Time</th>
                  <th className="px-3.5 py-2.5 text-right">Spot MOQ Rate</th>
                  <th className="px-3.5 py-2.5 text-right">Contract Min</th>
                  <th className="px-3.5 py-2.5 text-right">
                    Ex-Polyhouse Contract Rate
                  </th>
                  <th className="px-3.5 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200">
                {unlockedData.rateMatrix.map((row) => (
                  <tr key={row.slug} className="hover:bg-stone-50">
                    <td className="px-3.5 py-3">
                      <p className="font-semibold text-stone-900">{row.name}</p>
                      <p className="text-[11px] text-stone-500">
                        {POLYBAG_SPEC_LABELS[row.polybagSize]}
                      </p>
                    </td>
                    <td className="px-3.5 py-3 text-stone-600">
                      {row.leadTimeWindow}
                    </td>
                    <td className="px-3.5 py-3 text-right text-stone-500 line-through tabular-nums">
                      {formatInr(row.spotMoqPriceInr)}
                    </td>
                    <td className="px-3.5 py-3 text-right font-semibold text-stone-800 tabular-nums">
                      {formatNumber(row.contractMinQty)} {row.unitLabel}s
                    </td>
                    <td className="px-3.5 py-3 text-right tabular-nums">
                      <span className="font-extrabold text-emerald-800">
                        {formatInr(row.contractPriceInr)}/{row.unitLabel}
                      </span>
                      <span className="ml-1.5 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold text-emerald-900">
                        -{row.marginVsSpotPct}%
                      </span>
                    </td>
                    <td className="px-3.5 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => handlePushContractLot(row)}
                        className="rounded-lg bg-emerald-800 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-900"
                      >
                        Push Lot to Proforma →
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
