# KelolaKerja

Aplikasi web **HRIS & Operasional ISP** berbasis **React 19 + TypeScript + Vite 8 + Express** dengan dukungan **PWA (offline-first)**, **Tailwind CSS v4**, impor/ekspor **Excel & PDF**, pemetaan operasional **Leaflet**, pemindai **QR/Barcode**, dan proxy notifikasi **Telegram Bot**.

> Dokumentasi lengkap kebutuhan produk tersedia di [`PRD.md`](./PRD.md) dan struktur arsitektur kode tersedia di [`ARCHITECTURE.md`](./ARCHITECTURE.md).

---

## Fitur Utama

- **Utama:** Ringkasan (Dashboard), Portal Karyawan, Pusat Persetujuan Berjenjang, Command Palette, Notifikasi.
- **Operasional:**
  - Jadwal Kerja (Shift) matriks bulanan & sinkron cuti/libur nasional.
  - Jadwal Pekerjaan (Tabel, Matriks, Kanban, Kalender Bulanan/Mingguan, Pengajuan NOC, Peta Operasional, Heatmap Beban Kerja, Checklist, Foto Bukti & TTD, Cetak SPK).
  - Penjualan & Proyek (**BoQ → Penawaran → PO Pelanggan → SPK → Invoice & Termin → Umur Piutang / AR Aging → Laba Proyek & HPP lengkap**).
  - Tiket & SLA, PM & BAST Digital, Reimbursement, Pembelian Perangkat (PR), Rekap Payroll, dan Laporan.
  - **7 Modul Operasional ISP:** Armada & BBM, Aset POP / ODP, IPAM & VLAN, RMA & Garansi, Kas Operasional, Vendor Upstream, serta K3 & Izin Kerja.
- **Master Data:** Data Pelanggan (+ aset terpasang / CMDB), Inventory & Aset (multi-gudang, Serial Number, QR Label & Scanner, Stock Opname, PO, Restock, Kartu Stok), Preset Jadwal Rutin, Dokumen & SOP.
- **SDM & Organisasi:** Struktur & Divisi, Data Karyawan, Onboarding, KPI & Kontrak, Manajemen Cuti, Absensi, Log Audit, dan Hak Akses (RBAC).

---

## Teknologi

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide React, Recharts, Leaflet, jsPDF, SheetJS (`xlsx`), `qrcode`, `html5-qrcode`, `vite-plugin-pwa`.
- **Server:** Express (`server.ts`) dengan middleware Vite di mode development dan static serving `dist/` di mode production.
- **Penyimpanan:** `localStorage` browser (dengan fitur ekspor/impor backup data).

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
```

| Variabel | Wajib | Keterangan |
| --- | --- | --- |
| `TELEGRAM_BOT_TOKEN` | Opsional | Token bot Telegram dari `@BotFather` (hanya dipakai di server proxy `server.ts`, tidak pernah dikirim ke browser). |
| `TELEGRAM_DEFAULT_CHAT_ID` | Opsional | Chat ID default grup/channel untuk digest harian & pengingat (mis. `-1001234567890` atau `@nama_channel`). |
| `PORT` | Opsional | Port server HTTP (default: `3000`). |
| `GEMINI_API_KEY` | Opsional | Cadangan environment jika nanti menambahkan fitur berbasis Gemini API di sisi server. |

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
├── server.ts            # Express server & proxy Telegram API (/api/telegram/*)
├── src/
│   ├── App.tsx          # Shell aplikasi, state utama, routing & lazy loading
│   ├── types.ts         # Barrel re-export tipe data dari src/types/
│   ├── types/           # Definisi tipe TypeScript per domain (10 file)
│   ├── modules/         # Logika hook, helper, tabs, modals & views per domain
│   │   ├── shared/      # Tipe kontrak lintas modul & helper tanggal lokal
│   │   ├── hr/          # SDM, KPI, payroll & helper absensi
│   │   ├── work/        # Jadwal pekerjaan, NOC, matriks/board/kalender, impor & SPK
│   │   ├── inventory/   # Gudang, supplier, jenis item & modal inventaris
│   │   ├── sales/       # BoQ, quotation, PO, invoice, aging & laba proyek
│   │   ├── service/     # Tiket SLA, PM/BAST, reimbursement & dokumen
│   │   ├── customers/   # Master pelanggan & aset terpasang (CMDB)
│   │   ├── isp-ops/     # 7 modul operasional ISP (lazy loaded)
│   │   ├── notifications/ # Digest Telegram otomatis
│   │   └── system/      # Pengumuman & fallback loading modul
│   ├── components/      # Komponen tampilan & modal aplikasi
│   └── utils/           # Utilitas penyimpanan localStorage, Excel, PDF, QR, dll.
├── PRD.md               # Product Requirements Document
├── ARCHITECTURE.md      # Peta arsitektur modular aplikasi
├── install.sh           # Script auto-install (Linux / macOS)
├── install.bat          # Script auto-install (Windows)
└── .env.example         # Template variabel environment
```

---

## Endpoint API Server

- `GET /api/telegram/status` — cek status koneksi bot Telegram (tanpa mengembalikan token).
- `GET /api/telegram/recent-chats` — daftar chat terbaru yang pernah mengirim pesan ke bot.
- `POST /api/telegram/send` — kirim pesan ke Chat ID tertentu atau `TELEGRAM_DEFAULT_CHAT_ID`.

---

## Pemecahan Masalah (Troubleshooting)

- **Port `3000` sudah dipakai:** jalankan dengan port lain, misalnya `PORT=3001 npm run dev`.
- **Notifikasi Telegram tidak terkirim:** pastikan `TELEGRAM_BOT_TOKEN` dan `TELEGRAM_DEFAULT_CHAT_ID` valid di `.env`, bot sudah ditambahkan ke grup tujuan, dan server sudah dijalankan ulang.
- **Data tidak muncul di perangkat lain:** penyimpanan aplikasi saat ini berbasis `localStorage` browser; gunakan fitur ekspor/impor backup untuk memindahkan data antar perangkat.
- **Error saat build / modul hilang:** hapus folder `node_modules` lalu jalankan kembali `./install.sh` (atau `install.bat`).
