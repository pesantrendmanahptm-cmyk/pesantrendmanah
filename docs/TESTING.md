# TESTING GUIDE — PesanTrendManah

## 1. Unit & Workflow Testing (Vitest)

Konfigurasi berada di `vitest.config.mjs` dan seluruh test berada di `tests/*.test.js`.

Menjalankan seluruh test:

```bash
npm run test
```

Mode watch saat pengembangan:

```bash
npm run test:watch
```

### Cakupan Test (5 File, 29 Test Case)

1. **`tests/permissions.test.js` (12 test)**
   - Matriks izin 4 role (`super_admin`, `coach`, `member`, `guest`).
   - Pemblokiran Guest pada rute internal, scoring, dan toko/pesanan.
   - Pengalihan otomatis sesuai role setelah login dan penolakan dari `/login` & `/register` bila sudah login.
   - Blokir akun nonaktif (`inactive` / `suspended`).
   - Isolasi kepemilikan data atlet, sesi scoring, pesanan toko, dan perlindungan akun Super Admin terhadap Pelatih.
2. **`tests/scoring-engine.test.js` (5 test)**
   - Resolusi nilai panah `X`, `10`–`1`, `M` dan penolakan nilai yang dilarang aturan disiplin.
   - Pemetaan koordinat tap target konsentris ke ring skor untuk target 10-cincin dan 6-cincin.
   - Akumulasi per end, running total, jumlah X/10/Miss, `undoLastArrow`, dan `editArrowInEnds`.
3. **`tests/shop-integrity.test.js` (2 test)**
   - Kalkulasi subtotal keranjang IDR di server, deteksi stok kurang, dan aturan transisi status pesanan.
4. **`tests/formatters-and-schemas.test.js` (5 test)**
   - Format mata uang IDR, tanggal `DD/MM/YYYY` (`Asia/Jakarta`), dan skema validasi Zod.
5. **`tests/workflows.test.js` (5 test)**
   - Alur autentikasi login/register dummy store, isolasi data lintas role, CRUD anggota/pelatih/latihan, siklus sesi scoring + leaderboard, dan keranjang -> checkout atomik -> verifikasi pembayaran admin.

---

## 2. Pemeriksaan Lint & Build Produksi

```bash
npm run lint
npm run build
```

---

## 3. Catatan Browser / End-to-End Verification

Pemeriksaan visual telah divalidasi langsung terhadap render screenshot dari Figma MCP (`01 · Beranda Publik`, `02 · Dasbor Super Admin`, `03 · Sistem Skor Panahan`, `04 · Katalog Toko`, `Keranjang Belanja`, dan `Hasil Skor X`). Pemeriksaan browser interaktif langsung (`Chrome DevTools` / Playwright) belum dijalankan pada sesi ini karena koneksi Chrome remote debugging (`DevToolsActivePort`) belum aktif di mesin lokal.
