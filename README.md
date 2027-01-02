# KelolaKerja

Aplikasi web **HRIS & Operasional ISP** berbasis **React 19 + TypeScript + Vite 8 + Express** dengan dukungan **PWA (offline-first)**, **Tailwind CSS v4**, impor/ekspor **Excel & PDF**, pemetaan operasional **Leaflet**, pemindai **QR/Barcode**, dan proxy notifikasi **Telegram Bot**.

> Dokumentasi lengkap kebutuhan produk web tersedia di [`PRD.md`](./PRD.md), spesifikasi aplikasi Android Flutter tersedia di [`PRD_FLUTTER_ANDROID.md`](./PRD_FLUTTER_ANDROID.md), dan struktur arsitektur kode tersedia di [`ARCHITECTURE.md`](./ARCHITECTURE.md).

---

## Fitur Utama

- **Utama:** Ringkasan (Dashboard — halaman awal setelah login, lengkap dengan ekspor **PDF Ringkasan Eksekutif**), **Portal Karyawan** (wajib lengkapi profil & foto selfie kamera depan otomatis saat login pertama akun Karyawan, **verifikasi pencocokan wajah otomatis**, serta fitur **Ubah Profil**), Pusat Persetujuan Berjenjang, **Panduan Aplikasi Interaktif** (tombol *Panduan* di bar atas), Command Palette, Notifikasi.
- **Operasional:**
  - Jadwal Kerja (Shift) matriks bulanan & sinkron cuti/libur nasional.
  - Jadwal Pekerjaan (Tabel, Matriks, Kanban, Kalender Bulanan/Mingguan, Pengajuan NOC, Peta Operasional, Heatmap Beban Kerja, Checklist, Foto Bukti & TTD, Cetak SPK).
  - Penjualan & Proyek (**BoQ → Penawaran → PO Pelanggan → SPK → Invoice & Termin → Umur Piutang / AR Aging → Laba Proyek & HPP lengkap**).
  - Tiket & SLA (dengan animasi indikator severity & transisi status halus), PM & BAST Digital, Reimbursement, Pembelian Perangkat (PR), Rekap Payroll.
  - **Akuntansi (Double-Entry, 9 Tab):** Daftar Akun (COA standar ISP incl. `1106 PPN Masukan`), Jurnal Umum (manual & **Sinkron Otomatis** dari Kas Operasional, Invoice Proyek, Reimbursement Dibayar, Arsip Payroll, Penyusutan Aset, PO/GRN & Retur, serta HPP Stok/Opname), Buku Besar, Neraca Saldo, Laba Rugi & Neraca, **Rekonsiliasi Bank (Impor CSV & Auto-Match)**, **Anggaran vs Realisasi**, **Pajak (PPN Keluaran/Masukan & PPh 21)**, serta **Tutup Buku & Kunci Periode** (jurnal penutup otomatis ke Laba Ditahan).
  - **Laporan & Analitik:** Rekap pekerjaan & beban tim, **Analisis Komparatif Tiket SLA & PM per Divisi** (grafik kepatuhan, MTTR vs target, skor komposit), serta **Analisis Tren Absensi & Tingkat Kedisiplinan per Divisi** (tren harian/bulanan, ketepatan waktu, skor disiplin 0–100) — lengkap dengan ekspor **Excel (`.xlsx`)** multi-sheet dan **PDF**.
  - **7 Modul Operasional ISP:** Armada & BBM, Aset POP / ODP, IPAM & VLAN, RMA & Garansi, Kas Operasional, Vendor Upstream, serta K3 & Izin Kerja.
- **Master Data:** Data Pelanggan (+ aset terpasang / CMDB), Inventory & Aset (multi-gudang dengan **Zone / Rack / Bin**, **Batch & Expired**, Serial Number tersinkron saat transfer & RMA, QR Label & Scanner, Stock Opname, PO dengan **penerimaan parsial / GRN & retur**, Restock, Kartu Stok, **valuasi FIFO / LIFO / Moving Average**, serta **penyusutan & disposal aset**), Preset Jadwal Rutin, Dokumen & SOP.
- **SDM & Organisasi:** Struktur & Divisi, Data Karyawan (dilengkapi **thumbnail foto selfie & indikator kelengkapan profil**), Onboarding, KPI & Kontrak, Manajemen Cuti, Absensi (kamera depan otomatis + verifikasi wajah, termasuk ekspor **PDF Rekapitulasi Bulanan** berformat tabel dengan metadata & total), Log Audit, dan Hak Akses (RBAC 4 peran: **Admin, Supervisor, Finance, Karyawan** dengan dukungan **multi-peran** per akun & per karyawan yang tersinkron ke aplikasi Android).
- **UI & Pengalaman Pengguna:** Animasi pulse halus dan transisi hover pada lencana status persetujuan (approval) serta indikator keparahan tiket di seluruh tampilan daftar.

