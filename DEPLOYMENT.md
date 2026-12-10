# Hostinger Web Premium Deployment Runbook (Zero-SSH)

Designed for **Hostinger Web Premium** (1 CPU, 2 GB RAM, 80 NPROC, MySQL/MariaDB, no heavy Chromium/Prisma binaries).

## 1. Create MySQL Database & Import Schema (phpMyAdmin)
1. In **hPanel → Databases → Management**, create a MySQL database and user; note `DB_HOST` (usually `127.0.0.1` or `localhost`), `DB_NAME`, `DB_USER`, and `DB_PASSWORD`.
2. Open **phpMyAdmin**, select the new database, click **Import**, and upload [`drizzle/0000_init.sql`](drizzle/0000_init.sql).
   - Creates `cultivars`, `production_batches`, `price_slabs`, `proforma_inquiries`, and `distributor_leads` with `utf8mb4_unicode_ci` and composite indexes.

## 2. Configure Node.js App & Environment Variables in hPanel
1. In **hPanel → Websites → Node.js** (or Git/File Manager deployment):
   - Set **Node.js version** to `22` (matches `.nvmrc`; Node `>=20.0.0` supported).
   - Set **Build command**: `npm ci && npm run build`
   - Set **Start command**: `npm run start`
2. Add the environment variables from `.env.example` in hPanel:
   - `DB_HOST`, `DB_PORT` (`3306`), `DB_USER`, `DB_PASSWORD`, `DB_NAME` *(discrete properties safely handle `@`, `#`, `%` in passwords)*
   - `ADMIN_SECRET_TOKEN` *(generate a 32+ char random string)*
   - `NEXT_PUBLIC_SITE_URL` *(your canonical `https://...` domain for `sitemap.xml` and `robots.txt`)*
   - `NEXT_PUBLIC_WHATSAPP_NUMBER` *(12-digit India WhatsApp desk number, e.g. `9198XXXXXXXX`)*
   - Optional: `DISTRIBUTOR_ACCESS_PIN`

## 3. Seed Catalog & Verify Health Checks
1. **Verify DB-free keep-warm endpoint**:
   ```bash
   curl -i https://your-domain.in/api/health
   # Expect: 200 OK {"ok":true,"status":"ok","timestamp":"..."}
   ```
2. **Verify MySQL pool connectivity (`SELECT 1` with 3s timeout)**:
   ```bash
   curl -i "https://your-domain.in/api/health?db=1"
   # Expect: 200 OK {"ok":true,"db":"connected","timestamp":"..."}
   ```
3. **Seed canonical 12 cultivars, batches & slabs (zero-SSH)**:
   - Either open `https://your-domain.in/admin/batches`, paste `ADMIN_SECRET_TOKEN`, and click **Seed Catalog to MySQL**, or call:
     ```bash
     curl -X POST https://your-domain.in/api/admin/seed \
       -H "x-admin-token: YOUR_ADMIN_SECRET_TOKEN"
     ```
   - Alternatively, if SSH is available, run `npm run db:seed`.

## 4. Keep-Warm Cron / UptimeRobot (Prevent Cold Starts)
- Configure a **5-minute HTTP monitor** (UptimeRobot or hPanel Cron) targeting:
  `https://your-domain.in/api/health`
- Do **not** point the 5-minute monitor to `?db=1` so routine keep-warm pings never consume MySQL connections (`connectionLimit: 3`).

## 5. Cache Revalidation After Batch Updates
- After editing `production_batches` or `price_slabs` via `/admin/batches` or phpMyAdmin, trigger `POST /api/admin/revalidate` with `x-admin-token` (or click **Revalidate ISR Tag** in `/admin/batches`) to immediately refresh `/` and `/catalog/[slug]`.
