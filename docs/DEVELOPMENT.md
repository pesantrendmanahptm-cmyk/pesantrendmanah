# DEVELOPMENT GUIDE — PesanTrendManah

## 1. Aturan Teknologi Proyek

- **Framework:** Next.js 16 App Router + React 19
- **Bahasa Aplikasi:** **JavaScript dan JSX murni** (dilarang membuat file `.ts` / `.tsx` atau sintaks TypeScript)
- **Styling:** Tailwind CSS v4 (`@tailwindcss/turbopack`) + Lucide React
- **Validasi:** Zod + React Hook Form (`@hookform/resolvers`)
- **Backend & Database:** Next.js Route Handlers / Server Actions + Supabase (`@supabase/ssr`, `@supabase/supabase-js`)
- **Testing:** Vitest

---

## 2. Konfigurasi Environment

Buat atau lengkapi file `.env.local` pada root proyek (file ini otomatis diabaikan oleh `.gitignore`):

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-public-key
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-secret-key
NEXT_PUBLIC_APP_URL=http://localhost:3000
PTM_ENABLE_DEV_DEMO_MODE=true
```

Variabel penting:
- `NEXT_PUBLIC_SUPABASE_URL`: URL proyek Supabase Anda.
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`: Anon/public key Supabase.
- `SUPABASE_SERVICE_ROLE_KEY`: Service role secret key (KHUSUS server; jangan pernah diberi prefix `NEXT_PUBLIC_`).
- `NEXT_PUBLIC_APP_URL`: URL aplikasi lokal (`http://localhost:3000`).
- `PTM_ENABLE_DEV_DEMO_MODE`: Set `true` khusus development lokal ketika Supabase belum dihubungkan. Di produksi atau saat Supabase sudah aktif, mode demo otomatis nonaktif.

---

## 3. Struktur Folder Modular

```text
src/
  app/                  # Next.js App Router pages & API routes
  components/ui/        # Komponen UI reusable (Button, Card, Badge, Input, dll.)
  features/             # Domain modules (scoring, shop, auth, members, dll.)
  hooks/                # Custom React hooks
  lib/
    auth/               # Session resolver & dev demo actor helper
    permissions/        # Single source of truth RBAC constants, matrix, server guards
    supabase/           # Config check, browser client, server client, admin client
    utils/              # Class merging (cn) & formatter (IDR, DD/MM/YYYY Asia/Jakarta)
  repositories/         # Layer akses database Supabase
  schemas/              # Skema validasi Zod per domain
  services/             # Orkestrasi logika bisnis & audit logs
  proxy.js              # Next.js 16 request proxy untuk sesi & proteksi rute
database/
  migrations/           # Migrasi SQL idempoten + RLS + fungsi PostgreSQL
  seeds/                # Seed data development
docs/                   # Dokumentasi arsitektur, Figma audit, role matrix, DB, testing
tests/                  # Unit tests Vitest
```

---

## 4. Perintah Utama

```bash
npm install      # Instal seluruh dependensi
npm run dev      # Jalankan server development Next.js
npm run lint     # Jalankan ESLint
npm run test     # Jalankan unit test Vitest
npm run build    # Bangun aplikasi produksi Next.js
```
