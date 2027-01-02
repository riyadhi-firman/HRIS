# PRD & Desain Aplikasi Android (Flutter) — NetKerja / KelolaKerja

> **Versi Dokumen:** 1.2  
> **Tanggal:** 2 Januari 2027  
> **Platform Target:** Android (Flutter 3.27+ / Dart 3.6+ · Material 3 · Brand: **KelolaKerja**)  
> **Min SDK / Target SDK:** Android 8.0 (API 26) / Android 15 (API 35)  
> **Referensi Produk:** Aplikasi web **KelolaKerja — HRIS & Operasional ISP** (`PRD.md` v1.5)  
> **Status Implementasi:** Termasuk layar khusus **Akuntansi** (COA, Jurnal Manual seimbang, Laba Rugi & Neraca, PDF), multi-peran RBAC, verifikasi wajah kamera depan, template signing `android/key.properties.example`, panduan build di `android_app/README.md`, dan workflow CI `.github/workflows/ci.yml` penghasil artifact `.apk`.

---

## 1. Ringkasan Eksekutif

Aplikasi Android **NetKerja** adalah pendamping mobile resmi berbasis **Flutter** untuk sistem HRIS dan operasional perusahaan **ISP** (*Internet Service Provider*). Aplikasi ini dirancang khusus untuk kebutuhan **teknisi lapangan, tim NOC, supervisor, dan manajemen** agar proses absensi GPS + selfie, pengerjaan SPK & checklist, pemindaian QR/barcode aset, penanganan tiket SLA, persetujuan berjenjang, serta pemantauan analitik dapat dilakukan dengan cepat — termasuk saat berada di area minim sinyal (*offline-first*).

### Tujuan Utama
1. **Mempercepat operasi lapangan** — Check-in GPS & selfie < 5 detik, update progres SPK, unggah foto bukti, dan tanda tangan digital BAST langsung dari ponsel.
2. **Menjaga kepatuhan SLA secara real-time** — Notifikasi push (*FCM*) untuk tiket P1/P2 dan persetujuan berjenjang dengan timer hitung mundur SLA.
3. **Akurasi stok & aset** — Scan QR/Barcode Serial Number langsung dari kamera HP saat pemakaian material, transfer gudang, stock opname, dan klaim RMA.
4. **Offline-first & tersinkron** — Teknisi tetap dapat mengisi absensi, checklist, dan bukti lapangan tanpa internet; data otomatis disinkronkan saat koneksi kembali.
5. **Visual konsisten dengan web** — Mempertahankan identitas merek **Navy `#163A6C`**, tipografi **Plus Jakarta Sans** + **JetBrains Mono**, serta warna status semantik.

---

## 2. Target Pengguna & Peran (RBAC)

| Peran | Fokus Penggunaan di Android | Halaman Awal (Landing) |
| --- | --- | --- |
| **Admin** | Monitoring KPI eksekutif, persetujuan akhir, laporan & ekspor PDF/Excel, kontrol RBAC & audit | **Beranda** (Ringkasan Eksekutif) |
| **Supervisor** | Monitoring kehadiran divisi, distribusi tugas/SPK, tindak lanjut pengajuan NOC, approval tahap 1, pantau SLA & PM | **Beranda** (Dashboard Divisi) |
| **Finance** | Monitoring kas operasional, payroll, verifikasi Reimbursement/PR, penagihan invoice, dan laporan keuangan | **Beranda** (Ringkasan Keuangan) |
| **Karyawan / Teknisi** | Absensi GPS + selfie, lihat shift, kerjakan SPK, scan alat/SN, ajukan cuti/lembur/reimburse, cek slip | **Portal Saya / Beranda Teknisi** |

> Hak akses menu & aksi (`view`, `create`, `edit`, `delete`, `export`) mengikuti matriks **RBAC** yang disinkronkan dari server (`GET /api/rbac`). Satu akun dapat memiliki **lebih dari satu peran (multi-peran)**: aplikasi menyimpan daftar `roles` (kompatibel mundur dengan `role` utama), menampilkan label gabungan di header (mis. **`Supervisor + Finance`**), dan memakai gabungan (`union`) halaman yang diizinkan.

---

## 3. Arsitektur Informasi & Navigasi (Material 3)

