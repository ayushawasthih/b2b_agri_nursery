"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  formatInr,
  formatNumber,
  getCultivarDisplayImage,
} from "@/lib/format";
import type { SeedBatchStatus } from "@/lib/seed-data";

interface AdminPriceSlab {
  minQty: number;
  maxQty: number | null;
  unitPriceInr: number;
  tierLabel: string;
}

interface AdminCultivarItem {
  id: number;
  slug: string;
  name: string;
  varietyTag: string;
  botanicalName: string;
  category: "graft" | "plug-tray" | "bulk-seed";
  moq: number;
  unitLabel: string;
  basePriceInr: number;
  imagePath: string;
  isActive: boolean;
  priceSlabs: AdminPriceSlab[];
}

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

type AdminTab = "catalog" | "batches" | "leads";

const STATUS_OPTIONS: readonly SeedBatchStatus[] = [
  "propagating",
  "hardening",
  "ready",
  "exhausted",
];

const MAX_UPLOAD_BYTES = 78 * 1024; // Keep strictly under AGENTS.md 80 KB limit

async function compressImageToWebp(file: File, slug: string): Promise<File> {
  if (file.type === "image/webp" && file.size <= MAX_UPLOAD_BYTES) {
    return file;
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not decode selected image."));
      el.src = objectUrl;
    });

    const widths = [800, 680, 560, 460];
    const qualities = [0.84, 0.72, 0.6, 0.48, 0.36];

    for (const maxWidth of widths) {
      const scale = Math.min(1, maxWidth / Math.max(1, img.naturalWidth));
      const targetW = Math.max(1, Math.round(img.naturalWidth * scale));
      const targetH = Math.max(1, Math.round(img.naturalHeight * scale));

      const canvas = document.createElement("canvas");
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        throw new Error("Browser canvas 2D context unavailable.");
      }
      ctx.drawImage(img, 0, 0, targetW, targetH);

      for (const quality of qualities) {
        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob((b) => resolve(b), "image/webp", quality)
        );
        if (blob && blob.size <= MAX_UPLOAD_BYTES) {
          return new File([blob], `${slug}.webp`, { type: "image/webp" });
        }
      }
    }

    throw new Error(
      "Could not compress image under 80 KB WebP. Try a simpler/cropped photo."
    );
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function AdminBatchesConsole() {
  // Session state
  const [checkingSession, setCheckingSession] = useState(true);
  const [serverConfigured, setServerConfigured] = useState(true);
  const [authenticated, setAuthenticated] = useState(false);
  const [loggedInUser, setLoggedInUser] = useState<string>("admin");

  // Login form state
  const [username, setUsername] = useState("admin");
  const [password, setPassword] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);

  // Dashboard state
  const [activeTab, setActiveTab] = useState<AdminTab>("catalog");
  const [loading, setLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [mode, setMode] = useState<"mysql" | "demo" | null>(null);

  const [cultivars, setCultivars] = useState<AdminCultivarItem[]>([]);
  const [batches, setBatches] = useState<AdminBatchItem[]>([]);
  const [inquiries, setInquiries] = useState<AdminInquiryItem[]>([]);
  const [distributorLeads, setDistributorLeads] = useState<
    AdminDistributorLeadItem[]
  >([]);

  const [savingSlug, setSavingSlug] = useState<string | null>(null);
  const [uploadingSlug, setUploadingSlug] = useState<string | null>(null);
  const [savingBatchCode, setSavingBatchCode] = useState<string | null>(null);

  // Add new product form state
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [creatingProduct, setCreatingProduct] = useState(false);
  const [newName, setNewName] = useState("");
  const [newBenefit, setNewBenefit] = useState("");
  const [newCategory, setNewCategory] = useState<
    "graft" | "plug-tray" | "bulk-seed"
  >("graft");
  const [newMoq, setNewMoq] = useState("500");
  const [newBasePrice, setNewBasePrice] = useState("95");
  const [newInitialStock, setNewInitialStock] = useState("10000");
  const [newPhotoFile, setNewPhotoFile] = useState<File | null>(null);

  const loadConsoleData = useCallback(async () => {
    setErrorMessage(null);
    setLoading(true);
    try {
      const [cultRes, batchRes, inqRes] = await Promise.all([
        fetch("/api/admin/cultivars"),
        fetch("/api/admin/batches"),
        fetch("/api/admin/inquiries"),
      ]);

      if (cultRes.status === 401 || batchRes.status === 401) {
        setAuthenticated(false);
        return;
      }

      const [cultData, batchData, inqData] = await Promise.all([
        cultRes.json(),
        batchRes.json(),
        inqRes.json(),
      ]);

      if (!cultRes.ok || !cultData.ok) {
        setErrorMessage(cultData.error || "Failed to load products.");
        return;
      }
      if (!batchRes.ok || !batchData.ok) {
        setErrorMessage(batchData.error || "Failed to load batches.");
        return;
      }

      setMode(batchData.mode ?? cultData.mode ?? "demo");
      setCultivars(cultData.cultivars ?? []);
      setBatches(batchData.batches ?? []);
      setInquiries(
        inqRes.ok && inqData.ok
          ? inqData.proformaInquiries ?? []
          : batchData.recentInquiries ?? []
      );
      setDistributorLeads(
        inqRes.ok && inqData.ok ? inqData.distributorLeads ?? [] : []
      );
    } catch {
      setErrorMessage("Network error while loading admin console.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await fetch("/api/admin/session");
        const data = await res.json();
        if (!active) return;
        setServerConfigured(Boolean(data.configured));
        if (data.authenticated) {
          setAuthenticated(true);
          setLoggedInUser(data.username || "admin");
          await loadConsoleData();
        }
      } catch {
        // Ignore initial check error
      } finally {
        if (active) setCheckingSession(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [loadConsoleData]);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);
    setLoggingIn(true);

    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setErrorMessage(data.error || "Invalid admin credentials.");
        return;
      }

      setAuthenticated(true);
      setLoggedInUser(data.username || username || "admin");
      setPassword("");
      await loadConsoleData();
    } catch {
      setErrorMessage("Network error during admin sign-in.");
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/admin/logout", { method: "POST" });
    setAuthenticated(false);
    setMode(null);
    setCultivars([]);
    setBatches([]);
    setInquiries([]);
    setDistributorLeads([]);
    setStatusMessage(null);
    setErrorMessage(null);
  };

  const handleSeedDatabase = async () => {
    setErrorMessage(null);
    setStatusMessage(null);
    setLoading(true);
    try {
      const res = await fetch("/api/admin/seed", { method: "POST" });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setErrorMessage(data.error || "Failed to seed MySQL database.");
        return;
      }
      setStatusMessage(
        `MySQL seeded cleanly: ${data.cultivarsUpserted} plants, ${data.batchesUpserted} batches, ${data.slabsUpserted} price slabs.`
      );
      await loadConsoleData();
    } catch {
      setErrorMessage("Network error while seeding MySQL.");
    } finally {
      setLoading(false);
    }
  };

  const handleRevalidateOnly = async () => {
    setErrorMessage(null);
    setStatusMessage(null);
    setLoading(true);
    try {
      const res = await fetch("/api/admin/revalidate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setErrorMessage(data.error || "Failed to refresh cache.");
        return;
      }
      setStatusMessage(
        `Live site cache refreshed (${data.revalidatedTag}) at ${data.revalidatedAt}.`
      );
    } catch {
      setErrorMessage("Network error while refreshing cache.");
    } finally {
      setLoading(false);
    }
  };

  const handleCreateProduct = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);
    setCreatingProduct(true);

    try {
      const res = await fetch("/api/admin/cultivars", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newName.trim(),
          varietyTag: newBenefit.trim() || undefined,
          category: newCategory,
          moq: Number(newMoq),
          basePriceInr: Number(newBasePrice),
          initialBatchQty: Number(newInitialStock),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setErrorMessage(data.error || "Could not create product.");
        return;
      }

      const createdSlug: string = data.cultivar.slug;
      let finalNote = data.note || `Added "${newName.trim()}".`;

      if (newPhotoFile) {
        try {
          const webpFile = await compressImageToWebp(newPhotoFile, createdSlug);
          const fd = new FormData();
          fd.append("slug", createdSlug);
          fd.append("file", webpFile);
          const upRes = await fetch("/api/admin/upload-image", {
            method: "POST",
            body: fd,
          });
          const upData = await upRes.json();
          if (upRes.ok && upData.ok) {
            finalNote = `${finalNote} Photo uploaded (${(upData.bytes / 1024).toFixed(1)} KB WebP).`;
          }
        } catch (photoErr) {
          finalNote = `${finalNote} (Photo upload skipped: ${
            photoErr instanceof Error ? photoErr.message : "error"
          })`;
        }
      }

      setNewName("");
      setNewBenefit("");
      setNewPhotoFile(null);
      setShowCreateForm(false);
      await loadConsoleData();
      setStatusMessage(finalNote);
    } catch {
      setErrorMessage("Network error while creating product.");
    } finally {
      setCreatingProduct(false);
    }
  };

  // Cultivar price, rename & photo handlers
  const updateCultivarLocal = (
    slug: string,
    updater: (item: AdminCultivarItem) => AdminCultivarItem
  ) => {
    setCultivars((prev) =>
      prev.map((c) => (c.slug === slug ? updater(c) : c))
    );
  };

  const handleSaveCultivar = async (item: AdminCultivarItem) => {
    setErrorMessage(null);
    setStatusMessage(null);
    setSavingSlug(item.slug);

    try {
      const res = await fetch("/api/admin/cultivars", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slug: item.slug,
          name: item.name,
          varietyTag: item.varietyTag,
          moq: item.moq,
          isActive: item.isActive,
          basePriceInr: item.basePriceInr,
          imagePath: item.imagePath,
          priceSlabs: item.priceSlabs,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setErrorMessage(data.error || "Failed to save product.");
        return;
      }
      setStatusMessage(data.note || `Updated "${item.name}".`);
    } catch {
      setErrorMessage("Network error saving product.");
    } finally {
      setSavingSlug(null);
    }
  };

  const handleUploadPhoto = async (slug: string, file: File | undefined) => {
    if (!file) return;
    setErrorMessage(null);
    setStatusMessage(null);
    setUploadingSlug(slug);

    try {
      const webpFile = await compressImageToWebp(file, slug);
      const formData = new FormData();
      formData.append("slug", slug);
      formData.append("file", webpFile);

      const res = await fetch("/api/admin/upload-image", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setErrorMessage(data.error || "Photo upload failed.");
        return;
      }

      updateCultivarLocal(slug, (c) => ({ ...c, imagePath: data.imagePath }));
      setStatusMessage(data.note || `Uploaded photo for ${slug}.`);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to upload photo."
      );
    } finally {
      setUploadingSlug(null);
    }
  };

  // Batch handlers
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
        headers: { "Content-Type": "application/json" },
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

  if (checkingSession) {
    return (
      <div className="rounded-2xl border border-stone-200 bg-white p-8 text-center text-sm text-stone-600">
        Checking admin session…
      </div>
    );
  }

  if (!authenticated) {
    return (
      <div className="mx-auto max-w-md">
        <form
          onSubmit={handleLogin}
          className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm sm:p-7"
        >
          <span className="inline-block rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-900">
            Protected Nursery Admin
          </span>
          <h2 className="mt-2 text-xl font-extrabold text-stone-900">
            Admin Sign In
          </h2>
          <p className="mt-1 text-xs text-stone-600">
            Sign in to add products, rename items, upload plant photos, update
            prices, and manage stock batches.
          </p>

          {!serverConfigured && (
            <div className="mt-4 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
              <strong>Setup required:</strong> Set{" "}
              <code className="font-mono">ADMIN_USERNAME</code> and{" "}
              <code className="font-mono">ADMIN_PASSWORD</code> in{" "}
              <code className="font-mono">.env.local</code> or your server
              environment, then restart the server.
            </div>
          )}

          <div className="mt-4 space-y-3.5">
            <div>
              <label
                htmlFor="admin-user"
                className="block text-xs font-bold text-stone-700"
              >
                Admin Username
              </label>
              <input
                id="admin-user"
                type="text"
                autoComplete="username"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="mt-1 min-h-[46px] w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm text-stone-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
              />
            </div>

            <div>
              <label
                htmlFor="admin-pass"
                className="block text-xs font-bold text-stone-700"
              >
                Admin Password
              </label>
              <input
                id="admin-pass"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your admin password"
                className="mt-1 min-h-[46px] w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm text-stone-900 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
              />
            </div>

            {errorMessage && (
              <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-800">
                {errorMessage}
              </p>
            )}

            <button
              type="submit"
              disabled={loggingIn || !password.trim()}
              className="min-h-[48px] w-full rounded-xl bg-emerald-800 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-emerald-900 disabled:bg-stone-300"
            >
              {loggingIn ? "Signing In…" : "Sign In to Nursery Admin →"}
            </button>

            <Link
              href="/"
              className="block text-center text-xs font-semibold text-stone-600 hover:text-emerald-800 hover:underline"
            >
              ← Back to Storefront
            </Link>
          </div>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Admin Toolbar */}
      <div className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-900">
              Signed in: {loggedInUser}
            </span>
            {mode && (
              <span className="rounded-full bg-stone-100 px-3 py-1 text-xs font-semibold text-stone-700">
                Storage:{" "}
                {mode === "mysql"
                  ? "Live MySQL"
                  : "Local File Mode (.htn-local-catalog.json)"}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {mode === "mysql" && (
              <button
                type="button"
                onClick={handleSeedDatabase}
                disabled={loading}
                className="rounded-xl border border-emerald-700 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-900 hover:bg-emerald-100 disabled:opacity-50"
              >
                Seed Catalog to MySQL
              </button>
            )}
            <button
              type="button"
              onClick={handleRevalidateOnly}
              disabled={loading}
              className="rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-semibold text-stone-800 hover:bg-stone-100 disabled:opacity-50"
            >
              Refresh Live Cache
            </button>
            <Link
              href="/"
              className="rounded-xl border border-stone-300 bg-stone-50 px-3.5 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-100"
            >
              ← Storefront
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-bold text-red-800 hover:bg-red-100"
            >
              Sign Out
            </button>
          </div>
        </div>

        {/* Section Tabs */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-stone-200 pt-3">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setActiveTab("catalog")}
              className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
                activeTab === "catalog"
                  ? "bg-emerald-800 text-white shadow-sm"
                  : "border border-stone-300 bg-white text-stone-700 hover:bg-stone-50"
              }`}
            >
              Products, Prices &amp; Photos ({cultivars.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("batches")}
              className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
                activeTab === "batches"
                  ? "bg-emerald-800 text-white shadow-sm"
                  : "border border-stone-300 bg-white text-stone-700 hover:bg-stone-50"
              }`}
            >
              Stock &amp; Batches ({batches.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("leads")}
              className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
                activeTab === "leads"
                  ? "bg-emerald-800 text-white shadow-sm"
                  : "border border-stone-300 bg-white text-stone-700 hover:bg-stone-50"
              }`}
            >
              Quotes &amp; Leads ({inquiries.length + distributorLeads.length})
            </button>
          </div>

          {activeTab === "catalog" && (
            <button
              type="button"
              onClick={() => setShowCreateForm((v) => !v)}
              className="rounded-xl bg-amber-400 px-4 py-2 text-xs font-extrabold text-stone-950 shadow-sm hover:bg-amber-300"
            >
              {showCreateForm ? "✕ Close New Product Form" : "+ Add New Plant / Seed"}
            </button>
          )}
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
      </div>

      {/* Add New Plant / Seed Form */}
      {activeTab === "catalog" && showCreateForm && (
        <form
          onSubmit={handleCreateProduct}
          className="rounded-2xl border-2 border-emerald-700/30 bg-white p-5 shadow-sm"
        >
          <h2 className="text-base font-extrabold text-stone-900">
            Add New Plant or Seed
          </h2>
          <p className="mt-0.5 text-xs text-stone-600">
            Creates a new product card, price tier, and initial ready stock lot
            immediately.
          </p>

          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label
                htmlFor="new-name"
                className="block text-xs font-bold text-stone-700"
              >
                Product Name (Hindi or English) *
              </label>
              <input
                id="new-name"
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. दशहरी आम (कलमी) / Dasheri Mango"
                className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="new-benefit"
                className="block text-xs font-bold text-stone-700"
              >
                1-Line Benefit / Description
              </label>
              <input
                id="new-benefit"
                type="text"
                value={newBenefit}
                onChange={(e) => setNewBenefit(e.target.value)}
                placeholder="e.g. मीठा और ज़्यादा फलने वाला कलमी आम"
                className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label
                htmlFor="new-category"
                className="block text-xs font-bold text-stone-700"
              >
                Category *
              </label>
              <select
                id="new-category"
                value={newCategory}
                onChange={(e) => {
                  const cat = e.target.value as
                    | "graft"
                    | "plug-tray"
                    | "bulk-seed";
                  setNewCategory(cat);
                  setNewMoq(
                    cat === "graft" ? "500" : cat === "plug-tray" ? "50" : "25"
                  );
                }}
                className="mt-1 w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm"
              >
                <option value="graft">Fruit Plants (Grafted Saplings)</option>
                <option value="plug-tray">
                  Vegetable Seedlings (98-Cavity Tray)
                </option>
                <option value="bulk-seed">Crop Seeds (kg)</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="new-moq"
                className="block text-xs font-bold text-stone-700"
              >
                Minimum Order Qty (MOQ) *
              </label>
              <input
                id="new-moq"
                type="number"
                min={1}
                required
                value={newMoq}
                onChange={(e) => setNewMoq(e.target.value)}
                className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm tabular-nums"
              />
            </div>

            <div>
              <label
                htmlFor="new-price"
                className="block text-xs font-bold text-stone-700"
              >
                Starting Price (₹ / unit) *
              </label>
              <input
                id="new-price"
                type="number"
                min={1}
                step="0.5"
                required
                value={newBasePrice}
                onChange={(e) => setNewBasePrice(e.target.value)}
                className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm tabular-nums"
              />
            </div>

            <div>
              <label
                htmlFor="new-stock"
                className="block text-xs font-bold text-stone-700"
              >
                Initial Ready Stock
              </label>
              <input
                id="new-stock"
                type="number"
                min={0}
                value={newInitialStock}
                onChange={(e) => setNewInitialStock(e.target.value)}
                className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm tabular-nums"
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-3">
              <label
                htmlFor="new-photo"
                className="block text-xs font-bold text-stone-700"
              >
                Product Photo (Optional — PNG/JPG/WebP, auto-compressed to &lt;80 KB WebP)
              </label>
              <input
                id="new-photo"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => setNewPhotoFile(e.target.files?.[0] ?? null)}
                className="mt-1 block w-full text-xs text-stone-600 file:mr-3 file:rounded-xl file:border file:border-emerald-700 file:bg-emerald-50 file:px-3 file:py-1.5 file:text-xs file:font-bold file:text-emerald-900"
              />
            </div>
          </div>

          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="rounded-xl border border-stone-300 bg-white px-4 py-2 text-xs font-bold text-stone-700 hover:bg-stone-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creatingProduct || !newName.trim()}
              className="rounded-xl bg-emerald-800 px-5 py-2 text-xs font-extrabold text-white hover:bg-emerald-900 disabled:bg-stone-300"
            >
              {creatingProduct ? "Creating Product…" : "Create Product →"}
            </button>
          </div>
        </form>
      )}

      {/* TAB 1: Products, Prices & Photos */}
      {activeTab === "catalog" && (
        <section className="grid gap-5 md:grid-cols-2">
          {cultivars.map((item) => (
            <div
              key={item.slug}
              className={`rounded-2xl border bg-white p-4 shadow-sm sm:p-5 ${
                item.isActive
                  ? "border-stone-200"
                  : "border-amber-300 bg-amber-50/30"
              }`}
            >
              <div className="flex items-start gap-4">
                <img
                  src={getCultivarDisplayImage(item.imagePath)}
                  alt={item.name}
                  width={160}
                  height={120}
                  className="h-24 w-32 shrink-0 rounded-xl border border-stone-200 object-cover"
                />
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] text-stone-500">
                      {item.slug}
                    </span>
                    <label className="flex cursor-pointer items-center gap-1.5 text-[11px] font-bold text-stone-700">
                      <input
                        type="checkbox"
                        checked={item.isActive}
                        onChange={(e) =>
                          updateCultivarLocal(item.slug, (c) => ({
                            ...c,
                            isActive: e.target.checked,
                          }))
                        }
                        className="rounded border-stone-300 text-emerald-700"
                      />
                      Visible
                    </label>
                  </div>

                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-emerald-700 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-900 hover:bg-emerald-100">
                    <span>
                      {uploadingSlug === item.slug
                        ? "Compressing & Uploading…"
                        : "Upload Photo (Auto <80 KB WebP)"}
                    </span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      disabled={uploadingSlug === item.slug}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = "";
                        void handleUploadPhoto(item.slug, file);
                      }}
                      className="sr-only"
                    />
                  </label>
                </div>
              </div>

              {/* Editable Name, Benefit, MOQ, Base Price & Slabs */}
              <div className="mt-4 space-y-3 border-t border-stone-200 pt-3">
                <div>
                  <label
                    htmlFor={`name-${item.slug}`}
                    className="block text-[11px] font-bold text-stone-600"
                  >
                    Product Name (Display Title)
                  </label>
                  <input
                    id={`name-${item.slug}`}
                    type="text"
                    value={item.name}
                    onChange={(e) =>
                      updateCultivarLocal(item.slug, (c) => ({
                        ...c,
                        name: e.target.value,
                      }))
                    }
                    className="mt-1 w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs font-bold text-stone-900"
                  />
                </div>

                <div>
                  <label
                    htmlFor={`tag-${item.slug}`}
                    className="block text-[11px] font-bold text-stone-600"
                  >
                    1-Line Benefit / Description
                  </label>
                  <input
                    id={`tag-${item.slug}`}
                    type="text"
                    value={item.varietyTag}
                    onChange={(e) =>
                      updateCultivarLocal(item.slug, (c) => ({
                        ...c,
                        varietyTag: e.target.value,
                      }))
                    }
                    className="mt-1 w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs text-stone-800"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor={`moq-${item.slug}`}
                      className="block text-[11px] font-bold text-stone-600"
                    >
                      Min. Qty (MOQ {item.unitLabel}s)
                    </label>
                    <input
                      id={`moq-${item.slug}`}
                      type="number"
                      min={1}
                      value={item.moq}
                      onChange={(e) =>
                        updateCultivarLocal(item.slug, (c) => ({
                          ...c,
                          moq: Math.max(1, Math.floor(Number(e.target.value) || 1)),
                        }))
                      }
                      className="mt-1 w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs font-bold tabular-nums"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor={`base-price-${item.slug}`}
                      className="block text-[11px] font-bold text-stone-600"
                    >
                      Base Price (₹ / {item.unitLabel})
                    </label>
                    <input
                      id={`base-price-${item.slug}`}
                      type="number"
                      min={1}
                      step="0.5"
                      value={item.basePriceInr}
                      onChange={(e) =>
                        updateCultivarLocal(item.slug, (c) => ({
                          ...c,
                          basePriceInr: Number(e.target.value) || 0,
                        }))
                      }
                      className="mt-1 w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs font-bold tabular-nums"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wide text-stone-600">
                      Quantity Price Slabs
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        updateCultivarLocal(item.slug, (c) => {
                          const last = c.priceSlabs[c.priceSlabs.length - 1];
                          const nextMin = (last?.minQty ?? c.moq) * 2;
                          return {
                            ...c,
                            priceSlabs: [
                              ...c.priceSlabs,
                              {
                                minQty: nextMin,
                                maxQty: null,
                                unitPriceInr: Math.max(
                                  1,
                                  Math.round(
                                    (last?.unitPriceInr ?? c.basePriceInr) * 0.9
                                  )
                                ),
                                tierLabel: `Bulk (${nextMin}+)`,
                              },
                            ],
                          };
                        })
                      }
                      className="text-[11px] font-bold text-emerald-800 hover:underline"
                    >
                      + Add Tier
                    </button>
                  </div>

                  {item.priceSlabs.map((slab, idx) => (
                    <div
                      key={`${item.slug}-slab-${idx}`}
                      className="grid grid-cols-12 items-center gap-1.5 rounded-lg border border-stone-200 bg-stone-50 p-1.5 text-xs"
                    >
                      <input
                        aria-label="Tier label"
                        type="text"
                        value={slab.tierLabel}
                        onChange={(e) =>
                          updateCultivarLocal(item.slug, (c) => ({
                            ...c,
                            priceSlabs: c.priceSlabs.map((s, sIdx) =>
                              sIdx === idx
                                ? { ...s, tierLabel: e.target.value }
                                : s
                            ),
                          }))
                        }
                        className="col-span-5 rounded border border-stone-300 bg-white px-2 py-1 text-[11px]"
                      />
                      <input
                        aria-label="Min quantity"
                        type="number"
                        min={1}
                        value={slab.minQty}
                        onChange={(e) =>
                          updateCultivarLocal(item.slug, (c) => ({
                            ...c,
                            priceSlabs: c.priceSlabs.map((s, sIdx) =>
                              sIdx === idx
                                ? {
                                    ...s,
                                    minQty: Math.max(
                                      1,
                                      Math.floor(Number(e.target.value) || 1)
                                    ),
                                  }
                                : s
                            ),
                          }))
                        }
                        className="col-span-3 rounded border border-stone-300 bg-white px-2 py-1 text-right text-[11px] tabular-nums"
                      />
                      <input
                        aria-label="Unit price INR"
                        type="number"
                        min={1}
                        step="0.5"
                        value={slab.unitPriceInr}
                        onChange={(e) =>
                          updateCultivarLocal(item.slug, (c) => ({
                            ...c,
                            priceSlabs: c.priceSlabs.map((s, sIdx) =>
                              sIdx === idx
                                ? {
                                    ...s,
                                    unitPriceInr: Number(e.target.value) || 0,
                                  }
                                : s
                            ),
                          }))
                        }
                        className="col-span-3 rounded border border-stone-300 bg-white px-2 py-1 text-right text-[11px] font-bold tabular-nums"
                      />
                      {item.priceSlabs.length > 1 ? (
                        <button
                          type="button"
                          title="Remove tier"
                          onClick={() =>
                            updateCultivarLocal(item.slug, (c) => ({
                              ...c,
                              priceSlabs: c.priceSlabs.filter(
                                (_, sIdx) => sIdx !== idx
                              ),
                            }))
                          }
                          className="col-span-1 text-center font-bold text-red-700 hover:bg-red-50"
                        >
                          ✕
                        </button>
                      ) : (
                        <span className="col-span-1" />
                      )}
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  disabled={savingSlug === item.slug}
                  onClick={() => handleSaveCultivar(item)}
                  className="w-full rounded-xl bg-emerald-800 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-900 disabled:bg-stone-300"
                >
                  {savingSlug === item.slug
                    ? "Saving Product & Prices…"
                    : "Save Product & Prices"}
                </button>
              </div>
            </div>
          ))}
        </section>
      )}

      {/* TAB 2: Stock & Batches */}
      {activeTab === "batches" && (
        <section className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-stone-900">
              Production Batches ({batches.length})
            </h2>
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
      )}

      {/* TAB 3: Quotes & Leads */}
      {activeTab === "leads" && (
        <div className="space-y-6">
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
                      <th className="px-3 py-2">Organization / Buyer</th>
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
        </div>
      )}
    </div>
  );
}
