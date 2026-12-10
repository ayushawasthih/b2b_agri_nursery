"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import {
  getFarmPhoneFormatted,
  getFarmTelHref,
  getWhatsAppVideoTourUrl,
} from "@/lib/format";
import { KISAN_UI, useKisanI18n } from "@/lib/kisan-i18n";

export type NavRoute =
  | "catalog"
  | "dpr-vault"
  | "contract-farming"
  | "proforma";

interface SiteHeaderProps {
  activeRoute?: NavRoute;
  title?: string;
  subtitle?: string;
  rightSlot?: ReactNode;
}

export function SiteHeader({ title, subtitle }: SiteHeaderProps) {
  const { lang, toggleLang, t } = useKisanI18n();
  const [callModalOpen, setCallModalOpen] = useState(false);

  useEffect(() => {
    if (!callModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setCallModalOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [callModalOpen]);

  const phoneDisplay = getFarmPhoneFormatted();
  const telHref = getFarmTelHref();
  const videoTourHref = getWhatsAppVideoTourUrl(lang);

  return (
    <>
      <header className="print:hidden sticky top-0 z-30 border-b border-stone-200/90 bg-[#FAF8F2]/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-3 sm:px-6">
          {/* 1. Nursery Brand */}
          <Link href="/" className="min-w-0 flex-1">
            <span className="block truncate text-lg font-extrabold tracking-tight text-[#1C1917] sm:text-xl">
              {title ? title : t(KISAN_UI.brandTitle)}
            </span>
            <span className="block truncate text-xs font-semibold text-emerald-800 sm:text-sm">
              {subtitle ? subtitle : t(KISAN_UI.brandSubtitle)}
            </span>
          </Link>

          {/* 2 & 3. Language Toggle + Call Us Button (48px+ thumb targets) */}
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={toggleLang}
              aria-label="Toggle Hindi and English"
              className="min-h-[48px] rounded-2xl border border-stone-300 bg-white px-3.5 py-2 text-sm font-bold text-[#1C1917] shadow-sm transition hover:bg-stone-100 active:scale-[0.98]"
            >
              {t(KISAN_UI.langToggleLabel)}
            </button>

            <button
              type="button"
              onClick={() => setCallModalOpen(true)}
              className="min-h-[48px] rounded-2xl bg-emerald-700 px-4 py-2 text-sm font-extrabold text-white shadow-sm transition hover:bg-emerald-800 active:scale-[0.98]"
            >
              {t(KISAN_UI.callBtn)}
            </button>
          </div>
        </div>
      </header>

      {/* Call + WhatsApp Video Call Modal */}
      {callModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="call-modal-title"
          className="print:hidden fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-3 sm:items-center"
          onClick={() => setCallModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-3xl border border-stone-200 bg-white p-5 shadow-2xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="inline-block rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800">
                  {t(KISAN_UI.heroBadge)}
                </span>
                <h2
                  id="call-modal-title"
                  className="mt-2 text-xl font-extrabold text-[#1C1917]"
                >
                  {t(KISAN_UI.callModalTitle)}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setCallModalOpen(false)}
                className="min-h-[44px] min-w-[44px] rounded-2xl border border-stone-200 bg-stone-50 px-3 text-sm font-bold text-stone-700 hover:bg-stone-100"
              >
                ✕
              </button>
            </div>

            <p className="mt-2 text-base leading-relaxed text-stone-700">
              {t(KISAN_UI.callModalDesc)}
            </p>

            <div className="mt-4 rounded-2xl border border-stone-200 bg-[#FAF8F2] px-4 py-3 text-center">
              <p className="text-xs font-semibold text-stone-600">
                {lang === "hi"
                  ? "फार्म बुकिंग हेल्पलाइन (सुबह 8 – शाम 7)"
                  : "Farm Booking Desk (8 AM – 7 PM)"}
              </p>
              <p className="mt-0.5 text-xl font-extrabold tracking-wide text-[#1C1917] tabular-nums">
                {phoneDisplay}
              </p>
            </div>

            <div className="mt-4 space-y-2.5">
              <a
                href={telHref}
                className="flex min-h-[52px] w-full items-center justify-center rounded-2xl bg-emerald-700 px-5 py-3 text-base font-extrabold text-white shadow-sm transition hover:bg-emerald-800"
              >
                {t(KISAN_UI.callDirectBtn)}
              </a>
              <a
                href={videoTourHref}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-[52px] w-full items-center justify-center rounded-2xl border-2 border-emerald-700 bg-emerald-50 px-5 py-3 text-base font-extrabold text-emerald-900 transition hover:bg-emerald-100"
              >
                {t(KISAN_UI.whatsappVideoBtn)}
              </a>
              <button
                type="button"
                onClick={() => setCallModalOpen(false)}
                className="min-h-[48px] w-full rounded-2xl border border-stone-300 bg-white px-4 py-2.5 text-sm font-bold text-stone-700 hover:bg-stone-50"
              >
                {t(KISAN_UI.closeLabel)}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export function SiteFooter() {
  const { lang, t } = useKisanI18n();

  return (
    <footer className="print:hidden border-t border-stone-200 bg-white/90">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 text-sm text-stone-600 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <p className="font-extrabold text-[#1C1917]">
            {t(KISAN_UI.brandTitle)}
          </p>
          <p className="mt-0.5 text-xs text-stone-500">
            {lang === "hi"
              ? "NHB प्रमाणित फार्म नर्सरी · कलमी फल पौधे, सब्ज़ी पौध व खेत के बीज · पूरे भारत में सुरक्षित डिलीवरी"
              : "NHB Certified Farm Nursery · Bulk Fruit Plants, Vegetable Seedlings & Seeds · Safe Truck Delivery Across India"}
          </p>
        </div>

        <nav
          aria-label="Secondary & Institutional Links"
          className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-semibold text-stone-600"
        >
          <Link
            href="/?view=table#quick-boq-matrix"
            className="hover:text-emerald-800 hover:underline"
          >
            {lang === "hi" ? "तेज़ रेट तालिका (Price Table)" : "Fast Price-List Table"}
          </Link>
          <Link
            href="/dpr-vault"
            className="hover:text-emerald-800 hover:underline"
          >
            {lang === "hi"
              ? "सब्सिडी व मुनाफ़ा कैलकुलेटर"
              : "Subsidy & Profit Calculator"}
          </Link>
          <Link
            href="/contract-farming"
            className="hover:text-emerald-800 hover:underline"
          >
            {lang === "hi" ? "डीलर थोक रेट" : "Dealer Bulk Rates"}
          </Link>
          <Link
            href="/proforma"
            className="hover:text-emerald-800 hover:underline"
          >
            {lang === "hi" ? "प्रोफॉर्मा बिल पेज" : "Full Proforma Page"}
          </Link>
          <Link
            href="/admin/batches"
            className="text-stone-400 hover:text-stone-700 hover:underline"
          >
            Nursery Ops
          </Link>
        </nav>
      </div>
    </footer>
  );
}
