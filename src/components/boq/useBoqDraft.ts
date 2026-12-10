"use client";

import { useCallback, useEffect, useState } from "react";
import type { CatalogCultivar } from "@/lib/catalog-types";

export const BOQ_STORAGE_KEY = "htn_boq_draft_v1";
const BOQ_SYNC_EVENT = "htn-boq-updated";

export interface BoqDraftLine {
  slug: string;
  quantity: number;
  selectedBatchCode?: string;
  acresNote?: string;
}

export type BoqDraftMap = Record<string, BoqDraftLine>;

function readStoredBoq(): BoqDraftMap {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(BOQ_STORAGE_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }
    const clean: BoqDraftMap = {};
    for (const [slug, entry] of Object.entries(parsed)) {
      if (
        entry &&
        typeof entry === "object" &&
        "quantity" in entry &&
        typeof (entry as { quantity: unknown }).quantity === "number" &&
        Number.isFinite((entry as { quantity: number }).quantity) &&
        (entry as { quantity: number }).quantity > 0
      ) {
        const typed = entry as BoqDraftLine;
        clean[slug] = {
          slug,
          quantity: Math.floor(typed.quantity),
          selectedBatchCode:
            typeof typed.selectedBatchCode === "string"
              ? typed.selectedBatchCode
              : undefined,
          acresNote:
            typeof typed.acresNote === "string" ? typed.acresNote : undefined,
        };
      }
    }
    return clean;
  } catch {
    return {};
  }
}

function writeStoredBoq(next: BoqDraftMap): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(BOQ_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(BOQ_SYNC_EVENT));
  } catch {
    // Ignore storage quota errors in restricted browsing modes
  }
}

export function useBoqDraft() {
  const [linesBySlug, setLinesBySlug] = useState<BoqDraftMap>({});
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setLinesBySlug(readStoredBoq());
    setHydrated(true);

    const handleSync = () => {
      setLinesBySlug(readStoredBoq());
    };
    window.addEventListener("storage", handleSync);
    window.addEventListener(BOQ_SYNC_EVENT, handleSync);
    return () => {
      window.removeEventListener("storage", handleSync);
      window.removeEventListener(BOQ_SYNC_EVENT, handleSync);
    };
  }, []);

  const updateDraft = useCallback((updater: (prev: BoqDraftMap) => BoqDraftMap) => {
    setLinesBySlug((prev) => {
      const next = updater(prev);
      writeStoredBoq(next);
      return next;
    });
  }, []);

  const setLineQuantity = useCallback(
    (
      slug: string,
      quantity: number,
      meta?: { selectedBatchCode?: string; acresNote?: string }
    ) => {
      const sanitized = Number.isFinite(quantity) ? Math.max(0, Math.floor(quantity)) : 0;
      updateDraft((prev) => {
        if (sanitized <= 0) {
          const next = { ...prev };
          delete next[slug];
          return next;
        }
        const existing = prev[slug];
        return {
          ...prev,
          [slug]: {
            slug,
            quantity: sanitized,
            selectedBatchCode:
              meta?.selectedBatchCode ?? existing?.selectedBatchCode,
            acresNote: meta?.acresNote ?? existing?.acresNote,
          },
        };
      });
    },
    [updateDraft]
  );

  const addMoqLot = useCallback(
    (cultivar: CatalogCultivar) => {
      const defaultBatch =
        cultivar.batches.find((b) => b.status === "ready")?.batchCode ??
        cultivar.batches[0]?.batchCode;
      updateDraft((prev) => {
        const existing = prev[cultivar.slug];
        const nextQty = existing
          ? existing.quantity + cultivar.moq
          : cultivar.moq;
        return {
          ...prev,
          [cultivar.slug]: {
            slug: cultivar.slug,
            quantity: nextQty,
            selectedBatchCode: existing?.selectedBatchCode ?? defaultBatch,
            acresNote: existing?.acresNote,
          },
        };
      });
    },
    [updateDraft]
  );

  const pushCalculatedQuantity = useCallback(
    (cultivar: CatalogCultivar, calculatedUnits: number, acresNote?: string) => {
      const snappedQty = Math.max(Math.ceil(calculatedUnits), cultivar.moq);
      const defaultBatch =
        cultivar.batches.find((b) => b.status === "ready")?.batchCode ??
        cultivar.batches[0]?.batchCode;
      updateDraft((prev) => ({
        ...prev,
        [cultivar.slug]: {
          slug: cultivar.slug,
          quantity: snappedQty,
          selectedBatchCode:
            prev[cultivar.slug]?.selectedBatchCode ?? defaultBatch,
          acresNote,
        },
      }));
      return snappedQty;
    },
    [updateDraft]
  );

  const setLineBatch = useCallback(
    (slug: string, batchCode: string) => {
      updateDraft((prev) => {
        const existing = prev[slug];
        if (!existing) return prev;
        return {
          ...prev,
          [slug]: {
            ...existing,
            selectedBatchCode: batchCode,
          },
        };
      });
    },
    [updateDraft]
  );

  const removeLine = useCallback(
    (slug: string) => {
      updateDraft((prev) => {
        const next = { ...prev };
        delete next[slug];
        return next;
      });
    },
    [updateDraft]
  );

  const clearDraft = useCallback(() => {
    updateDraft(() => ({}));
  }, [updateDraft]);

  return {
    linesBySlug,
    activeLines: Object.values(linesBySlug),
    hydrated,
    setLineQuantity,
    addMoqLot,
    pushCalculatedQuantity,
    setLineBatch,
    removeLine,
    clearDraft,
  };
}