---

## Status Awal Aplikasi (Tanpa Data Simulasi)

Aplikasi dimulai dalam kondisi **bersih tanpa data simulasi hardcoded**:

- Seluruh master data (divisi, karyawan, gudang, pelanggan, preset shift, preset pekerjaan rutin, template PM, lokasi geofence, jadwal, tiket, inventaris, dan transaksi) dimulai **kosong (`[]`)**.
- Tanggal awal kalender, jadwal, cuti, absensi, dan tanggal bergabung karyawan mengikuti **tanggal & tahun berjalan** secara dinamis.
- Pada penggunaan pertama, buat **akun Admin pertama**, lalu setelah login aplikasi langsung membuka halaman **Ringkasan** (bagi peran tanpa izin akses Ringkasan seperti Karyawan secara default, pengguna diarahkan ke **Portal Karyawan** atau halaman pertama yang diizinkan).
- Konfigurasi sistem yang diperlukan agar aturan aplikasi berjalan tetap tersedia secara bawaan (matriks RBAC default, alur persetujuan default, jam kerja standar, aturan payroll default, dan jenis item inventaris dasar).

---

## Teknologi

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide React, Recharts, Leaflet, jsPDF, SheetJS (`xlsx`), `qrcode`, `html5-qrcode`, `vite-plugin-pwa`.
- **Server:** Express (`server.ts`, `server/api.ts`, `server/faceVerify.ts`) dengan middleware Vite di mode development (WebSocket HMR dinonaktifkan secara aman pada single-port/proxy environment) dan static serving `dist/` di mode production.
- **Penyimpanan:** PostgreSQL (`pg` melalui `server/pgdb.ts`) dengan fallback in-memory otomatis saat PostgreSQL belum aktif di lingkungan preview, serta fitur ekspor/impor backup JSON.

---

## Prasyarat

- **Node.js** versi `20.x` atau lebih baru (disarankan LTS `22.x`).
- **npm** versi `9.x` atau lebih baru (sudah termasuk dalam instalasi Node.js).
- Browser modern (Chrome, Edge, Firefox, Safari).

---

## Instalasi Otomatis (Auto-Install)

Gunakan script otomatis yang sudah disediakan agar pengecekan versi Node.js, pembuatan file `.env`, instalasi dependensi, dan build produksi berjalan dalam satu perintah.

### Linux / macOS

```bash
chmod +x install.sh
./install.sh
```

Opsi tambahan:

```bash
./install.sh --dev         # Install lalu langsung jalankan server development
./install.sh --start       # Install, build, lalu jalankan server production
./install.sh --with-lint   # Sertakan pengecekan TypeScript (npm run lint)
./install.sh --skip-build  # Lewati tahap build produksi

# Deploy VPS Linux dengan Domain + Nginx + SSL Let's Encrypt + Auto-Renewal + systemd:
./install.sh --domain hris.perusahaan.co.id --email admin@perusahaan.co.id
./install.sh --domain perusahaan.co.id --www --email admin@perusahaan.co.id --port 3000
```

### Windows

Klik dua kali file `install.bat`, atau jalankan lewat Command Prompt / PowerShell:

```bat
install.bat
```

Opsi tambahan:

```bat
install.bat --dev
install.bat --start
install.bat --with-lint
install.bat --skip-build
```

---

## Instalasi Manual

1. **Install dependensi**
   ```bash
   npm install
   ```

2. **Siapkan file environment (`.env`)**
   ```bash
   cp .env.example .env
   ```
   *(Di Windows: `copy .env.example .env`)*

3. **Build aplikasi**
   ```bash
   npm run build
   ```

