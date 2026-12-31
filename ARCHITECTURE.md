# Arsitektur Modul NetKerja

Kode aplikasi diorganisir berdasarkan **domain bisnis** tanpa memutus impor komponen yang sudah ada.

## 1. Struktur Tipe Data (`src/types/`)

File `src/types.ts` kini berfungsi sebagai *barrel re-export* ringan dari file domain berikut:

| File | Cakupan Tipe |
| --- | --- |
| `src/types/core.ts` | Navigasi, akun/autentikasi, profil perusahaan, RBAC, workflow approval, audit log, pengumuman |
| `src/types/hr.ts` | Divisi, karyawan, jadwal shift, absensi, geofence, jam kerja, cuti, lembur/tukar shift, KPI, sertifikasi, onboarding, payroll |
| `src/types/work.ts` | Jadwal pekerjaan lapangan, pengajuan pekerjaan NOC, preset tugas rutin |
| `src/types/inventory.ts` | Katalog alat/bahan, serial number, gudang, supplier, PO, PR, stock opname, peminjaman, mutasi stok |
| `src/types/customers.ts` | Master pelanggan dan aset perangkat terpasang (CMDB ringan) |
| `src/types/sales.ts` | BOQ, penawaran (quotation), PO pelanggan, invoice proyek |
| `src/types/service.ts` | Tiket & SLA, PM & BAST digital, reimbursement/kasbon, dokumen & SOP |
| `src/types/notifications.ts` | Konfigurasi & rute notifikasi Telegram |
| `src/types/ispOps.ts` | 7 modul operasional ISP (Armada, Infrastruktur, IPAM, RMA, Kas, Upstream, K3) |
| `src/types/state.ts` | Interface gabungan `AppState` |

## 2. Peta Modul Domain (`src/modules/`)

| Modul | Isi Utama | Keterangan |
| --- | --- | --- |
| `src/modules/shared/` | `types.ts`, `dateHelpers.ts`, `index.ts` | Kontrak tipe lintas modul (`ModuleActionDeps`, `AppendAuditFn`, `CanDoFn`, `GuardActionFn`) dan helper tanggal lokal (`getLocalTodayISO`, `getLocalDateTimeMinute`). |
| `src/modules/isp-ops/` | `useIspOpsActions.ts`, `IspOpsModulePages.tsx`, `index.ts` | 7 modul operasional ISP dengan lazy loading per halaman. |
| `src/modules/customers/` | `useCustomerAssetActions.ts`, `customerHelpers.ts`, `index.ts` | Master pelanggan, helper validasi/form pelanggan, dan manajemen aset perangkat terpasang (CMDB). |
| `src/modules/notifications/` | `useDailyTelegramDigests.ts`, `index.ts` | Digest harian otomatis Telegram (pengingat invoice & peringatan SLA), bell notifikasi, pengaturan Telegram. |
| `src/modules/work/` | `useNocRequestActions.ts`, `workScheduleConfig.ts`, `views/*` (`WorkMatrixView`, `WorkBoardView`, `WorkCalendarView`), `modals/*` (`WorkImportModal`, `WorkSpkPrintModal`), `index.ts` | Pengajuan pekerjaan NOC, konstanta/helper jadwal, tampilan matriks/board/kalender, modal impor Excel & cetak SPK, peta operasional, heatmap beban kerja tim. |
| `src/modules/hr/` | `useHrExtraActions.ts`, `attendanceHelpers.ts`, `index.ts` | KPI & sertifikasi, onboarding/offboarding, aturan & override payroll, serta normalizer absensi Excel/CSV. |
| `src/modules/inventory/` | `useInventoryMetaActions.ts`, `modals/*` (`InventoryImportModal`, `StockAdjustModal`, `StockCardModal`, `WarehouseTransferModal`, `InventoryTypesModal`), `index.ts` | Gudang, supplier, jenis item inventory, PO, restock, stock opname, peminjaman alat, label QR, serta modal impor/penyesuaian/kartu stok/transfer/jenis. |
| `src/modules/sales/` | `useSalesActions.ts`, `salesViewTypes.ts`, `tabs/*` (`SalesBoqTab`, `SalesQuotationTab`, `SalesPoTab`, `SalesInvoiceTab`, `SalesAgingTab`, `SalesProfitTab`), `index.ts` | Alur penuh BOQ → Penawaran → PO Pelanggan → SPK/Jadwal → Invoice → Aging → Laba Proyek. |
| `src/modules/service/` | `useServiceActions.ts`, `index.ts` | Tiket & SLA, PM & BAST digital, reimbursement/kasbon, serta dokumen & SOP. |
| `src/modules/system/` | `useAnnouncementActions.ts`, `ModuleLoadingFallback.tsx`, `index.ts` | Pengumuman internal, fallback loading modul lazy, login, dashboard, approval center, audit log, RBAC, command palette, sidebar, dan status PWA offline. |

## 3. Code Splitting & Lazy Loading

Seluruh **32 halaman fitur** (25 halaman utama di `src/App.tsx` + 7 halaman operasional ISP di `src/modules/isp-ops/IspOpsModulePages.tsx`) dimuat secara bertahap menggunakan `React.lazy()` dan dibungkus `<Suspense fallback={<ModuleLoadingFallback />}>` sehingga ukuran bundle awal jauh lebih ringan. Komponen shell (`LoginView`, `Sidebar`, `CommandPalette`, `SettingsModal`, `NotificationBell`, `PWAStatus`) tetap dimuat langsung agar navigasi instan.

## 4. Konvensi Penambahan Fitur Baru

1. Tambahkan interface domain di file yang sesuai dalam `src/types/`.
2. Ekstrak handler/state logic ke hook `use<Nama>Actions.ts` di folder `src/modules/<domain>/` memakai kontrak `ModuleActionDeps`.
3. Ekstrak konstanta, tipe form, dan helper murni ke `src/modules/<domain>/<nama>Helpers.ts`, dan gunakan `getLocalTodayISO` dari `src/modules/shared`.
4. Daftarkan ekspor baru di `src/modules/<domain>/index.ts` dan gunakan `React.lazy()` untuk halaman view baru.
5. Seluruh data tetap tersimpan secara lokal melalui `localStorage` (`src/utils/storage.ts`).
