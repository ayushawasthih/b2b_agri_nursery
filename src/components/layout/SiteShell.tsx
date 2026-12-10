import Link from "next/link";
import type { ReactNode } from "react";

export type NavRoute =
  | "catalog"
  | "dpr-vault"
  | "contract-farming"
  | "proforma";

interface SiteHeaderProps {
  activeRoute: NavRoute;
  title?: string;
  subtitle?: string;
  rightSlot?: ReactNode;
}

const NAV_ITEMS: ReadonlyArray<{
  id: NavRoute;
  href: string;
  label: string;
}> = [
  { id: "catalog", href: "/", label: "All Plants & Seeds" },
  {
    id: "dpr-vault",
    href: "/dpr-vault",
    label: "Farm Profit & Subsidy Calculator",
  },
  {
    id: "contract-farming",
    href: "/contract-farming",
    label: "Contract & Dealer Rates",
  },
  { id: "proforma", href: "/proforma", label: "Instant Price Quote" },
];

export function SiteHeader({
  activeRoute,
  title = "All Plants & Seeds — Direct From Our Farm",
  subtitle = "Hi-Tech Farm Nursery",
  rightSlot,
}: SiteHeaderProps) {
  return (
    <>
      <div className="print:hidden border-b border-emerald-950/20 bg-emerald-950 px-4 py-2 text-xs text-emerald-100">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
          <p className="font-medium">
            Direct Farm Nursery · Bulk Fruit Plants, Vegetable Seedlings &amp;
            Seeds for Farmers, Orchards &amp; FPOs
          </p>
          <span className="rounded bg-emerald-900 px-2 py-0.5 text-[11px] font-semibold text-emerald-200">
            Minimum Lot Orders · Safe Farm-Gate Truck Delivery
          </span>
        </div>
      </div>

      <header className="print:hidden border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div>
            <Link
              href="/"
              className="text-[11px] font-bold uppercase tracking-widest text-emerald-800 hover:underline"
            >
              {subtitle}
            </Link>
            <h1 className="text-xl font-extrabold tracking-tight text-stone-900 sm:text-2xl">
              {title}
            </h1>
          </div>

          <nav
            aria-label="Primary Navigation"
            className="flex flex-wrap items-center gap-2 text-xs font-semibold"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = item.id === activeRoute;
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  className={`rounded-lg border px-3 py-2 transition ${
                    isActive
                      ? "border-emerald-800 bg-emerald-800 text-white shadow-sm"
                      : "border-stone-300 bg-white text-stone-700 hover:bg-stone-50"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
            {rightSlot}
          </nav>
        </div>
      </header>
    </>
  );
}

export function SiteFooter() {
  return (
    <footer className="print:hidden border-t border-stone-200 bg-white">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-6 text-xs text-stone-600 sm:px-6">
        <div>
          <p className="font-bold text-stone-900">Hi-Tech Farm Nursery</p>
          <p className="mt-0.5 text-[11px] text-stone-500">
            Bulk Farm Supply Only · Healthy Grafted Plants, Vegetable Trays &amp;
            Seeds · Multi-Shelf Truck Delivery Across India
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-[11px] font-semibold">
          <Link href="/" className="hover:text-emerald-800 hover:underline">
            All Plants &amp; Seeds
          </Link>
          <Link
            href="/dpr-vault"
            className="hover:text-emerald-800 hover:underline"
          >
            Farm Profit &amp; Subsidy Calculator
          </Link>
          <Link
            href="/contract-farming"
            className="hover:text-emerald-800 hover:underline"
          >
            Contract &amp; Dealer Rates
          </Link>
          <Link
            href="/proforma"
            className="hover:text-emerald-800 hover:underline"
          >
            Instant Price Quote
          </Link>
          <Link
            href="/admin/batches"
            className="text-stone-400 hover:text-stone-700 hover:underline"
          >
            Nursery Ops
          </Link>
        </div>
      </div>
    </footer>
  );
}