Aplikasi menggunakan **5 tab Bottom Navigation Bar** agar ergonomis di satu tangan:

1. **Beranda** (`Home`) — Ringkasan Eksekutif / Portal Karyawan, kartu KPI, pintasan cepat, grafik mini mingguan, pengumuman internal, notifikasi.
2. **Absensi** (`Absensi`) — Jam live, badge shift aktif, peta geofence & radius, selfie check-in/out, riwayat kehadiran, koreksi absensi.
3. **Tugas** (`Tugas`) — Jadwal pekerjaan lapangan (List / Kalender / Peta), filter status, checklist progres, foto bukti, TTD BAST, cetak/share SPK, FAB **Scan Alat (QR)**.
4. **Tiket** (`Tiket`) — Daftar tiket SLA dengan severity badge & countdown timer, tab **PM & BAST**, aksi cepat Respon/Eskalasi/Selesai.
5. **Lainnya** (`Lainnya`) — Menu grid terkelompok berdasarkan RBAC:
   - *Utama:* Pusat Persetujuan, Jadwal Shift, Panduan Aplikasi
   - *SDM:* Cuti, Lembur & Tukar Shift, KPI & Kontrak, Reimbursement, Payroll (Slip PDF)
   - *Operasional & Penjualan:* Pengajuan NOC, Sales/BoQ/PO/Invoice, Purchase Request (PR)
   - *Master & Gudang:* Inventory & Aset (Multi-Gudang, Zone/Rack/Bin, Batch/Expired, GRN, SN), Pelanggan/CMDB, Dokumen & SOP
   - *Analitik:* Laporan & Analitik (SLA/PM & Tren Absensi/Disiplin per Divisi)
   - *7 Modul ISP:* Armada & BBM, Aset POP/ODP, IPAM & VLAN, RMA & Garansi, Kas Operasional, Vendor Upstream, K3 & Izin Kerja

---

## 4. Sistem Desain (Design System — Material 3)

### 4.1 Palet Warna (Color Tokens)

| Token | Hex | Kegunaan |
| --- | --- | --- |
| `primary` (NetKerja Navy) | `#163A6C` | App bar, header, CTA utama, tab aktif, ikon aksen |
| `primaryContainer` | `#E8EEF6` | Latar chip aktif & indikator navigation bar |
| `surface` / Canvas | `#F8FAFC` | Latar belakang utama layar (*Slate 50*) |
| `surfaceContainer` | `#FFFFFF` | Kartu, bottom sheet, dialog |
| `outline` | `#E2E8F0` | Border halus 1dp pada kartu & pembatas tabel |
| `textPrimary` | `#0F172A` | Judul & teks utama (*Slate 900*) |
| `textSecondary` | `#64748B` | Subjudul, metadata, placeholder (*Slate 500*) |
| `success` (Emerald) | `#059669` / `#ECFDF5` | Hadir tepat waktu, SLA tercapai, selesai, skor ≥ 90 |
| `warning` (Amber) | `#D97706` / `#FFFBEB` | Terlambat, P2 Tinggi, menunggu review, skor 75–89 |
| `danger` (Rose) | `#E11D48` / `#FFF1F2` | Alpha, P1 Kritis, SLA lewat target, stok habis, skor < 75 |
| `info` (Blue) | `#2563EB` / `#EFF6FF` | Tugas berjalan, info umum |
| `teal` | `#0D9488` / `#F0FDFA` | Sakit/Izin/Cuti, checklist kondisi baik PM |

### 4.2 Tipografi (`google_fonts`)
- **UI & Heading:** `Plus Jakarta Sans`
  - Display / Jam Absensi: `32sp Bold` (`tabular-nums`)
  - App Bar Title: `18sp Bold`
  - Section Title: `15sp SemiBold`
  - Card Title: `14sp SemiBold`
  - Body: `13sp Regular`
  - Caption / Badge: `11sp SemiBold`
- **Angka, Timer SLA, Koordinat, NIK & Serial Number:** `JetBrains Mono` dengan `FontFeature.tabularFigures()`.

