# Product Requirements Document (PRD) — KelolaKerja

> **Versi Dokumen:** 1.5  
> **Tanggal:** 2 Januari 2027  
> **Status:** Aktif / Production-Ready (PWA + Backend Express/PostgreSQL, Tanpa Data Simulasi)  
> **Nama Aplikasi:** KelolaKerja — Manajemen Perusahaan, SDM, Penjadwalan, Keuangan & Operasional ISP  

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
| **Admin** | Manajemen / HR / Administrator sistem | Akses penuh ke seluruh modul, RBAC, Log Audit, pengaturan perusahaan, workflow approval, manajemen akun, dan konfigurasi Telegram. |
| **Supervisor** | Leader Divisi / Koordinator Operasional / NOC Lead | Mengelola jadwal kerja & pekerjaan divisi, menindaklanjuti pengajuan NOC, approval tahap awal, absensi, tiket SLA, inventaris, dan laporan. |
| **Finance** | Akuntan / Staf Keuangan | Akses penuh **Akuntansi** (termasuk izin Tutup Buku / Buka Kembali Periode), **Kas Operasional**, **Rekap Payroll**, penagihan invoice proyek, verifikasi Reimbursement/PR, dan ekspor laporan keuangan tanpa akses pengaturan Admin/RBAC. |
| **Karyawan** | Teknisi Lapangan / Staf | Mengakses **Portal Karyawan**, melihat jadwal & tugas pribadi, mengajukan cuti/lembur/tukar shift/reimbursement, memperbarui checklist & bukti lapangan. |

> Seluruh hak akses (`view`, `create`, `edit`, `delete`, `approve`, `export`) dapat dikustomisasi per peran melalui menu **Hak Akses (RBAC)**. Satu akun pengguna maupun satu data karyawan dapat memiliki **lebih dari satu peran (multi-peran)**; izin yang berlaku adalah **gabungan (union)** dari seluruh peran yang aktif dan otomatis disinkronkan ke aplikasi web maupun Android.

---

## 5. Ruang Lingkup Fitur

