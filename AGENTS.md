# AGENTS.md — Commercial B2B Agri-Nursery Platform

## Business Invariants
- Pure large-scale B2B wholesale only (orchardists, FPOs, sub-nurseries, tenders).
- Enforce MOQs on all SKUs (e.g., 500+ grafted saplings, 50+ plug trays, 25kg+ seeds).
- No retail single-item cart, no courier COD. Checkout produces a GST Proforma Quote + WhatsApp/DB booking inquiry.

## Zero-Lag Hostinger Web Premium Constraints (1 CPU, 2 GB RAM, 80 NPROC)
- Stack: Next.js (App Router), TypeScript (strict), Tailwind CSS, Drizzle ORM + mysql2 (pool `connectionLimit: 3`). Do NOT use Prisma (heavy engine binary).
- Set `images: { unoptimized: true }` in `next.config.mjs`; serve pre-compressed `<80 KB` WebP images only.
- Public catalog and BOQ pages MUST be statically cached / ISR (`revalidateTag('batches')`). Never use `force-dynamic` on public routes.
- Run all acreage-to-sapling math, slab discounts, and truckload polybag cube calculations 100% client-side in pure TypeScript modules (`src/lib/calc/`).
- Keep `/api/health` returning `200 OK` with zero DB queries for 5-minute keep-warm pings.

## Commands & Verification
- Dev: `npm run dev` | Typecheck: `npx tsc --noEmit` | Build: `npm run build`
- Every task must pass `npm run build` with zero TypeScript errors before completion.