### 4.3 Bentuk, Jarak & Elevasi
- **Grid Spacing:** Kelipatan `4dp` (`8`, `12`, `16`, `20`, `24dp`). Margin layar horizontal `16dp`.
- **Corner Radius:** Kartu `14dp`, Input & Tombol `12dp`, Badge/Chip `8dp`, Bottom Sheet `24dp` (top).
- **Elevasi:** Flat border-first (`1dp` `#E2E8F0`) + shadow lembut (`elevation: 0.5–1`) agar tetap tajam dan modern.
- **Animasi & Umpan Balik:**
  - *Pulse* halus pada lencana tiket `P1 - Kritis`, `P2 - Tinggi`, dan pengajuan berstatus *Menunggu Persetujuan*.
  - *Shimmer skeleton* saat memuat data dari API.
  - *Haptic feedback* saat check-in berhasil, QR berhasil dipindai, atau tanda tangan disimpan.
- **Mode Gelap (Dark Mode Ready):** Siapkan `ThemeData.dark(useMaterial3: true)` pada Fase 2 untuk kenyamanan teknisi shift malam/NOC (`#0B1220` background, `#111B2E` surface).

---

## 5. Konsep Desain Layar Utama (UI Mockup)

> Catatan: Gambar berikut merupakan konsep visual referensi (*design mockup*). Seluruh label akhir, nama hari/bulan, dan navigasi wajib menggunakan Bahasa Indonesia persis seperti spesifikasi di Bagian 3 & 5.

### 5.1 Beranda / Ringkasan Eksekutif
![Desain Beranda NetKerja Flutter](./src/assets/images/flutter_dashboard_ui_1798815095519.jpg)

- **Komponen:** Header navy melengkung dengan sapaan, badge peran, lonceng notifikasi; grid KPI `2×2` (*Kehadiran Hari Ini*, *Tugas Berjalan*, *Tiket SLA Aktif*, *Stok Menipis*); 4 pintasan cepat (*Absen GPS*, *Scan QR*, *Buat Tugas*, *Cuti*); kartu grafik tren kehadiran mingguan; kartu pengumuman internal; bottom navigation 5 tab.
- **Interaksi:** Tarik ke bawah (*pull-to-refresh*), tap kartu KPI langsung membuka daftar terfilter, badge titik oranye berkedip halus jika ada tiket SLA aktif.

### 5.2 Absensi GPS & Selfie
![Desain Absensi GPS & Selfie Flutter](./src/assets/images/flutter_attendance_ui_1798815095605.jpg)

- **Komponen:** Kartu jam live (`WIB/WITA/WIT`) + badge shift aktif; peta geofence (`flutter_map` + OpenStreetMap) menampilkan lingkaran radius kantor, pin lokasi, posisi user, dan chip jarak (`Dalam Radius · 38 m` / `Di Luar Radius`); kartu bukti selfie + koordinat GPS; tombol CTA penuh (`Check-In Sekarang` / `Check-Out Sekarang`); daftar riwayat 3 hari terakhir.
- **Validasi Anti-Curang:** Deteksi *mock location / fake GPS* (`geolocator`), foto wajib dari kamera depan live (bukan galeri), kompresi foto otomatis (`≤ 480px`, JPEG 72%) sebelum diunggah/disimpan offline.

### 5.3 Jadwal & Tugas Lapangan (SPK)
![Desain Tugas Lapangan Flutter](./src/assets/images/flutter_work_tasks_ui_1798815097944.jpg)

- **Komponen:** Top bar dengan pencarian & toggle tampilan **Peta Operasional**; chip filter status horizontal (*Semua*, *Berjalan*, *Review*, *Selesai*); kartu tugas berisi status badge, judul & lokasi pelanggan, progress bar checklist, chip cepat (*Foto*, *Material*, *SPK*), dan tombol kontekstual (*Buka SPK*, *Tanda Tangan BAST*); **Extended FAB** `Scan Alat` di kanan bawah.
- **Alur Lapangan:** Buka tugas → navigasi Google Maps → ceklis pekerjaan → scan SN/material yang dipakai → ambil foto before/after → minta tanda tangan pelanggan → cetak/bagikan PDF SPK atau BAST.

### 5.4 Tiket SLA & PM / BAST
![Desain Tiket SLA & PM Flutter](./src/assets/images/flutter_tickets_sla_ui_1798815098134.jpg)