### 5.1 Utama
- **Ringkasan (Dashboard):** KPI ringkas harian/bulanan, pengumuman internal, ringkasan jadwal, stok kritis, tugas jatuh tempo, pintasan cepat, serta **ekspor PDF Ringkasan Eksekutif Dashboard** berformat tabel rapi. Menjadi **halaman utama setelah login** (dan setelah pembuatan akun Admin pertama) bagi seluruh peran yang memiliki izin lihat `ringkasan` (Admin & Supervisor secara default).
- **Portal Karyawan:** Self-service bagi karyawan untuk melihat jadwal shift, daftar tugas lapangan, saldo cuti, slip/ringkasan lembur, dan status pengajuan. Akun berperan **Karyawan** yang terhubung ke data karyawan **wajib melengkapi profil terlebih dahulu** (foto selfie kamera langsung atau unggah foto, no. HP/WhatsApp, email, no. KTP, tanggal lahir, jenis kelamin, alamat domisili, dan kontak darurat; rekening bank opsional) sebelum masuk ke aplikasi. Setelah masuk, karyawan dapat memperbarui datanya kapan saja lewat tombol **Ubah Profil**.
- **Pusat Persetujuan (Approval Center):** Persetujuan berjenjang terpadu untuk Cuti, Lembur, Tukar Shift, Reimbursement, Pembelian Perangkat (PR), dan Penawaran (Quotation) di atas ambang nominal, dilengkapi **animasi pulse & transisi halus** pada lencana status.
- **Panduan Aplikasi Interaktif:** Modal panduan lengkap yang dapat diakses dari tombol **Panduan** di header atas pada seluruh halaman. Mencakup mulai cepat berbasis peran (`Admin`, `Supervisor`, `Finance`, `Karyawan`), panduan seluruh **33 modul** per kelompok menu dengan tombol buka langsung (terfilter izin RBAC), 5 alur kerja terpadu, kolom pencarian langsung, FAQ, dan daftar pintasan keyboard.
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
- **Modul Operasional ISP (7 Modul) & Akuntansi:**
  1. **Armada & BBM:** Inventaris kendaraan, log BBM, dan jadwal servis/pajak.
  2. **Aset POP / ODP:** Inventaris infrastruktur jaringan lapangan (POP, OLT, ODP, tiang/closure).
  3. **IPAM & VLAN:** Pencatatan blok IP, subnet, alokasi IP, dan VLAN.
  4. **RMA & Garansi:** Pelacakan perangkat rusak, klaim garansi, dan status pengiriman ke vendor.
  5. **Kas Operasional:** Pencatatan kas masuk/keluar operasional dan saldo berjalan.
  6. **Vendor Upstream:** Daftar provider upstream/transit, kapasitas bandwidth, kontrak, dan kontak NOC.
  7. **K3 & Izin Kerja:** Permit kerja berisiko, APD, dan checklist keselamatan lapangan.
  8. **Akuntansi (Double-Entry, 9 Tab):**
     - **Daftar Akun (COA):** 27 akun standar ISP (`1xxx–5xxx`, termasuk kontra-aset `1202 Akumulasi Penyusutan` dan `1106 PPN Masukan`) serta CRUD akun kustom.
     - **Jurnal Umum:** Input manual dengan validasi keseimbangan Debit/Kredit dan tombol **Sinkron Otomatis** idempoten (Kas Operasional, Invoice Proyek, Reimbursement Dibayar, Arsip Payroll Final/Dibayar, Penyusutan Aset, PO/GRN & Retur, serta Pemakaian Stok/Opname HPP).
     - **Buku Besar, Neraca Saldo, Laba Rugi & Neraca:** Saldo berjalan sesuai saldo normal akun, ekspor CSV per tab, dan dukungan cetak.
     - **Rekonsiliasi Bank:** Impor mutasi CSV (koma/titik koma & format Rupiah), pencocokan otomatis terhadap jurnal bank (±5 hari), tandai abaikan/batal cocok, dan posting mutasi langsung ke jurnal.
     - **Anggaran vs Realisasi:** Target bulanan per akun Pendapatan/Beban, salin bulan sebelumnya, selisih, dan indikator persentase serapan.
     - **Pajak (PPN & PPh 21):** Rekap PPN Keluaran (invoice), PPN Masukan (`1106`), kurang/lebih bayar PPN, PPh 21 (Payroll), serta jurnal setoran/kompensasi pajak.
     - **Tutup Buku & Kunci Periode:** Jurnal penutup otomatis ke `3201 Laba Ditahan` (menjaga historis Laba Rugi tanpa menggandakan laba berjalan di Neraca), penguncian edit/hapus/sinkron periode final, serta opsi **Buka Kembali** dengan konfirmasi.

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
- **Absensi:** Pencatatan harian tersinkron jadwal, kamera depan otomatis & verifikasi pencocokan wajah (`POST /api/face/verify`), normalizer impor Excel/CSV, geofence, rekap bulanan, serta **ekspor PDF Rekapitulasi Absensi Bulanan** berformat tabel rapi lengkap dengan metadata periode dan baris total.
- **Log Audit:** Pencatatan otomatis aktivitas perubahan data penting di seluruh modul.
- **Hak Akses (RBAC):** Konfigurasi matriks izin, penetapan **multi-peran** pada tab **Akun User** maupun tab **Peran Karyawan** (`appRoles`), pratinjau peran, dan perlindungan akun Admin aktif terakhir.

---

## 6. Kebutuhan Non-Fungsional

