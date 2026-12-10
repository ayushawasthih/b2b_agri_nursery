# Kisan Hi-Tech Nursery — Commercial B2B Agri-Nursery Platform

Hindi-first, Kisan-friendly bulk horticulture nursery platform built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, and **Drizzle ORM + mysql2** (`connectionLimit: 3`) for Hostinger Web Premium (1 CPU, 2 GB RAM, 80 NPROC).

## Key Features
- **Hindi-First 1-Tap Experience (`/`)**: Defaults to सरल हिंदी (`htn_lang_v1` in `localStorage`) with a 1-tap `English` / `🇮🇳 हिंदी` toggle, 4 visual plant category tiles, 1-tap farm acreage pills (`1`, `2`, `5`, `10` acres), and 3-fact plant cards.
- **Same-Screen Kisan Parchi Quote Slip**: Sticky quote bar opens an inline 3-box modal (`Name`, `Mobile / WhatsApp`, `Village / District`) with optional GST/FPO billing, persists server-validated quotes (`POST /api/proforma`), generates a printable A4 slip, and launches WhatsApp booking.
- **Client-Side Calculators (`src/lib/calc/`)**: Zero-server-roundtrip acreage sizing (`+5%` gap-fill buffer), tiered MOQ slab pricing, multi-deck truckload estimation, and 5-year orchard subsidy/profit planning (`/dpr-vault`).
- **Static / ISR Public Routes**: `/`, `/catalog/[slug]`, `/proforma`, `/dpr-vault`, `/contract-farming`, `/sitemap.xml`, and `/robots.txt` render statically with 1-hour ISR revalidation (`revalidateTag("batches")`).
- **Admin & Distributor Security**: Timing-safe token/PIN verification (`ADMIN_SECRET_TOKEN`, `DISTRIBUTOR_ACCESS_PIN` fail-closed in production) and bounded IP rate limiting (`5` failed admin auth attempts / `15` min -> `429`).

## Local Setup

1. **Install dependencies** (Node `>=20.0.0`, see `.nvmrc`):
   ```bash
   npm ci
   ```
2. **Configure environment** (optional for local demo mode — catalog falls back to `src/lib/seed-data.ts` when MySQL is unconfigured):
   ```bash
   cp .env.example .env.local
   ```
   Fill in `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `ADMIN_SECRET_TOKEN`, `DISTRIBUTOR_ACCESS_PIN`, `NEXT_PUBLIC_SITE_URL`, and `NEXT_PUBLIC_WHATSAPP_NUMBER`.
3. **Initialize & seed MySQL** (when using MySQL):
   - Import `drizzle/0000_init.sql` into your MySQL database.
   - Run `npm run db:seed` (or trigger `POST /api/admin/seed` with `x-admin-token`).
4. **Run locally**:
   ```bash
   npm run dev
   ```

## Verification Commands
```bash
npx tsc --noEmit
npm run build
npm run start
```

See [DEPLOYMENT.md](DEPLOYMENT.md) for Hostinger Web Premium deployment and keep-warm cron setup (`/api/health`).
