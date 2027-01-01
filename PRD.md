# Product Requirements Document (PRD) — KelolaKerja

> **Versi Dokumen:** 1.3  
> **Tanggal:** 1 Januari 2027  
> **Status:** Aktif / Production-Ready (Local-First PWA, Tanpa Data Simulasi)  
> **Nama Aplikasi:** KelolaKerja — Manajemen Perusahaan, SDM, Penjadwalan & Operasional ISP  

---

## 1. Ringkasan Eksekutif

**KelolaKerja** adalah aplikasi web **Progressive Web App (PWA)** terpadu untuk operasional perusahaan layanan internet (**ISP**) dan tim lapangan. Aplikasi ini menyatukan manajemen SDM (struktur organisasi, shift, absensi, cuti, lembur, KPI, payroll), penjadwalan pekerjaan lapangan & pengajuan NOC, gudang/inventory & serial number, CRM & aset pelanggan, alur penjualan proyek (**BoQ → Penawaran → PO → SPK → Invoice → AR Aging → Laba Proyek**), layanan & SLA, hingga 7 modul operasional khusus ISP dalam satu antarmuka yang cepat dan dapat digunakan secara offline-first.

---

## 2. Latar Belakang & Permasalahan

Perusahaan ISP dan kontraktor jaringan umumnya mengelola operasional melalui spreadsheet terpisah (jadwal shift, jadwal instalasi, stok gudang, penagihan, dan absensi). Hal ini menimbulkan:

1. **Data tidak sinkron antar proses** — pekerjaan lapangan tidak otomatis terhubung ke pengambilan material gudang, SPK, atau perhitungan HPP proyek.
2. **Pengajuan & persetujuan lambat** — permintaan cuti, lembur, tukar shift, pembelian perangkat, dan penawaran bernilai besar tersebar di chat tanpa jejak audit.
3. **Sulit memantau profitabilitas proyek** — nilai kontrak tidak dibandingkan secara akurat dengan biaya aktual material, reimbursement, dan lembur teknisi.
4. **Ketergantungan penuh pada koneksi stabil** — teknisi lapangan dan admin sering membutuhkan akses cepat bahkan saat jaringan terbatas.

---

## 3. Tujuan Produk

- Menyediakan satu aplikasi operasional end-to-end bagi tim HR, NOC, leader divisi, teknisi lapangan, gudang, sales, finance, dan manajemen.
- Mengotomatiskan keterkaitan antar modul (cuti → jadwal shift, PO pelanggan → SPK & permintaan barang gudang, mutasi stok → HPP proyek).
- Memberikan transparansi penuh melalui **Pusat Persetujuan Berjenjang**, **Log Audit**, dan **Matriks Hak Akses (RBAC)**.
- Mendukung ekspor/impor dokumen operasional (**Excel `.xlsx`**, **CSV**, **PDF / Cetak SPK & Invoice**).
- Memungkinkan pengingat otomatis & pengiriman notifikasi via **Telegram Bot** melalui proxy server yang aman.

---

## 4. Target Pengguna & Peran (RBAC)

| Peran | Deskripsi | Hak Akses Utama |
| --- | --- | --- |
| **Admin** | Manajemen / HR / Administrator sistem | Akses penuh ke seluruh modul, RBAC, Log Audit, pengaturan perusahaan, workflow approval, dan konfigurasi Telegram. |
| **Supervisor** | Leader Divisi / Koordinator Operasional / NOC Lead | Mengelola jadwal kerja & pekerjaan divisi, menindaklanjuti pengajuan NOC, approval tahap awal, absensi, tiket SLA, inventaris, dan laporan. |
| **Karyawan** | Teknisi Lapangan / Staf | Mengakses **Portal Karyawan**, melihat jadwal & tugas pribadi, mengajukan cuti/lembur/tukar shift/reimbursement, memperbarui checklist & bukti lapangan. |

> Seluruh hak akses (`view`, `create`, `edit`, `delete`, `export`) dapat dikustomisasi per peran melalui menu **Hak Akses (RBAC)**.

---

## 5. Ruang Lingkup Fitur