4. **Jalankan pengecekan tipe (opsional)**
   ```bash
   npm run lint
   ```

---

## Konfigurasi Environment (`.env`)

Isi nilai berikut sesuai kebutuhan (semua bersifat opsional jika tidak memakai integrasi terkait):

```env
TELEGRAM_BOT_TOKEN=
TELEGRAM_DEFAULT_CHAT_ID=
GEMINI_API_KEY=
API_TOKEN_SECRET=
DATA_DB_PATH=
UPLOAD_DIR=
DATABASE_URL=
NINE_ROUTER_BASE_URL=
NINE_ROUTER_API_KEY=
NINE_ROUTER_MODEL=gemini-2.5-flash
```

| Variabel | Wajib | Keterangan |
| --- | --- | --- |
| `DATABASE_URL` | Disarankan (Produksi) | Koneksi PostgreSQL permanen (`server/pgdb.ts`). Jika kosong/tidak terjangkau, server memakai penyimpanan in-memory sementara. |
| `API_TOKEN_SECRET` | Disarankan (Produksi) | Kunci penandatanganan token sesi server. Jika kosong, server menggunakan kunci acak per restart. |
| `TELEGRAM_BOT_TOKEN` | Opsional | Token bot Telegram dari `@BotFather` (hanya dipakai di server proxy `server.ts`, tidak pernah dikirim ke browser). |
| `TELEGRAM_DEFAULT_CHAT_ID` | Opsional | Chat ID default grup/channel untuk digest harian & pengingat (mis. `-1001234567890` atau `@nama_channel`). |
| `GEMINI_API_KEY` | Opsional | Kunci API Gemini sisi server untuk fitur **verifikasi pencocokan wajah selfie** (`POST /api/face/verify`). |
| `NINE_ROUTER_BASE_URL` / `NINE_ROUTER_API_KEY` / `NINE_ROUTER_MODEL` | Opsional | Gateway alternatif kompatibel OpenAI untuk verifikasi wajah. |
| `DATA_DB_PATH` / `UPLOAD_DIR` | Opsional | Path penyimpanan data lokal dan unggahan lampiran server. |
| `PORT` | Opsional | Port server HTTP (default: `3000`). |
| `DISABLE_HMR` | Opsional | Otomatis disetel ke `true` pada mode development `server.ts` agar aman di lingkungan proxy single-port. |

---

## Menjalankan Aplikasi

### Mode Development (dengan Vite middleware)

```bash
npm run dev
```

Akses di: **`http://localhost:3000`**

### Mode Production

```bash
npm run build
NODE_ENV=production npx tsx server.ts
```

*(Atau pada Node.js versi 22.6+ yang mendukung eksekusi TypeScript langsung: `NODE_ENV=production npm start`.)*

---

## Script npm yang Tersedia

| Perintah | Fungsi |
| --- | --- |
| `npm run dev` | Menjalankan Express + Vite dev server pada port `3000` |
| `npm run build` | Mem-build bundle produksi + PWA service worker ke folder `dist/` |
| `npm run start` | Menjalankan `node server.ts` |
| `npm run preview` | Pratinjau build statis melalui Vite |
| `npm run lint` | Pengecekan TypeScript (`tsc --noEmit`) |
| `npm run clean` | Menghapus folder hasil build `dist` dan `server.js` |

---

## Struktur Direktori Ringkas

