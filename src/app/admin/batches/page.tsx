import type { Metadata } from "next";
import { AdminBatchesConsole } from "@/components/admin/AdminBatchesConsole";

export const metadata: Metadata = {
  title: "Dispatch Ops Console | Hi-Tech Nursery",
  robots: {
    index: false,
    follow: false,
  },
};

export default function AdminBatchesPage() {
  return (
    <div className="min-h-screen bg-stone-50 px-4 py-8 text-stone-900 sm:px-6">
      <div className="mx-auto max-w-6xl space-y-6">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-emerald-800">
            Internal Nursery Dispatch Operations
          </p>
          <h1 className="text-2xl font-extrabold text-stone-900">
            Nursery Admin — Prices, Photos &amp; Batch Console
          </h1>
          <p className="mt-1 text-xs text-stone-600">
            Sign in with your admin username and password. Changes purge the
            &ldquo;batches&rdquo; ISR cache tag immediately.
          </p>
        </div>
        <AdminBatchesConsole />
      </div>
    </div>
  );
}