### 5.1 Utama
- **Ringkasan (Dashboard):** KPI ringkas harian/bulanan, pengumuman internal, ringkasan jadwal, stok kritis, tugas jatuh tempo, pintasan cepat, serta **ekspor PDF Ringkasan Eksekutif Dashboard** berformat tabel rapi. Menjadi **halaman utama setelah login** (dan setelah pembuatan akun Admin pertama) bagi seluruh peran yang memiliki izin lihat `ringkasan` (Admin & Supervisor secara default).
- **Portal Karyawan:** Self-service bagi karyawan untuk melihat jadwal shift, daftar tugas lapangan, saldo cuti, slip/ringkasan lembur, dan status pengajuan. Akun berperan **Karyawan** yang terhubung ke data karyawan **wajib melengkapi profil terlebih dahulu** (foto selfie kamera langsung atau unggah foto, no. HP/WhatsApp, email, no. KTP, tanggal lahir, jenis kelamin, alamat domisili, dan kontak darurat; rekening bank opsional) sebelum masuk ke aplikasi. Setelah masuk, karyawan dapat memperbarui datanya kapan saja lewat tombol **Ubah Profil**.
- **Pusat Persetujuan (Approval Center):** Persetujuan berjenjang terpadu untuk Cuti, Lembur, Tukar Shift, Reimbursement, Pembelian Perangkat (PR), dan Penawaran (Quotation) di atas ambang nominal, dilengkapi **animasi pulse & transisi halus** pada lencana status.
- **Panduan Aplikasi Interaktif:** Modal panduan lengkap yang dapat diakses dari tombol **Panduan** di header atas pada seluruh halaman. Mencakup mulai cepat berbasis peran (`Admin`, `Supervisor`, `Karyawan`), panduan seluruh **32 modul** per kelompok menu dengan tombol buka langsung (terfilter izin RBAC), 4 alur kerja terpadu, kolom pencarian langsung, FAQ, dan daftar pintasan keyboard.
- **Command Palette & Notifikasi:** Pencarian cepat lintas menu (`Ctrl+K`) dan lonceng notifikasi real-time di dalam aplikasi.

### 5.2 Operasional
- **Jadwal Kerja (Shift):** Matriks jadwal bulanan bergaya spreadsheet, pengelolaan hari libur nasional, dan sinkronisasi otomatis dengan cuti yang disetujui serta tukar shift.
- **Jadwal Pekerjaan & Pengajuan NOC:**
  - 7 tampilan: **Tabel**, **Matriks Bulanan**, **Papan Status (Kanban drag-and-drop)**, **Kalender (Bulanan/Mingguan)**, **Pengajuan NOC**, **Peta Operasional (Leaflet)**, dan **Heatmap Beban Kerja Tim**.
  - Impor/ekspor Excel, generator tugas rutin berulang, checklist progres, foto bukti lapangan & tanda tangan digital, serta cetak **SPK / Surat Tugas**.
- **Penjualan & BoQ (Proyek):**
  - Alur lengkap: **BoQ** → **Penawaran (Quotation)** → **PO Pelanggan** → **SPK / Jadwal** → **Invoice & Termin** → **Umur Piutang (AR Aging)** → **Laba Proyek**.
  - Perhitungan HPP lengkap otomatis (material gudang + reimbursement + lembur teknisi) beserta grafik perbandingan (Recharts).
  - Lampiran PDF PO & bukti bayar, tanda tangan digital, cetak/PDF dokumen, serta pesan cepat WA/Email/Telegram.
- **Tiket & SLA:** Pencatatan tiket gangguan, prioritas dengan indikator severity beranimasi halus, timer/peringatan SLA, eskalasi, dan integrasi digest harian Telegram.
- **Laporan & Analitik:**
  - Rekapitulasi pekerjaan per status, divisi, pelanggan, beban kerja tim, serta pemakaian tool/material.
  - **Analisis Komparatif Performa Tiket SLA & Preventive Maintenance per Divisi:** grafik kepatuhan SLA, penyelesaian PM & kondisi aset, volume tiket/PM, rata-rata MTTR vs target SLA, serta tabel skor komposit yang dapat diurutkan + ekspor **PDF** dan sheet Excel **`SLA & PM per Divisi`**.
  - **Analisis Tren Absensi & Tingkat Kedisiplinan per Divisi:** kartu ringkasan KPI, grafik tren absensi otomatis (harian untuk filter per bulan, bulanan untuk semua periode) dengan mode *Komposisi* & *Tren %*, grafik perbandingan kedisiplinan per divisi, serta tabel yang dapat diurutkan dengan rumus **Skor Disiplin (0–100)** transparan (*Hadir = 100, Terlambat = 70, Alpha = 0; Sakit/Izin/Cuti/Libur dikecualikan*) + ekspor **PDF** dan sheet Excel **`Absensi & Disiplin`** serta **`Tren Absensi`**.
  - Ekspor **Excel (`.xlsx`)** multi-sheet dan dukungan cetak/PDF.
