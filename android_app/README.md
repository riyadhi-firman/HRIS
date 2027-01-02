# KelolaKerja — Aplikasi Android (Flutter)

Aplikasi pendamping mobile resmi untuk **KelolaKerja — HRIS & Operasional ISP** berbasis **Flutter (Material 3)**.

## Fitur Utama

- **Autentikasi & Multi-Peran RBAC:** Login token aman (`flutter_secure_storage`), biometrik (`local_auth`), sinkronisasi multi-peran dari `/api/rbac` (`Admin`, `Supervisor`, `Finance`, `Karyawan`), serta label peran gabungan di header (mis. `Supervisor + Finance`).
- **Lengkapi Data Profil:** Verifikasi kelengkapan foto selfie & data wajib karyawan sebelum masuk ke aplikasi.
- **Absensi Anti-Curang & Peta OpenStreetMap:** Peta geofence interaktif (`flutter_map`), deteksi fake GPS, kamera depan otomatis, dan verifikasi pencocokan wajah ke server (`POST /api/face/verify`).
- **Peta Operasional:** Tampilan peta OpenStreetMap dengan filter pin tugas lapangan, node jaringan POP/ODP, dan radius geofence kantor.
- **Tugas Lapangan & SPK:** Checklist, foto bukti, tanda tangan digital, scan QR/Barcode serial number, dan cetak/share PDF SPK.
- **Tiket SLA & PM/BAST:** Daftar insiden dengan severity badge & checklist pemeliharaan.
- **Akuntansi (Double-Entry):** Layar khusus 4 tab (**Ringkasan**, **Jurnal Umum + Jurnal Manual seimbang**, **Daftar Akun COA 27 akun ISP**, serta **Laba Rugi & Neraca** + ekspor PDF), menghormati penguncian periode Tutup Buku.
- **Layar Khusus Modul Utama:**
  - **Payroll & Slip Gaji PDF** (`payroll_screen.dart`)
  - **Reimbursement + Foto Struk Kamera** (`reimbursement_screen.dart`)
  - **Inventory & Aset 4 Tab** — Katalog & SN, GRN Masuk, Transfer Gudang, Stock Opname + Scanner QR (`inventory_screen.dart`)
  - **Sales & Proyek 4 Tab** — BoQ, Penawaran, PO, Invoice & AR Aging (`sales_screen.dart`)
  - **K3 & Izin Kerja** — Checklist APD interaktif, foto bukti, & TTD digital (`hse_permit_screen.dart`)
  - **Armada & BBM** — Log odometer, liter/nominal BBM, & foto struk (`fleet_screen.dart`)
- **Laporan & Analitik:** Grafik tren absensi/disiplin, komparasi SLA & PM, serta ekspor **PDF**, **Excel (`.xlsx`) native**, dan **CSV**.
- **Offline-First SQLite (`sqflite`) & FCM Ready:** Cache lokal & antrean sinkronisasi (`SyncQueue`) berbasis SQLite (dengan fallback `SharedPreferences`), wrapper **Firebase Cloud Messaging (FCM)** opsional yang aman berjalan tanpa `google-services.json`.
- **Home Screen Widget Android:** Widget native (`NetKerjaWidgetProvider`) menampilkan shift aktif, status absensi, serta jumlah tugas & tiket aktif.
- **Navigasi Adaptif & Tab Lainnya:** Bottom Navigation 5 tab otomatis menyesuaikan peran (mis. akun **Finance** melihat **Akuntansi** & **Approval** di tab utama), sementara tab **Lainnya** dilengkapi pencarian cepat serta 5 grup menu yang sejajar dengan web.

## Prasyarat Build

- **Flutter SDK** `3.27.x` (Dart `3.6+`)
- **Java JDK** `17`
- **Android SDK** (API 26–35)

## Menyiapkan Keystore Rilis (Wajib untuk Produksi)

1. Buat keystore upload (simpan file `.jks` di luar Git):
   ```bash
   keytool -genkey -v -keystore android/app/upload-keystore.jks \
     -keyalg RSA -keysize 2048 -validity 10000 -alias kelolakerja
   ```
2. Salin template konfigurasi signing:
   ```bash
   cp android/key.properties.example android/key.properties
   ```
3. Isi `storePassword`, `keyPassword`, `keyAlias`, dan `storeFile` di `android/key.properties`.

> Jika `android/key.properties` belum dibuat, build rilis otomatis memakai *debug signing* (cocok untuk pengujian internal).

## Build APK & App Bundle

Ganti `https://domain-anda.co.id` dengan URL server KelolaKerja Anda:

```bash
cd android_app
flutter pub get
flutter analyze
flutter test

# Build APK rilis (install langsung di HP Android)
flutter build apk --release --dart-define=API_BASE_URL=https://domain-anda.co.id

# Atau APK split per arsitektur (ukuran lebih kecil)
flutter build apk --release --split-per-abi --dart-define=API_BASE_URL=https://domain-anda.co.id

# Atau App Bundle (Google Play Store)
flutter build appbundle --release --dart-define=API_BASE_URL=https://domain-anda.co.id
```

Hasil build tersedia di:
- `android_app/build/app/outputs/flutter-apk/app-release.apk`
- `android_app/build/app/outputs/bundle/release/app-release.aab`

## Build Otomatis via GitHub Actions

Repository ini menyertakan workflow `.github/workflows/ci.yml` yang menjalankan `flutter analyze`, `flutter test`, dan mem-build file **`app-release.apk`** sebagai artifact yang bisa langsung diunduh dari tab **Actions** di GitHub.

Untuk menyesuaikan URL server di CI, tambahkan Repository Variable **`API_BASE_URL`** di *Settings → Secrets and variables → Actions → Variables*.

## Opsional: Push Notification Firebase (FCM)

Saat ini aplikasi menggunakan notifikasi lokal & sinkronisasi latar belakang (`workmanager` + `flutter_local_notifications`). Untuk mengaktifkan push real-time FCM:
1. Buat project Firebase & daftarkan package `id.net.mmd.netkerja`.
2. Letakkan `google-services.json` di `android_app/android/app/`.
3. Tambahkan plugin `com.google.gms.google-services` di Gradle dan paket `firebase_core` + `firebase_messaging` di `pubspec.yaml`.