```text
.
├── server.ts            # Express server, middleware Vite & proxy Telegram API
├── server/
│   ├── api.ts           # API autentikasi, manajemen akun, RBAC, sinkron state & absensi
│   ├── pgdb.ts          # Adapter PostgreSQL (pg) dengan fallback in-memory otomatis
│   └── faceVerify.ts    # Endpoint verifikasi wajah selfie sisi server (Gemini / 9Router)
├── src/
│   ├── App.tsx          # Shell aplikasi, state utama, routing (default login → Ringkasan) & lazy loading
│   ├── data/
│   │   ├── seed.ts      # Skema initial state kosong & default aturan sistem (tanpa data simulasi)
│   │   └── userGuideData.ts # Konten panduan interaktif (4 peran & multi-peran, 33 modul, alur kerja & FAQ)
│   ├── types.ts         # Barrel re-export tipe data dari src/types/
│   ├── types/           # Definisi tipe TypeScript per domain (termasuk accounting.ts)
│   ├── modules/         # Logika hook, helper, tabs, modals & views per domain
│   │   ├── shared/      # Tipe kontrak lintas modul & helper tanggal lokal
│   │   ├── hr/          # SDM, KPI, payroll & helper absensi
│   │   ├── work/        # Jadwal pekerjaan, NOC, matriks/board/kalender, impor & SPK
│   │   ├── inventory/   # Gudang, supplier, jenis item & modal inventaris
│   │   ├── sales/       # BoQ, quotation, PO, invoice, aging & laba proyek
│   │   ├── service/     # Tiket SLA, PM/BAST, reimbursement & dokumen
│   │   ├── customers/   # Master pelanggan & aset terpasang (CMDB)
│   │   ├── isp-ops/     # Modul operasional ISP & Akuntansi (lazy loaded)
│   │   ├── notifications/ # Digest Telegram otomatis
│   │   └── system/      # Pengumuman, pengaturan & fallback loading modul
│   ├── components/      # Komponen tampilan & modal (termasuk AccountingView + components/accounting/*, AppGuideModal, LiveCameraCaptureModal)
│   └── utils/           # Utilitas accounting.ts, faceVerify.ts, rbac.ts, Excel, PDF, analitik, QR, dll.
├── android_app/         # Aplikasi Android KelolaKerja (Flutter: Akuntansi, multi-peran RBAC, verifikasi wajah, panduan build APK)
├── PRD.md               # Product Requirements Document (Web)
├── PRD_FLUTTER_ANDROID.md # PRD & konsep desain Material 3 aplikasi Android (Flutter)
├── ARCHITECTURE.md      # Peta arsitektur modular aplikasi
├── install.sh           # Script auto-install (Linux / macOS) + Domain, Nginx, SSL & auto-renewal
├── install.bat          # Script auto-install (Windows)
└── .env.example         # Template variabel environment
```

---

## Endpoint API Server

- `GET /api/health` — cek kesehatan server & jumlah akun terdaftar.
- `GET /api/auth/needs-setup`, `POST /api/auth/login`, `/api/users` — autentikasi & manajemen akun **multi-peran** (`Admin`, `Supervisor`, `Finance`, `Karyawan`).
- `GET /api/rbac` — matriks izin gabungan (`pages` & `roles`) sesuai peran aktif pengguna (digunakan web & aplikasi Android).
- `POST /api/face/verify` — verifikasi kecocokan foto selfie terhadap foto profil terdaftar (sisi server).
- `GET /api/telegram/status` — cek status koneksi bot Telegram (tanpa mengembalikan token).
- `GET /api/telegram/recent-chats` — daftar chat terbaru yang pernah mengirim pesan ke bot.
- `POST /api/telegram/send` — kirim pesan ke Chat ID tertentu atau `TELEGRAM_DEFAULT_CHAT_ID`.

---

## Pemecahan Masalah (Troubleshooting)

- **Port `3000` sudah dipakai:** jalankan dengan port lain, misalnya `PORT=3001 npm run dev`.
- **Notifikasi Telegram tidak terkirim:** pastikan `TELEGRAM_BOT_TOKEN` dan `TELEGRAM_DEFAULT_CHAT_ID` valid di `.env` atau Secrets server, bot sudah ditambahkan ke grup tujuan, server sudah dijalankan ulang, dan aktifkan integrasi di **Pengaturan Aplikasi → Integrasi Telegram**.
- **Data kosong saat pertama dibuka:** memang disengaja (tanpa data simulasi bawaan). Buat akun Admin pertama lalu tambahkan data melalui UI, impor Excel, atau pulihkan dari backup JSON.
- **Data tidak muncul di perangkat lain / hilang setelah restart:** jika `DATABASE_URL` PostgreSQL belum dikonfigurasi, server memakai penyimpanan in-memory sementara (`server/pgdb.ts`). Hubungkan PostgreSQL permanen melalui `DATABASE_URL` untuk produksi, atau gunakan fitur ekspor/impor backup JSON di **Pengaturan Aplikasi → Backup Data**.
- **Error saat build / modul hilang:** hapus folder `node_modules` lalu jalankan kembali `./install.sh` (atau `install.bat`).