- **Komponen:** KPI strip horizontal 3 kartu (*Kepatuhan %*, *Terbuka*, *Kritis P1*); segmented toggle **Tiket SLA** / **PM & BAST**; kartu tiket dengan *accent bar* kiri sesuai severity (`P1` rose + badge pulse, `P2` amber, `P3` emerald), timer hitung mundur SLA (`JetBrains Mono`), divisi & pelanggan, tombol aksi cepat (*Respon*, *Detail*).
- **Mode PM & BAST:** Menampilkan jadwal maintenance POP/ODP/pelanggan, checklist kondisi (*Baik / Perlu Perhatian*), dan tanda tangan digital penerima.

### 5.5 Laporan & Analitik (SLA/PM & Disiplin Divisi)
![Desain Laporan & Analitik Flutter](./src/assets/images/flutter_reports_qr_ui_1798815098152.jpg)

- **Komponen:** Filter periode (`Jan 2027` / *Semua Periode*); badge divisi terbaik (*Terdisiplin: Divisi NOC (96)*) + 2 KPI ringkas (*Kehadiran*, *Kepatuhan SLA*); grafik garis **Tren Absensi & Disiplin** (toggle `Tren %` / `Komposisi`); grafik batang kelompok **Performa per Divisi** (`NOC`, `TECH`, `OPS`, `SALES`); daftar peringkat divisi dengan badge skor; 2 tombol ekspor berdampingan (**Export PDF** & **Export Excel**).
- **Rumus Skor Disiplin (0–100):** `(Hadir × 100 + Terlambat × 70) ÷ (Hadir + Terlambat + Alpha)`; Sakit, Izin, Cuti, dan Libur tidak mengurangi skor.

### 5.6 Spesifikasi Wireframe Layar Pendukung
1. **Login & Biometrik:** Logo NetKerja, input Email/Username & Password, tombol *Masuk*, opsi *Masuk dengan Sidik Jari/Wajah* (`local_auth`) setelah login pertama, indikator status koneksi server.
2. **Scanner QR / Barcode Aset:** Viewfinder layar penuh dengan overlay fokus, toggle senter, input SN manual, hasil scan langsung menampilkan kartu barang (nama, stok, Zone/Rack/Bin, status batch/expired, riwayat SN) + aksi cepat (*Pakai di Tugas*, *Transfer Gudang*, *Opname*, *Klaim RMA*).
3. **Pusat Persetujuan (Approval Center):** Tab filter modul (*Cuti*, *Lembur*, *Tukar Shift*, *Reimburse*, *PR*, *Quotation*), swipe-action atau tombol *Setujui / Tolak* dengan alasan wajib saat menolak, jejak tahap approval berjenjang.
4. **Panduan Aplikasi Interaktif:** Search bar, tab *Mulai Cepat*, *Panduan Modul*, *Alur Kerja*, dan *FAQ*, tombol lompat langsung ke modul sesuai RBAC.

---

## 6. Spesifikasi Fungsional & Pentahapan (Roadmap)

### Fase 1 — MVP Lapangan & HR Inti (Minggu 1–5)
- Autentikasi (JWT/Session + `local_auth` biometrik) & RBAC dinamis.
- **Beranda** (KPI + pengumuman + pintasan) & **Portal Karyawan**.
- **Absensi GPS + Selfie** (multi-lokasi geofence, deteksi fake GPS, riwayat & koreksi).
- **Jadwal Shift** (tampilan kalender bulanan & list pribadi, sinkron libur nasional/cuti).
- **Tugas Lapangan & SPK** (daftar, filter, checklist, foto bukti, TTD digital, share PDF SPK).
- **Cuti, Lembur & Tukar Shift** + **Pusat Persetujuan** dasar + notifikasi push **FCM**.
- **Offline Queue** untuk absensi & update progres tugas.

### Fase 2 — Inventory QR, Tiket SLA & Analitik (Minggu 6–9)
- **Tiket SLA & PM/BAST** (severity badge beranimasi, timer SLA, checklist PM, TTD BAST).
- **Inventory & Aset Mobile** (multi-gudang, Zone/Rack/Bin, Batch/Expired, scan QR/Barcode SN, penerimaan PO parsial/GRN & retur, transfer gudang tersinkron SN, stock opname kamera).
- **Laporan & Analitik** (grafik **Tren Absensi & Kedisiplinan per Divisi**, **Komparasi SLA & PM per Divisi**, ekspor PDF & Excel native via `share_plus`).
- **Reimbursement** (foto struk langsung dari kamera, tautkan ke proyek/PO) & **Slip Gaji PDF**.
- **Panduan Aplikasi Interaktif** & **Dark Mode**.