- **Lembur & Tukar Shift:** Pengajuan, perhitungan tarif/jam lembur, dan penukaran jadwal antar karyawan.
- **PM & BAST Digital:** Jadwal Preventive Maintenance dan Berita Acara Serah Terima digital.
- **Reimbursement:** Klaim biaya operasional lapangan terhubung ke proyek/PO untuk perhitungan HPP.
- **Pembelian Perangkat (PR):** Pengajuan pengadaan barang/perangkat terintegrasi ke approval dan stok gudang.
- **Rekap Payroll:** Pengaturan aturan gaji/lembur, override per karyawan, rekap kehadiran/cuti/lembur bulanan.
- **Modul Operasional ISP (7 Modul):**
  1. **Armada & BBM:** Inventaris kendaraan, log BBM, dan jadwal servis/pajak.
  2. **Aset POP / ODP:** Inventaris infrastruktur jaringan lapangan (POP, OLT, ODP, tiang/closure).
  3. **IPAM & VLAN:** Pencatatan blok IP, subnet, alokasi IP, dan VLAN.
  4. **RMA & Garansi:** Pelacakan perangkat rusak, klaim garansi, dan status pengiriman ke vendor.
  5. **Kas Operasional:** Pencatatan kas masuk/keluar operasional dan saldo berjalan.
  6. **Vendor Upstream:** Daftar provider upstream/transit, kapasitas bandwidth, kontrak, dan kontak NOC.
  7. **K3 & Izin Kerja:** Permit kerja berisiko, APD, dan checklist keselamatan lapangan.

### 5.3 Master Data
- **Data Pelanggan:** Master pelanggan, kontak PIC, lokasi Maps, layanan, dan aset perangkat terpasang (CMDB ringan).
- **Inventory & Aset:**
  - Katalog alat/material, multi-gudang (dengan lokasi detail **Zone / Rack / Bin**), pelacakan **Batch & Tanggal Kedaluwarsa (Expired)**, supplier, PO pembelian dengan **penerimaan barang parsial (GRN) & retur pembelian**, restock & forecast, stock opname, peminjaman alat, dan kartu stok/riwayat mutasi.
  - Valuasi persediaan otomatis (**FIFO / LIFO / Moving Average**), perhitungan **penyusutan aset (depreciation)**, serta pencatatan **penghapusan / disposal aset**.
  - Manajemen jenis item custom, pelacakan **Serial Number (SN)** yang tersinkron otomatis saat transfer gudang dan klaim RMA, scanner barcode/QR (`html5-qrcode`), cetak label QR (`qrcode`), impor/ekspor Excel, dan transfer antar gudang.
- **Preset Jadwal Rutin:** Template pekerjaan berulang untuk mempercepat penjadwalan.
- **Dokumen & SOP:** Penyimpanan metadata dan akses referensi SOP perusahaan.

### 5.4 SDM & Organisasi
- **Struktur & Divisi:** Hierarki divisi multi-level dengan kode warna dan dukungan subtree filter.
- **Data Karyawan:** Master biodata, jabatan, divisi, kontrak, kontak, penugasan peran, serta **thumbnail foto selfie & indikator kelengkapan profil** (hijau = lengkap, kuning = belum dilengkapi karyawan).
- **Onboarding:** Checklist onboarding/offboarding karyawan.
- **KPI & Kontrak:** Pemantauan masa berlaku PKWT, sertifikasi teknis (MTCNA/CCNA/K3), dan skor KPI otomatis.
- **Manajemen Cuti:** Pengajuan, saldo cuti, persetujuan otomatis terintegrasi ke jadwal kerja.
- **Absensi:** Pencatatan harian tersinkron jadwal, normalizer impor Excel/CSV, geofence, rekap bulanan, serta **ekspor PDF Rekapitulasi Absensi Bulanan** berformat tabel rapi lengkap dengan metadata periode dan baris total.
- **Log Audit:** Pencatatan otomatis aktivitas perubahan data penting di seluruh modul.
- **Hak Akses (RBAC):** Konfigurasi matriks izin dan penentuan peran pengguna.

---

## 6. Kebutuhan Non-Fungsional