| Aspek | Target / Implementasi |
| --- | --- |
| **Performa** | *Code-splitting* melalui `React.lazy()` + `Suspense` pada **33 halaman fitur** (25 halaman utama + 7 modul ISP + Akuntansi) agar muatan awal ringan. |
| **Ketersediaan Offline** | Dukungan **PWA** (`vite-plugin-pwa` + Workbox) untuk caching aset dan indikator status offline. |
| **Keamanan** | Token Telegram (`TELEGRAM_BOT_TOKEN`), kunci API Gemini (`GEMINI_API_KEY`), dan `API_TOKEN_SECRET` hanya disimpan di server; validasi peran (`Admin`, `Supervisor`, `Finance`, `Karyawan`) ditegakkan di sisi server dan UI; penguncian periode akuntansi mencegah mutasi data final. |
| **Penyimpanan & State Awal** | Backend PostgreSQL (`server/pgdb.ts`) dengan fallback in-memory otomatis saat PostgreSQL belum aktif di lingkungan preview, ditambah ekspor/impor backup JSON. Seluruh master data & transaksi dimulai kosong (**tanpa data simulasi hardcoded**). |
| **Kompatibilitas** | Browser modern desktop & mobile (Chrome, Edge, Firefox, Safari) serta dukungan tata letak cetak (`@media print` untuk SPK, matriks jadwal, laporan, pajak, dan invoice). |
| **UX & Umpan Balik Visual** | Animasi pulse halus dan efek transisi pada lencana status persetujuan (approval) serta indikator tingkat keparahan tiket di seluruh tampilan daftar, plus panduan interaktif kontekstual di dalam aplikasi. |
| **Maintainability** | Arsitektur modular berbasis domain (`src/types/*`, `src/modules/*`, `src/components/accounting/*`, `src/utils/*`) yang terdokumentasi di `ARCHITECTURE.md`. |

---

## 7. Arsitektur Teknis & Integrasi

- **Frontend:** React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide React, Recharts, Leaflet, jsPDF + AutoTable, SheetJS (`xlsx`), `qrcode`, `html5-qrcode`.
- **Backend API & Proxy:** Express (`server.ts`, `server/api.ts`, `server/pgdb.ts`, `server/faceVerify.ts`) pada port default `3000`:
  - `GET /api/health` — status server.
  - `/api/auth/*`, `/api/users`, `/api/rbac` — autentikasi akun, manajemen **multi-peran** (`Admin`, `Supervisor`, `Finance`, `Karyawan`), serta sinkronisasi gabungan `roles` dan `pages` untuk web & aplikasi Android.
  - `POST /api/face/verify` — pencocokan wajah selfie otomatis terhadap foto profil terdaftar (Gemini / 9Router).
  - `GET /api/telegram/status`, `GET /api/telegram/recent-chats`, `POST /api/telegram/send` — proxy notifikasi Telegram tervalidasi.
- **Variabel Lingkungan (`.env`):** `DATABASE_URL`, `API_TOKEN_SECRET`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_DEFAULT_CHAT_ID`, `GEMINI_API_KEY`, `NINE_ROUTER_BASE_URL`, `NINE_ROUTER_API_KEY`, `NINE_ROUTER_MODEL`, `DATA_DB_PATH`, `UPLOAD_DIR`, `PORT`, `DISABLE_HMR`.
- **Deployment Domain & SSL Otomatis (`install.sh`):** Script instalasi Linux VPS mendukung flag `--domain`, `--email`, `--www`, `--port`, dan `--service` untuk mengonfigurasi reverse proxy **Nginx**, sertifikat HTTPS **Let's Encrypt (Certbot)**, auto-renewal, dan **systemd**.

---

## 8. Batasan Saat Ini & Rencana Pengembangan (Roadmap)

**Catatan operasional saat ini:**
- Jika server dijalankan tanpa `DATABASE_URL`/PostgreSQL aktif, `server/pgdb.ts` beralih otomatis ke penyimpanan in-memory (data sementara hilang saat restart). Untuk produksi, wajib aktifkan PostgreSQL permanen.
- Verifikasi wajah selfie membutuhkan `GEMINI_API_KEY` (atau gateway 9Router) yang aktif di environment server.

**Rencana pengembangan berikutnya:**
1. **Notifikasi Multi-Kanal Otomatis:** Integrasi webhook WhatsApp Business API dan SMTP email untuk penagihan invoice & pembaruan tiket pelanggan.
2. **Laporan Konsolidasi Multi-Cabang:** Pemisahan pusat biaya (cost center) dan laba rugi per cabang/regional.
3. **Aplikasi Mobile Teknisi (Android / Flutter):** Spesifikasi dan kode sumber lengkap tersedia di `android_app/` serta [`PRD_FLUTTER_ANDROID.md`](./PRD_FLUTTER_ANDROID.md) (mencakup layar **Akuntansi**, sinkronisasi **multi-peran** RBAC & label peran gabungan, verifikasi wajah selfie `POST /api/face/verify`, branding **KelolaKerja**, panduan signing `key.properties.example`, serta build artifact `.apk` otomatis di GitHub Actions).