### Fase 3 — Penjualan, Modul ISP & Optimasi Lanjutan (Minggu 10–12)
- **Pengajuan NOC** & **Peta Operasional** interaktif (pin tugas, POP/ODP, posisi armada).
- **Sales & Proyek** ringkas (status BoQ, Penawaran, PO, Invoice, AR Aging, lampiran bukti bayar).
- **7 Modul ISP Mobile:** Armada & BBM (log odometer + foto struk), Aset POP/ODP, IPAM & VLAN (read/search cepat), RMA & Garansi, Kas Operasional, Vendor Upstream, K3 & Izin Kerja (checklist APD + foto + TTD).
- **Integrasi Telegram Digest** via backend proxy & **Widget Home Screen Android** (jam shift & tombol Absen cepat).

---

## 7. Arsitektur Teknis Flutter & Backend

### 7.1 Arsitektur Aplikasi (Feature-First Clean Architecture)

```text
lib/
├── main.dart
├── app.dart                         # MaterialApp.router, Theme, Localization (id_ID)
├── core/
│   ├── config/                      # Env flavors (dev/staging/prod), API base URL
│   ├── theme/                       # ColorScheme Navy #163A6C, typography, light/dark
│   ├── network/                     # Dio client, auth interceptor, retry, error mapper
│   ├── database/                    # Drift SQLite schema & DAOs (offline cache + sync queue)
│   ├── security/                    # Secure storage, biometric auth, anti-mock GPS
│   ├── services/                    # Push FCM, WorkManager sync, PDF/Excel exporter
│   └── widgets/                     # AppStatusBadge (pulse), KpiCard, EmptyState, BottomNav
└── features/
    ├── auth/                        # Login, biometrik, RBAC loader
    ├── dashboard/                   # Beranda & Ringkasan Eksekutif
    ├── attendance/                  # Absensi GPS/Selfie, geofence map, riwayat, koreksi
    ├── schedule/                    # Jadwal shift & libur nasional
    ├── work_tasks/                  # Tugas lapangan, checklist, bukti, SPK PDF, peta ops
    ├── tickets_pm/                  # Tiket SLA, timer, PM & BAST digital
    ├── approvals/                   # Pusat persetujuan berjenjang
    ├── inventory/                   # Katalog, QR/SN scanner, GRN, transfer, opname
    ├── hr_requests/                 # Cuti, lembur, tukar shift, reimburse, payroll slip
    ├── reports/                     # Grafik SLA/PM, Tren Absensi & Disiplin, export
    ├── isp_ops/                     # 7 modul operasional ISP
    ├── guide/                       # Panduan aplikasi interaktif
    └── profile_settings/            # Profil, dark mode, status sinkronisasi offline
```

### 7.2 Rekomendasi Paket Flutter (`pubspec.yaml`)

| Kebutuhan | Paket Rekomendasi |
| --- | --- |
| State Management | `flutter_riverpod` + `riverpod_annotation` |
| Routing | `go_router` (mendukung deep link notifikasi & RBAC guard) |
| HTTP Client | `dio` |
| Database Lokal (Offline-First) | `drift` + `sqlite3_flutter_libs` *(atau `isar`)* |
| Secure Storage & Biometrik | `flutter_secure_storage`, `local_auth` |
| GPS, Geofence & Peta | `geolocator`, `flutter_map`, `latlong2` |
| Kamera & Pemindai QR/Barcode | `camera`, `image_picker`, `mobile_scanner` |
| Tanda Tangan Digital | `signature` |
| Grafik & Analitik | `fl_chart` |
| PDF, Excel & Share | `pdf`, `printing`, `excel`, `share_plus`, `path_provider` |
| Notifikasi & Background Sync | `firebase_messaging`, `flutter_local_notifications`, `workmanager`, `connectivity_plus` |
| Tipografi & Ikon | `google_fonts`, `lucide_icons_flutter` |

