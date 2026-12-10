"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { formatInr, formatNumber } from "@/lib/format";
import type { SeedBatchStatus } from "@/lib/seed-data";

interface AdminBatchItem {
  cultivarSlug: string;
  cultivarName: string;
  unitLabel: string;
  batchCode: string;
  readyDate: string;
  availableQty: number;
  reservedQty: number;
  hardeningDays: number;
  polyhouseBlock: string;
  status: SeedBatchStatus;
}

interface AdminInquiryItem {
  quoteNumber: string;
  buyerType: string;
  organizationName: string;
  contactName?: string;
  phone: string;
  gstin?: string | null;
  deliveryDistrict: string;
  deliveryState: string;
  totalUnits: number;
  totalInr: string;
  recommendedTruck?: string;
  status: string;
  createdAt: string;
}

interface AdminDistributorLeadItem {
  tierCode: string;
  organizationName: string;
  contactName: string;
  phone: string;
  regType: string;
  regNumber: string;
  seasonalVolumeUnits: number;
  createdAt: string;
}

const STATUS_OPTIONS: readonly SeedBatchStatus[] = [
  "propagating",
  "hardening",
  "ready",
  "exhausted",
];

export function AdminBatchesConsole() {
  const [token, setToken] = useState("");
  const [loading, setLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [mode, setMode] = useState<"mysql" | "demo" | null>(null);
  const [batches, setBatches] = useState<AdminBatchItem[]>([]);
  const [inquiries, setInquiries] = useState<AdminInquiryItem[]>([]);
  const [distributorLeads, setDistributorLeads] = useState<
    AdminDistributorLeadItem[]
  >([]);
  const [savingBatchCode, setSavingBatchCode] = useState<string | null>(null);

  const loadConsole = async (e?: FormEvent) => {
    e?.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);
    setLoading(true);

    try {
      const headers = { "x-admin-token": token.trim() };
      const [batchRes, inqRes] = await Promise.all([
        fetch("/api/admin/batches", { headers }),
        fetch("/api/admin/inquiries", { headers }),
      ]);
      const [batchData, inqData] = await Promise.all([
        batchRes.json(),
        inqRes.json(),
      ]);

      if (!batchRes.ok || !batchData.ok) {
        setErrorMessage(batchData.error || "Authentication failed.");
        return;
      }

      setMode(batchData.mode);
      setBatches(batchData.batches ?? []);
      setInquiries(
        inqRes.ok && inqData.ok
          ? inqData.proformaInquiries ?? []
          : batchData.recentInquiries ?? []
      );
      setDistributorLeads(
        inqRes.ok && inqData.ok ? inqData.distributorLeads ?? [] : []
      );
      setStatusMessage(
        batchData.mode === "mysql"
          ? "Connected to MySQL production ledger."
          : "Connected in demo mode (no MySQL credentials configured; showing seed batches)."
      );
    } catch {
      setErrorMessage("Network error while fetching admin console.");
    } finally {
      setLoading(false);
    }
  };

  const handleBatchFieldChange = (
    batchCode: string,
    patch: Partial<
      Pick<AdminBatchItem, "availableQty" | "reservedQty" | "status">
    >
  ) => {
    setBatches((prev) =>
      prev.map((b) => (b.batchCode === batchCode ? { ...b, ...patch } : b))
    );
  };

  const handleSaveBatch = async (batch: AdminBatchItem) => {
    setErrorMessage(null);
    setStatusMessage(null);
    setSavingBatchCode(batch.batchCode);

    try {
      const res = await fetch("/api/admin/batches", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          "x-admin-token": token.trim(),
        },
        body: JSON.stringify({
          batchCode: batch.batchCode,
          availableQty: batch.availableQty,
          reservedQty: batch.reservedQty,
          status: batch.status,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setErrorMessage(data.error || "Failed to update batch.");
        return;
      }
      setStatusMessage(data.note || `Updated ${batch.batchCode}.`);
    } catch {
      setErrorMessage("Network error updating batch.");
    } finally {
      setSavingBatchCode(null);
    }
  };

  const handleRevalidateOnly = async () => {
    setErrorMessage(null);
    setStatusMessage(null);
    setLoading(true);
    try {
      const res = await fetch("/api/admin/revalidate", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-admin-token": token.trim(),
        },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setErrorMessage(data.error || "Failed to revalidate batches cache.");
        return;
      }
      setStatusMessage(
        `ISR cache tag "${data.revalidatedTag}" revalidated at ${data.revalidatedAt}.`
      );
    } catch {
      setErrorMessage("Network error while calling /api/admin/revalidate.");
    } finally {
      setLoading(false);
    }
  };

  const handleSeedDatabase = async () => {
    setErrorMessage(null);
    setStatusMessage(null);
    setLoading(true);
    try {
      const res = await fetch("/api/admin/seed", {
        method: "POST",
        headers: {
          "x-admin-token": token.trim(),
        },
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setErrorMessage(data.error || "Failed to seed MySQL database.");
        return;
      }
      setStatusMessage(
        `MySQL seeded cleanly: ${data.cultivarsUpserted} cultivars, ${data.batchesUpserted} batches, ${data.slabsUpserted} price slabs.`
      );
      await loadConsole();
    } catch {
      setErrorMessage("Network error while calling /api/admin/seed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Token Gate Bar */}
      <form
        onSubmit={loadConsole}
        className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5"
      >
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0 flex-1">
            <label
              htmlFor="admin-token"
              className="block text-xs font-bold uppercase tracking-wide text-stone-700"
            >
              ADMIN_SECRET_TOKEN
            </label>
            <input
              id="admin-token"
              type="password"
              required
              value={token}
              onChange={(e) => setToken(e.target.value)}
              placeholder="Paste server ADMIN_SECRET_TOKEN to unlock"
              className="mt-1 w-full max-w-md rounded-xl border border-stone-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              disabled={loading || !token.trim()}
              className="rounded-xl bg-emerald-800 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-900 disabled:bg-stone-300"
            >
              {loading ? "Loading…" : "Load Batches & Leads"}
            </button>
            <button
              type="button"
              onClick={handleSeedDatabase}
              disabled={loading || !token.trim()}
              className="rounded-xl border border-emerald-700 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 disabled:opacity-50"
            >
              Seed Catalog to MySQL
            </button>
            <button
              type="button"
              onClick={handleRevalidateOnly}
              disabled={loading || !token.trim()}
              className="rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-semibold text-stone-800 hover:bg-stone-100 disabled:opacity-50"
            >
              Revalidate ISR Tag
            </button>
            <Link
              href="/"
              className="rounded-xl border border-stone-300 bg-stone-50 px-3.5 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-100"
            >
              ← Public Catalog
            </Link>
          </div>
        </div>

        {statusMessage && (
          <p className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-900">
            {statusMessage}
          </p>
        )}
        {errorMessage && (
          <p className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800">
            {errorMessage}
          </p>
        )}
      </form>

      {mode && (
        <>
          {/* Production Batches Table */}
          <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-stone-900">
                Production Batches ({batches.length})
              </h2>
              <span className="rounded bg-stone-100 px-2 py-0.5 text-[11px] font-semibold text-stone-700">
                Mode: {mode === "mysql" ? "Live MySQL" : "Demo Seed Fallback"}
              </span>
            </div>

            <div className="overflow-x-auto rounded-xl border border-stone-200">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="bg-stone-100 text-[11px] font-bold uppercase text-stone-600">
                  <tr>
                    <th className="px-3 py-2">Batch &amp; Cultivar</th>
                    <th className="px-3 py-2">Stage</th>
                    <th className="px-3 py-2">Available Qty</th>
                    <th className="px-3 py-2">Reserved Qty</th>
                    <th className="px-3 py-2 text-right">Save &amp; Purge</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-200">
                  {batches.map((b) => (
                    <tr key={b.batchCode}>
                      <td className="px-3 py-2.5">
                        <p className="font-mono font-bold text-stone-900">
                          {b.batchCode}
                        </p>
                        <p className="text-[11px] text-stone-600">
                          {b.cultivarName} · Ready {b.readyDate}
                        </p>
                      </td>
                      <td className="px-3 py-2.5">
                        <select
                          aria-label={`Status for ${b.batchCode}`}
                          value={b.status}
                          onChange={(e) =>
                            handleBatchFieldChange(b.batchCode, {
                              status: e.target.value as SeedBatchStatus,
                            })
                          }
                          className="rounded-md border border-stone-300 bg-white px-2 py-1 text-xs"
                        >
                          {STATUS_OPTIONS.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-3 py-2.5">
                        <input
                          aria-label={`Available qty for ${b.batchCode}`}
                          type="number"
                          min={0}
                          value={b.availableQty}
                          onChange={(e) =>
                            handleBatchFieldChange(b.batchCode, {
                              availableQty: Math.max(
                                0,
                                Math.floor(Number(e.target.value) || 0)
                              ),
                            })
                          }
                          className="w-24 rounded-md border border-stone-300 px-2 py-1 text-xs font-semibold tabular-nums"
                        />
                      </td>
                      <td className="px-3 py-2.5">
                        <input
                          aria-label={`Reserved qty for ${b.batchCode}`}
                          type="number"
                          min={0}
                          value={b.reservedQty}
                          onChange={(e) =>
                            handleBatchFieldChange(b.batchCode, {
                              reservedQty: Math.max(
                                0,
                                Math.floor(Number(e.target.value) || 0)
                              ),
                            })
                          }
                          className="w-24 rounded-md border border-stone-300 px-2 py-1 text-xs font-semibold tabular-nums"
                        />
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <button
                          type="button"
                          disabled={savingBatchCode === b.batchCode}
                          onClick={() => handleSaveBatch(b)}
                          className="rounded-lg bg-emerald-800 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-900 disabled:bg-stone-300"
                        >
                          {savingBatchCode === b.batchCode
                            ? "Saving…"
                            : "Update"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Recent Proforma Inquiries */}
          <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5">
            <h2 className="mb-3 text-base font-bold text-stone-900">
              Proforma Inquiries ({inquiries.length})
            </h2>
            {inquiries.length === 0 ? (
              <p className="text-xs text-stone-500">
                {mode === "demo"
                  ? "MySQL is not configured (demo mode). Configure DB_* credentials to view persisted HTN-PI-* proforma inquiries."
                  : "No proforma inquiries recorded yet."}
              </p>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-stone-200">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="bg-stone-100 text-[11px] font-bold uppercase text-stone-600">
                    <tr>
                      <th className="px-3 py-2">Quote #</th>
                      <th className="px-3 py-2">Organization</th>
                      <th className="px-3 py-2">Destination</th>
                      <th className="px-3 py-2 text-right">Units</th>
                      <th className="px-3 py-2 text-right">Total</th>
                      <th className="px-3 py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-200">
                    {inquiries.map((inq) => (
                      <tr key={inq.quoteNumber}>
                        <td className="px-3 py-2 font-mono font-bold text-stone-900">
                          {inq.quoteNumber}
                        </td>
                        <td className="px-3 py-2">
                          <p className="font-semibold text-stone-900">
                            {inq.organizationName}
                          </p>
                          <p className="text-[11px] text-stone-500">
                            {inq.buyerType} · +91 {inq.phone}
                            {inq.gstin ? ` · ${inq.gstin}` : ""}
                          </p>
                        </td>
                        <td className="px-3 py-2 text-stone-700">
                          {inq.deliveryDistrict}, {inq.deliveryState}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          {formatNumber(inq.totalUnits)}
                        </td>
                        <td className="px-3 py-2 text-right font-bold tabular-nums">
                          {formatInr(Number(inq.totalInr))}
                        </td>
                        <td className="px-3 py-2 font-semibold uppercase text-emerald-800">
                          {inq.status}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Distributor / Contract Leads */}
          <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5">
            <h2 className="mb-3 text-base font-bold text-stone-900">
              Verified Distributor Leads ({distributorLeads.length})
            </h2>
            {distributorLeads.length === 0 ? (
              <p className="text-xs text-stone-500">
                {mode === "demo"
                  ? "MySQL is not configured (demo mode). Configure DB_* credentials to view persisted HTN-DIST-* leads."
                  : "No distributor portal unlocks recorded yet."}
              </p>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-stone-200">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="bg-stone-100 text-[11px] font-bold uppercase text-stone-600">
                    <tr>
                      <th className="px-3 py-2">Tier Code</th>
                      <th className="px-3 py-2">Sub-Nursery / FPO</th>
                      <th className="px-3 py-2">Registration</th>
                      <th className="px-3 py-2 text-right">Seasonal Volume</th>
                      <th className="px-3 py-2">Verified At</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-200">
                    {distributorLeads.map((lead) => (
                      <tr key={lead.tierCode}>
                        <td className="px-3 py-2 font-mono font-bold text-emerald-800">
                          {lead.tierCode}
                        </td>
                        <td className="px-3 py-2">
                          <p className="font-semibold text-stone-900">
                            {lead.organizationName}
                          </p>
                          <p className="text-[11px] text-stone-500">
                            {lead.contactName} · +91 {lead.phone}
                          </p>
                        </td>
                        <td className="px-3 py-2 font-mono text-stone-700">
                          {lead.regType.toUpperCase()} · {lead.regNumber}
                        </td>
                        <td className="px-3 py-2 text-right font-semibold tabular-nums">
                          {formatNumber(lead.seasonalVolumeUnits)} units
                        </td>
                        <td className="px-3 py-2 text-stone-500">
                          {lead.createdAt.slice(0, 10)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
