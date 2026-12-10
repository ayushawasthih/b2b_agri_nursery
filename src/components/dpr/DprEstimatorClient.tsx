"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useBoqDraft } from "@/components/boq/useBoqDraft";
import { calculateDprProjection } from "@/lib/calc";
import type { CatalogCultivar } from "@/lib/catalog-types";
import { POLYBAG_SPEC_LABELS, formatInr, formatNumber } from "@/lib/format";

interface DprEstimatorClientProps {
  graftCultivars: readonly CatalogCultivar[];
}

export function DprEstimatorClient({
  graftCultivars,
}: DprEstimatorClientProps) {
  const router = useRouter();
  const { pushCalculatedQuantity } = useBoqDraft();

  const [selectedSlug, setSelectedSlug] = useState(
    graftCultivars[0]?.slug ?? ""
  );

  const cultivar = useMemo(
    () =>
      graftCultivars.find((c) => c.slug === selectedSlug) ?? graftCultivars[0],
    [graftCultivars, selectedSlug]
  );

  const [acresText, setAcresText] = useState("10");
  const [rowFtText, setRowFtText] = useState(
    String(cultivar?.defaultRowSpacingFt ?? 10)
  );
  const [plantFtText, setPlantFtText] = useState(
    String(cultivar?.defaultPlantSpacingFt ?? 5)
  );

  // Editable consultant / NABARD baseline assumptions
  const [pitCostText, setPitCostText] = useState("45");
  const [fymCostText, setFymCostText] = useState("35");
  const [dripPerAcreText, setDripPerAcreText] = useState("42000");
  const [maintPerAcreText, setMaintPerAcreText] = useState("28000");
  const [subsidyPctText, setSubsidyPctText] = useState("40");
  const [matureYieldText, setMatureYieldText] = useState("8500");
  const [farmgatePriceText, setFarmgatePriceText] = useState("42");

  useEffect(() => {
    if (!cultivar) return;
    setRowFtText(String(cultivar.defaultRowSpacingFt));
    setPlantFtText(String(cultivar.defaultPlantSpacingFt));
  }, [cultivar?.slug]);

  const projection = useMemo(() => {
    if (!cultivar) return null;
    const acres = Number(acresText);
    const rowSpacingFt = Number(rowFtText);
    const plantSpacingFt = Number(plantFtText);
    if (
      !Number.isFinite(acres) ||
      acres <= 0 ||
      !Number.isFinite(rowSpacingFt) ||
      rowSpacingFt <= 0 ||
      !Number.isFinite(plantSpacingFt) ||
      plantSpacingFt <= 0
    ) {
      return null;
    }

    return calculateDprProjection({
      acres,
      rowSpacingFt,
      plantSpacingFt,
      moq: cultivar.moq,
      slabs: cultivar.priceSlabs,
      basePriceInr: cultivar.basePriceInr,
      pitPrepCostPerPlantInr: Number(pitCostText) || 0,
      fymBasalPerPlantInr: Number(fymCostText) || 0,
      dripAndStakingPerAcreInr: Number(dripPerAcreText) || 0,
      annualMaintenancePerAcreInr: Number(maintPerAcreText) || 0,
      subsidyEligiblePct: Number(subsidyPctText) || 0,
      matureYieldKgPerAcre: Number(matureYieldText) || 0,
      farmgatePricePerKgInr: Number(farmgatePriceText) || 0,
    });
  }, [
    cultivar,
    acresText,
    rowFtText,
    plantFtText,
    pitCostText,
    fymCostText,
    dripPerAcreText,
    maintPerAcreText,
    subsidyPctText,
    matureYieldText,
    farmgatePriceText,
  ]);

  if (!cultivar) return null;

  const handlePushToProforma = () => {
    if (!projection) return;
    pushCalculatedQuantity(
      cultivar,
      projection.orderQuantitySnappedToMoq,
      `DPR ${projection.acres} ac (${rowFtText}×${plantFtText} ft)`
    );
    router.push("/proforma");
  };

  return (
    <div className="space-y-8">
      {/* Interactive Estimator Inputs (hidden on print) */}
      <section className="print:hidden rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-stone-200 pb-4">
          <div>
            <span className="inline-flex rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-800">
              Client-Side NABARD / NHB Project Builder
            </span>
            <h2 className="mt-1.5 text-lg font-bold text-stone-900 sm:text-xl">
              5-Year Orchard DPR Cost &amp; Yield Estimator
            </h2>
            <p className="mt-0.5 text-xs text-stone-600">
              Sapling rates pull live from canonical B2B slabs (+5% buffer).
              Field-prep, drip, and yield assumptions below are editable
              estimates for your bank DPR.
            </p>
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="rounded-xl border border-stone-300 bg-white px-4 py-2 text-xs font-semibold text-stone-900 shadow-sm hover:bg-stone-100"
          >
            Print DPR Annexure (A4)
          </button>
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-12">
          {/* Orchard Parameters */}
          <div className="space-y-3 lg:col-span-5">
            <p className="text-xs font-bold uppercase tracking-wide text-stone-600">
              1. Orchard &amp; Sapling Spec
            </p>
            <div>
              <label
                htmlFor="dpr-cultivar"
                className="block text-xs font-semibold text-stone-700"
              >
                Grafted Cultivar
              </label>
              <select
                id="dpr-cultivar"
                value={cultivar.slug}
                onChange={(e) => setSelectedSlug(e.target.value)}
                className="mt-1 w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm font-medium text-stone-900"
              >
                {graftCultivars.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.name} (MOQ {formatNumber(c.moq)})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label
                  htmlFor="dpr-acres"
                  className="block text-xs font-semibold text-stone-700"
                >
                  Acres
                </label>
                <input
                  id="dpr-acres"
                  type="number"
                  min="1"
                  step="0.5"
                  value={acresText}
                  onChange={(e) => setAcresText(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm font-semibold tabular-nums"
                />
              </div>
              <div>
                <label
                  htmlFor="dpr-row"
                  className="block text-xs font-semibold text-stone-700"
                >
                  Row (ft)
                </label>
                <input
                  id="dpr-row"
                  type="number"
                  min="1"
                  step="0.5"
                  value={rowFtText}
                  onChange={(e) => setRowFtText(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm font-semibold tabular-nums"
                />
              </div>
              <div>
                <label
                  htmlFor="dpr-plant"
                  className="block text-xs font-semibold text-stone-700"
                >
                  Plant (ft)
                </label>
                <input
                  id="dpr-plant"
                  type="number"
                  min="1"
                  step="0.5"
                  value={plantFtText}
                  onChange={(e) => setPlantFtText(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm font-semibold tabular-nums"
                />
              </div>
            </div>
          </div>

          {/* Editable Input & Yield Assumptions */}
          <div className="space-y-3 lg:col-span-7">
            <p className="text-xs font-bold uppercase tracking-wide text-stone-600">
              2. Editable Field &amp; Subsidy Baseline Estimates
            </p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="dpr-pit"
                  className="block text-[11px] font-semibold text-stone-700"
                >
                  Pit Prep (₹/plant)
                </label>
                <input
                  id="dpr-pit"
                  type="number"
                  min="0"
                  value={pitCostText}
                  onChange={(e) => setPitCostText(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs font-semibold tabular-nums"
                />
              </div>
              <div>
                <label
                  htmlFor="dpr-fym"
                  className="block text-[11px] font-semibold text-stone-700"
                >
                  FYM &amp; Basal (₹/plant)
                </label>
                <input
                  id="dpr-fym"
                  type="number"
                  min="0"
                  value={fymCostText}
                  onChange={(e) => setFymCostText(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs font-semibold tabular-nums"
                />
              </div>
              <div>
                <label
                  htmlFor="dpr-drip"
                  className="block text-[11px] font-semibold text-stone-700"
                >
                  Drip + Stakes (₹/ac)
                </label>
                <input
                  id="dpr-drip"
                  type="number"
                  min="0"
                  step="1000"
                  value={dripPerAcreText}
                  onChange={(e) => setDripPerAcreText(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs font-semibold tabular-nums"
                />
              </div>
              <div>
                <label
                  htmlFor="dpr-maint"
                  className="block text-[11px] font-semibold text-stone-700"
                >
                  Annual Maint. (₹/ac)
                </label>
                <input
                  id="dpr-maint"
                  type="number"
                  min="0"
                  step="1000"
                  value={maintPerAcreText}
                  onChange={(e) => setMaintPerAcreText(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs font-semibold tabular-nums"
                />
              </div>
              <div>
                <label
                  htmlFor="dpr-subsidy"
                  className="block text-[11px] font-semibold text-stone-700"
                >
                  NHB/MIDH Subsidy %
                </label>
                <input
                  id="dpr-subsidy"
                  type="number"
                  min="0"
                  max="85"
                  value={subsidyPctText}
                  onChange={(e) => setSubsidyPctText(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs font-semibold tabular-nums"
                />
              </div>
              <div>
                <label
                  htmlFor="dpr-yield"
                  className="block text-[11px] font-semibold text-stone-700"
                >
                  Yr-5 Yield (kg/ac)
                </label>
                <input
                  id="dpr-yield"
                  type="number"
                  min="0"
                  step="250"
                  value={matureYieldText}
                  onChange={(e) => setMatureYieldText(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs font-semibold tabular-nums"
                />
              </div>
              <div className="col-span-2 sm:col-span-1">
                <label
                  htmlFor="dpr-rate"
                  className="block text-[11px] font-semibold text-stone-700"
                >
                  Farmgate Rate (₹/kg)
                </label>
                <input
                  id="dpr-rate"
                  type="number"
                  min="0"
                  value={farmgatePriceText}
                  onChange={(e) => setFarmgatePriceText(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs font-semibold tabular-nums"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Printable DPR Annexure Document */}
      {projection && (
        <article
          id="printable-dpr-annexure"
          className="rounded-2xl border border-stone-300 bg-white p-4 shadow-sm sm:p-7 print:rounded-none print:border-0 print:p-0 print:shadow-none"
        >
          <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-stone-900 pb-4">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-widest text-emerald-800">
                DPR Financial Annexure · Planting Material &amp; 5-Year Outlay
              </p>
              <h2 className="mt-0.5 text-xl font-extrabold text-stone-900">
                {cultivar.name} — {projection.acres} Acre Commercial Orchard
              </h2>
              <p className="mt-0.5 text-xs text-stone-600">
                Spacing {rowFtText} × {plantFtText} ft ·{" "}
                {POLYBAG_SPEC_LABELS[cultivar.polybagSize]} · HSN{" "}
                {cultivar.hsnCode} (0% GST)
              </p>
            </div>
            <div className="print:hidden">
              <button
                type="button"
                onClick={handlePushToProforma}
                className="rounded-xl bg-emerald-800 px-4 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-900"
              >
                Push {formatNumber(projection.orderQuantitySnappedToMoq)}{" "}
                Saplings to Proforma →
              </button>
            </div>
          </div>

          {/* KPI Summary */}
          <dl className="mt-5 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
            <div className="rounded-xl border border-stone-200 bg-stone-50 p-3">
              <dt className="text-stone-500">Saplings (+5% Buffer)</dt>
              <dd className="mt-1 text-base font-extrabold text-stone-900 tabular-nums">
                {formatNumber(projection.totalRequiredSaplings)}
              </dd>
              {projection.wasSnappedToMoq && (
                <p className="text-[10px] font-semibold text-amber-800">
                  Order snaps to MOQ {formatNumber(cultivar.moq)}
                </p>
              )}
            </div>
            <div className="rounded-xl border border-stone-200 bg-stone-50 p-3">
              <dt className="text-stone-500">Sapling Outlay ({projection.saplingTierLabel})</dt>
              <dd className="mt-1 text-base font-extrabold text-emerald-800 tabular-nums">
                {formatInr(projection.saplingSubtotalInr)}
              </dd>
              <p className="text-[10px] text-stone-500 tabular-nums">
                @ {formatInr(projection.saplingUnitPriceInr)}/sapling
              </p>
            </div>
            <div className="rounded-xl border border-stone-200 bg-stone-50 p-3">
              <dt className="text-stone-500">Yr-1 Total Capex</dt>
              <dd className="mt-1 text-base font-extrabold text-stone-900 tabular-nums">
                {formatInr(projection.year1TotalCapexInr)}
              </dd>
              <p className="text-[10px] text-stone-500 tabular-nums">
                Est. Subsidy ({subsidyPctText}%):{" "}
                {formatInr(projection.estimatedSubsidyBenefitInr)}
              </p>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
              <dt className="text-emerald-900">5-Yr Projected Net</dt>
              <dd className="mt-1 text-base font-extrabold text-emerald-900 tabular-nums">
                {formatInr(projection.fiveYearNetReturnInr)}
              </dd>
              <p className="text-[10px] text-emerald-800 tabular-nums">
                Gross Rev: {formatInr(projection.fiveYearGrossRevenueInr)}
              </p>
            </div>
          </dl>

          {/* Mobile Cards (< md, hidden on print) */}
          <div className="mt-5 space-y-2.5 md:hidden print:hidden">
            {projection.yearlySchedule.map((row) => (
              <div
                key={row.year}
                className="rounded-xl border border-stone-200 bg-stone-50/70 p-3 text-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-stone-900">
                    Year {row.year}: {row.phaseLabel}
                  </span>
                </div>
                <dl className="mt-2 grid grid-cols-2 gap-2 text-[11px] tabular-nums">
                  <div>
                    <dt className="text-stone-500">Total Outflow</dt>
                    <dd className="font-semibold text-stone-900">
                      {formatInr(row.totalOutflowInr)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-stone-500">Yield / Gross Rev</dt>
                    <dd className="font-semibold text-emerald-800">
                      {formatNumber(row.projectedYieldKg)} kg ·{" "}
                      {formatInr(row.projectedGrossRevenueInr)}
                    </dd>
                  </div>
                </dl>
              </div>
            ))}
          </div>

          {/* 5-Year Schedule Table (md+ and always in print) */}
          <div className="mt-5 hidden overflow-x-auto rounded-xl border border-stone-300 md:block print:block print:rounded-none">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="bg-stone-100 text-[11px] font-bold uppercase text-stone-700">
                <tr>
                  <th className="px-3 py-2.5">Year &amp; Orchard Phase</th>
                  <th className="px-3 py-2.5 text-right">Saplings</th>
                  <th className="px-3 py-2.5 text-right">Pits + FYM</th>
                  <th className="px-3 py-2.5 text-right">Drip + Stakes</th>
                  <th className="px-3 py-2.5 text-right">Maint.</th>
                  <th className="px-3 py-2.5 text-right">Total Outflow</th>
                  <th className="px-3 py-2.5 text-right">Yield (kg)</th>
                  <th className="px-3 py-2.5 text-right">Gross Rev.</th>
                  <th className="px-3 py-2.5 text-right">Net Cashflow</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200 tabular-nums">
                {projection.yearlySchedule.map((row) => (
                  <tr key={row.year}>
                    <td className="px-3 py-2.5">
                      <span className="font-bold text-stone-900">
                        Yr {row.year}
                      </span>{" "}
                      <span className="text-stone-600">· {row.phaseLabel}</span>
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      {formatInr(row.saplingCostInr)}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      {formatInr(row.fieldPrepAndInputInr)}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      {formatInr(row.dripAndSupportInr)}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      {formatInr(row.maintenanceInr)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-semibold text-stone-900">
                      {formatInr(row.totalOutflowInr)}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      {formatNumber(row.projectedYieldKg)}
                    </td>
                    <td className="px-3 py-2.5 text-right text-emerald-800">
                      {formatInr(row.projectedGrossRevenueInr)}
                    </td>
                    <td
                      className={`px-3 py-2.5 text-right font-bold ${
                        row.netCashflowInr >= 0
                          ? "text-emerald-800"
                          : "text-stone-700"
                      }`}
                    >
                      {formatInr(row.netCashflowInr)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="mt-3 text-[11px] text-stone-500">
            Note: Sapling cost reflects canonical wholesale slab pricing. Field
            preparation, drip irrigation, maintenance, subsidy %, and yield
            projections are editable planning assumptions for NABARD / NHB / MIDH
            bank appraisals.
          </p>
        </article>
      )}

      {/* Compliance Checklists & Declaration Templates (hidden on print if printing annexure, or kept visible cleanly) */}
      <section className="print:hidden grid gap-5 lg:grid-cols-3">
        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
          <span className="rounded bg-emerald-100 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-900">
            Annexure A · Mother-Block
          </span>
          <h3 className="mt-2 text-sm font-bold text-stone-900">
            Phytosanitary &amp; True-to-Type Declaration
          </h3>
          <p className="mt-1.5 text-xs text-stone-600">
            Issued on nursery letterhead with every batch dispatch for NHB /
            MIDH verification:
          </p>
          <ul className="mt-2.5 list-disc space-y-1 pl-4 text-xs text-stone-700">
            <li>Mother-block accession ID &amp; scion/rootstock parentage</li>
            <li>Batch code, polyhouse zone &amp; hardening duration (15–45d)</li>
            <li>Virus-indexing / DBT tissue-culture compliance sign-off</li>
          </ul>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
          <span className="rounded bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase text-amber-900">
            Annexure B · Tax &amp; Billing
          </span>
          <h3 className="mt-2 text-sm font-bold text-stone-900">
            GST-Exempt HSN 0602 / 1209 Invoicing
          </h3>
          <p className="mt-1.5 text-xs text-stone-600">
            Structured for bank loan disbursement &amp; FPO statutory audits:
          </p>
          <ul className="mt-2.5 list-disc space-y-1 pl-4 text-xs text-stone-700">
            <li>Live grafted saplings &amp; plug trays billed under HSN 0602 (0% GST)</li>
            <li>Certified bulk seeds billed under HSN 1209 (0% GST)</li>
            <li>NEFT / RTGS bank-to-bank audit trail (zero cash/COD)</li>
          </ul>
        </div>

        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
          <span className="rounded bg-sky-100 px-2 py-0.5 text-[10px] font-bold uppercase text-sky-900">
            Annexure C · Geotagging
          </span>
          <h3 className="mt-2 text-sm font-bold text-stone-900">
            Geotagged Polyhouse Hardening Specs
          </h3>
          <p className="mt-1.5 text-xs text-stone-600">
            Required by State Horticulture Missions prior to subsidy release:
          </p>
          <ul className="mt-2.5 list-disc space-y-1 pl-4 text-xs text-stone-700">
            <li>Pre-dispatch lot photographs with timestamp &amp; GPS coordinates</li>
            <li>Multi-deck vehicle registration &amp; dispatch challan copy</li>
            <li>Nursery NHB accreditation / State Dept. registration number</li>
          </ul>
        </div>
      </section>
    </div>
  );
}