### 7.3 Strategi Backend & Database Terpusat
Aplikasi web & Android sudah berbagi **backend Express terpadu (`server/api.ts`)** dengan adapter PostgreSQL (`server/pgdb.ts`, fallback in-memory saat `DATABASE_URL` belum dikonfigurasi):
- **Opsi A (Direkomendasikan untuk Produksi Relasional):** **PostgreSQL** (`DATABASE_URL` pada VPS/server pribadi atau layanan managed seperti Cloud SQL / Supabase) + Express REST API + penyimpanan unggahan file (`/uploads`).
- **Opsi B (Alternatif Real-Time):** **Firebase Firestore + Firebase Auth + Firebase Storage** apabila membutuhkan sinkronisasi offline bawaan penuh.

### 7.4 Mekanisme Sinkronisasi Offline-First
1. **Cache-First Reads:** Setiap halaman membaca dari database lokal (`Drift/SQLite`) terlebih dahulu agar langsung terbuka tanpa loading.
2. **Outbox Sync Queue:** Aksi tulis saat offline (absensi, update checklist, foto bukti, opname) masuk ke tabel `sync_queue` dengan `client_uuid` (idempotency key) dan `created_at_device`.
3. **Auto-Flush:** `WorkManager` + listener `connectivity_plus` mengirim antrean otomatis saat koneksi kembali, dengan *exponential backoff*.
4. **Resolusi Konflik:** Server menyimpan `updated_at` & `server_received_at`. Untuk absensi, waktu asli check-in tetap divalidasi dengan toleransi drift jam perangkat.
5. **Indikator Sinkron:** Banner tipis kuning saat offline dan badge angka jumlah data tertunda di pojok atas sampai sukses tersinkron.

---

## 8. Kebutuhan Non-Fungsional & Keamanan

| Aspek | Target |
| --- | --- |
| **Performa** | Cold start < 2,5 detik; animasi & scroll stabil `60 fps`; ukuran APK release < 40 MB (split per ABI). |
| **Baterai & Data** | Lokasi GPS hanya aktif saat membuka layar Absensi / Peta Operasional (tidak melacak background terus-menerus kecuali mode patroli aktif). |
| **Kompresi Media** | Foto selfie & bukti lapangan dikompresi otomatis ke maks. `480–1280px` (JPEG 72–80%, target < 250 KB/foto). |
| **Keamanan Data** | Token JWT/refresh disimpan di **Android Keystore** (`flutter_secure_storage`), HTTPS/TLS 1.3 wajib, deteksi *root/mock location* untuk absensi, *certificate pinning* opsional di produksi. |
| **Aksesibilitas** | Target sentuh minimal `48×48dp`, rasio kontras teks ≥ `4.5:1`, mendukung *font scaling* sistem. |
| **Lokalisasi** | Bahasa Indonesia (`id_ID`), format tanggal `dd MMM yyyy`, mata uang `Rp`, dukungan zona waktu `WIB / WITA / WIT`. |

---

## 9. Kriteria Penerimaan (Acceptance Criteria) MVP

1. Pengguna dapat login sesuai peran (`Admin`, `Supervisor`, `Finance`, `Karyawan`, termasuk akun **multi-peran**) dan langsung masuk ke halaman awal sesuai gabungan izin RBAC serta melihat label peran gabungan di header.
2. Absensi GPS + selfie memvalidasi radius kantor dengan akurat, menolak lokasi palsu (*mock GPS*), dan tetap tersimpan saat mode pesawat lalu tersinkron otomatis begitu online.
3. Teknisi dapat membuka SPK, mencentang checklist, memindai QR Serial Number alat, melampirkan foto & tanda tangan pelanggan, lalu menghasilkan PDF SPK.
4. Tiket SLA P1/P2 memicu notifikasi push dalam < 10 detik dan menampilkan countdown timer yang akurat.
5. Modul Laporan menampilkan grafik **Tren Absensi & Disiplin** serta **Komparasi SLA & PM per Divisi**, dan mampu mengekspor file PDF & Excel yang dapat dibagikan langsung ke WhatsApp/Email.
6. Seluruh 5 layar utama lulus uji responsif pada layar `360×800dp` hingga `412×915dp` tanpa *overflow*.