| Aspek | Target / Implementasi |
| --- | --- |
| **Performa** | *Code-splitting* melalui `React.lazy()` + `Suspense` pada **32 halaman fitur** (25 halaman utama + 7 modul ISP) agar muatan awal ringan. |
| **Ketersediaan Offline** | Dukungan **PWA** (`vite-plugin-pwa` + Workbox) untuk caching aset dan indikator status offline. |
| **Keamanan** | Token Telegram (`TELEGRAM_BOT_TOKEN`) hanya disimpan di server (`server.ts`) dan tidak pernah dikirim ke browser; validasi input ketat pada endpoint proxy; header `x-powered-by` dinonaktifkan; pembatasan ukuran payload JSON (`64kb`). |
| **Penyimpanan & State Awal** | `localStorage` browser (`src/utils/storage.ts`, skema `v12`) dengan ekspor/impor backup JSON. Seluruh master data & transaksi dimulai kosong (**tanpa data simulasi hardcoded**); tanggal awal mengikuti waktu sistem secara dinamis. |
| **Kompatibilitas** | Browser modern desktop & mobile (Chrome, Edge, Firefox, Safari) serta dukungan tata letak cetak (`@media print` untuk SPK, matriks jadwal, laporan, dan invoice). |
| **UX & Umpan Balik Visual** | Animasi pulse halus dan efek transisi pada lencana status persetujuan (approval) serta indikator tingkat keparahan tiket di seluruh tampilan daftar, plus panduan interaktif kontekstual di dalam aplikasi. |
| **Maintainability** | Arsitektur modular berbasis domain (`src/types/*`, `src/modules/*`, `src/utils/*Analytics.ts`) yang terdokumentasi di `ARCHITECTURE.md`. |

---

## 7. Arsitektur Teknis & Integrasi

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide React, Recharts, Leaflet, jsPDF + AutoTable, SheetJS (`xlsx`), `qrcode`, `html5-qrcode`.
- **Backend Proxy:** Express (`server.ts`) pada port default `3000` (dapat diubah via `PORT`), melayani frontend (Vite middleware di mode dev dengan transport WS HMR no-op yang aman di proxy single-port, `dist/` di mode production) dan endpoint Telegram:
  - `GET /api/telegram/status` — memeriksa status konfigurasi bot Telegram tanpa mengekspos token.
  - `GET /api/telegram/recent-chats` — mengambil daftar chat terbaru yang berinteraksi dengan bot.
  - `POST /api/telegram/send` — mengirim pesan Telegram tervalidasi (maks. 4.096 karakter).
- **Variabel Lingkungan (`.env`):**
  - `TELEGRAM_BOT_TOKEN` *(opsional)* — token bot dari `@BotFather`.
  - `TELEGRAM_DEFAULT_CHAT_ID` *(opsional)* — ID grup/chat default untuk digest & pengingat.
  - `GEMINI_API_KEY` *(opsional / cadangan environment)* — lihat `.env.example`.
  - `PORT` *(opsional, default: `3000`)* — port server HTTP.
  - `DISABLE_HMR` *(opsional, default otomatis `true` di `server.ts` dev mode)* — menonaktifkan watcher & HMR WebSocket.
- **Deployment Domain & SSL Otomatis (`install.sh`):** Script instalasi Linux VPS mendukung flag `--domain`, `--email`, `--www`, `--port`, dan `--service` untuk mengonfigurasi reverse proxy **Nginx**, menerbitkan sertifikat HTTPS **Let's Encrypt (Certbot)**, mengaktifkan **auto-renewal** otomatis (`certbot.timer` atau cron 2x sehari beserta deploy hook reload Nginx), membuka port 80/443 di UFW bila aktif, serta menjalankan server via **systemd**.

---

## 8. Batasan Saat Ini & Rencana Pengembangan (Roadmap)

**Batasan saat ini:**
- Seluruh data disimpan secara lokal pada masing-masing browser (`localStorage`), sehingga perubahan data antar perangkat belum tersinkron otomatis secara real-time.

**Rencana pengembangan berikutnya:**
1. **Database Terpusat & Sinkronisasi Real-Time:** Migrasi penyimpanan ke backend database (PostgreSQL / Firestore) agar tim NOC, gudang, teknisi, dan finance melihat data yang sama dari berbagai perangkat.
2. **Autentikasi Terpusat & Session Server:** Login aman berbasis server (JWT/OAuth) dengan audit IP dan perangkat.
3. **Notifikasi Multi-Kanal Otomatis:** Integrasi webhook WhatsApp Business API dan SMTP email untuk penagihan invoice & pembaruan tiket pelanggan.
4. **Aplikasi Mobile Teknisi (Android / Flutter):** Spesifikasi lengkap dan mockup Material 3 telah didokumentasikan pada [`PRD_FLUTTER_ANDROID.md`](./PRD_FLUTTER_ANDROID.md) (offline-first `Drift/SQLite`, absensi GPS+selfie, SPK/TTD, scanner QR, tiket SLA, dan analitik).
