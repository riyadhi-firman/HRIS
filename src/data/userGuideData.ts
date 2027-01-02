import { NavPage, UserRole } from '../types';

export type GuideGroup = 'Utama' | 'Operasional' | 'Master Data' | 'SDM & Organisasi';

export interface GuideModuleItem {
  id: NavPage;
  group: GuideGroup;
  title: string;
  summary: string;
  roles: UserRole[];
  steps: string[];
  tips: string[];
}

export interface GuideWorkflowItem {
  id: string;
  title: string;
  subtitle: string;
  steps: Array<{
    pageId: NavPage;
    label: string;
    detail: string;
  }>;
}

export interface GuideFaqItem {
  q: string;
  a: string;
  category: 'Umum' | 'Absensi & HR' | 'Operasional ISP' | 'Inventory & Keuangan';
}

export interface RoleQuickStart {
  role: UserRole;
  tagline: string;
  checklist: Array<{
    title: string;
    desc: string;
    pageId: NavPage;
  }>;
}

export const ROLE_QUICK_STARTS: RoleQuickStart[] = [
  {
    role: 'Admin',
    tagline: 'Pengelolaan menyeluruh struktur perusahaan, jadwal, payroll, inventory, dan hak akses.',
    checklist: [
      {
        title: 'Lengkapi Struktur & Divisi',
        desc: 'Susun hierarki divisi (NOC, MS/EOS, Lapangan, Admin) dan profil perusahaan.',
        pageId: 'struktur',
      },
      {
        title: 'Tambahkan Data Karyawan & Akun',
        desc: 'Masukkan data personel, kontrak PKWT, kuota cuti, dan atur satu atau lebih peran login (multi-peran) di RBAC.',
        pageId: 'karyawan',
      },
      {
        title: 'Atur Katalog Inventory & Gudang',
        desc: 'Siapkan master barang, multi-gudang, supplier, batas stok minimum, dan serial number.',
        pageId: 'tool',
      },
      {
        title: 'Konfigurasi Alur Persetujuan',
        desc: 'Tetapkan jenjang approval lintas modul (Cuti, Lembur, PR, PO, Reimbursement).',
        pageId: 'approval',
      },
      {
        title: 'Pantau Ringkasan & Ekspor Laporan',
        desc: 'Unduh laporan eksekutif PDF, rekap absensi bulanan, dan analisis SLA/PM per divisi.',
        pageId: 'ringkasan',
      },
    ],
  },
  {
    role: 'Supervisor',
    tagline: 'Fokus mengoordinasikan jadwal tim, pekerjaan lapangan, tiket SLA, dan persetujuan divisi.',
    checklist: [
      {
        title: 'Cek Ringkasan Harian',
        desc: 'Pantau tugas terlambat, bentrok jadwal tim, tiket P1/P2 terbuka, dan stok menipis.',
        pageId: 'ringkasan',
      },
      {
        title: 'Tinjau Kotak Masuk Persetujuan',
        desc: 'Setujui atau tolak pengajuan cuti, lembur, tukar shift, koreksi absen, dan PR divisi.',
        pageId: 'approval',
      },
      {
        title: 'Jadwalkan Tugas & SPK Tim',
        desc: 'Atur penugasan teknisi, material, cetak SPK, dan pantau permintaan dari NOC.',
        pageId: 'pekerjaan',
      },
      {
        title: 'Monitor Tiket SLA & PM/BAST',
        desc: 'Pastikan insiden selesai sesuai target SLA dan BAST pemeliharaan ditandatangani.',
        pageId: 'tiket',
      },
      {
        title: 'Evaluasi Kinerja per Divisi',
        desc: 'Buka menu Laporan untuk melihat perbandingan SLA, MTTR, dan penyelesaian PM tim.',
        pageId: 'laporan',
      },
    ],
  },
  {
    role: 'Finance',
    tagline: 'Pengelolaan akuntansi double-entry, kas operasional, payroll, penagihan invoice, PO, dan tutup buku bulanan.',
    checklist: [
      {
        title: 'Atur Daftar Akun (COA) & Saldo Awal',
        desc: 'Periksa akun default ISP di menu Akuntansi dan catat jurnal saldo awal kas, bank, piutang, aset, dan modal.',
        pageId: 'akuntansi',
      },
      {
        title: 'Sinkron Otomatis Transaksi Operasional',
        desc: 'Tarik otomatis data Kas, Invoice, Reimbursement, Payroll, Penyusutan Aset, PO, dan HPP stok ke Jurnal Umum.',
        pageId: 'akuntansi',
      },
      {
        title: 'Verifikasi Reimbursement & Pembelian',
        desc: 'Setujui klaim biaya lapangan dan PO pembelian perangkat sebelum dicairkan dan dijurnal.',
        pageId: 'approval',
      },
      {
        title: 'Pantau Kas Operasional & Payroll',
        desc: 'Kelola arus kas masuk/keluar non-proyek dan finalisasi periode rekap gaji bulanan.',
        pageId: 'kas',
      },
      {
        title: 'Cetak Laporan Laba Rugi & Neraca',
        desc: 'Review Buku Besar, Neraca Saldo, Laba Rugi, serta Neraca dan ekspor CSV/cetak untuk manajemen.',
        pageId: 'akuntansi',
      },
      {
        title: 'Tutup Buku & Kunci Periode Bulanan',
        desc: 'Buat jurnal penutup otomatis ke Laba Ditahan dan kunci periode agar laporan final tidak berubah.',
        pageId: 'akuntansi',
      },
    ],
  },
  {
    role: 'Karyawan',
    tagline: 'Akses mandiri harian untuk absensi, jadwal shift, pengajuan cuti/lembur, dan tugas lapangan.',
    checklist: [
      {
        title: 'Lengkapi Foto Selfie & Data Profil',
        desc: 'Saat login pertama, lengkapi foto selfie, KTP, kontak, alamat, dan kontak darurat agar dapat mengakses portal.',
        pageId: 'portal',
      },
      {
        title: 'Absen Check-In & Check-Out',
        desc: 'Lakukan absensi harian langsung dari Portal Karyawan dengan kamera & GPS aktif.',
        pageId: 'portal',
      },
      {
        title: 'Cek Jadwal Shift Pribadi',
        desc: 'Lihat jadwal kerja bulanan, hari libur nasional, dan kode shift piket (M).',
        pageId: 'jadwal',
      },
      {
        title: 'Ajukan Cuti, Lembur, atau Tukar Shift',
        desc: 'Pantau status persetujuan secara real-time hingga tersinkron ke jadwal kerja.',
        pageId: 'cuti',
      },
      {
        title: 'Update Tiket & Isi BAST Digital',
        desc: 'Tindak lanjuti tiket gangguan yang ditugaskan dan lengkapi checklist PM pelanggan.',
        pageId: 'pm',
      },
      {
        title: 'Ajukan Reimbursement Biaya',
        desc: 'Unggah bukti struk BBM, tol, atau makan lembur langsung dari menu Reimbursement.',
        pageId: 'reimburse',
      },
    ],
  },
];

export const GUIDE_MODULES: GuideModuleItem[] = [
  // Utama
  {
    id: 'ringkasan',
    group: 'Utama',
    title: 'Ringkasan Eksekutif',
    summary: 'Pusat kendali harian berisi KPI prioritas, grafik tren kehadiran/lembur/SPK, pengumuman internal, serta peringatan dini operasional.',
    roles: ['Admin', 'Supervisor'],
    steps: [
      'Pantau kartu KPI teratas: tugas terlambat, jadwal hari ini/besok, stok menipis, dan cuti menunggu.',
      'Periksa strip alert operasional untuk tiket P1/P2, kontrak/sertifikasi ≤ 30 hari, dan alat perlu servis.',
      'Tandai status tugas terlambat/hari ini langsung dari tabel mini menggunakan tombol Jalan atau Selesai.',
      'Klik tombol Export PDF di header atas untuk mengunduh ringkasan eksekutif dalam tabel A4 landscape siap cetak.',
    ],
    tips: [
      'Gunakan fitur Pengumuman Internal untuk menyampaikan info penting yang langsung tampil di Portal Karyawan.',
      'Klik langsung kartu stok atau cuti menunggu untuk berpindah cepat ke modul terkait.',
    ],
  },
  {
    id: 'portal',
    group: 'Utama',
    title: 'Portal Karyawan Mandiri',
    summary: 'Halaman self-service bagi karyawan untuk melengkapi profil & foto selfie, absen harian dengan GPS & kamera, melihat jadwal shift, daftar tugas, alat pinjaman, dan pengajuan.',
    roles: ['Admin', 'Supervisor', 'Karyawan'],
    steps: [
      'Saat login pertama akun Karyawan, lengkapi foto selfie dan data pribadi wajib (HP, email, KTP, tanggal lahir, jenis kelamin, alamat, kontak darurat).',
      'Izinkan akses lokasi (GPS) dan kamera pada browser sebelum melakukan check-in/out.',
      'Pastikan lokasi berada dalam radius kantor/site yang telah ditentukan di pengaturan Geofence.',
      'Pantau ringkasan saldo cuti, tugas aktif, serta pengumuman terbaru dari manajemen.',
      'Gunakan tombol Ubah Profil kapan saja untuk memperbarui foto selfie, alamat, kontak darurat, atau rekening payroll.',
    ],
    tips: [
      'Jika lupa absen atau kendala sinyal, ajukan Koreksi Absensi agar diverifikasi atasan.',
    ],
  },
  {
    id: 'approval',
    group: 'Operasional',
    title: 'Persetujuan Berjenjang',
    summary: 'Kotak masuk terpadu lintas modul (Cuti, Lembur, Tukar Shift, Koreksi Absensi, Reimbursement, PR, PO, Penawaran) beserta pengaturan alur approval.',
    roles: ['Admin', 'Supervisor'],
    steps: [
      'Saring pengajuan berdasarkan modul, divisi, atau status (Menunggu, Disetujui, Ditolak).',
      'Tinjau detail pengajuan dan indikator alur tahap persetujuan (Approval Steps).',
      'Klik Setujui atau Tolak (sertakan alasan penolakan agar jelas bagi pengaju).',
      'Admin dapat membuka tab konfigurasi alur untuk menambah/mengubah level approval per modul atau divisi.',
    ],
    tips: [
      'Pengajuan berstatus Menunggu memiliki indikator denyut (pulse) halus agar cepat terlihat.',
    ],
  },

  // Operasional
  {
    id: 'jadwal',
    group: 'Operasional',
    title: 'Jadwal Kerja Bulanan',
    summary: 'Matriks jadwal shift bulanan bergaya spreadsheet untuk seluruh divisi, lengkap dengan libur nasional, piket (M), dan ekspor PDF/Excel.',
    roles: ['Admin', 'Supervisor', 'Karyawan'],
    steps: [
      'Pilih bulan & tahun pada navigator atas, lalu gunakan filter divisi atau pencarian nama.',
      'Klik sel tanggal untuk mengubah kode shift (Reguler, Shift 1/2/3, Piket M/M1/M2/M3, Libur, Cuti, Sakit, Izin).',
      'Gunakan fitur Isi Massal atau Preset Rotasi Shift untuk mempercepat penyusunan roster bulanan.',
      'Ekspor hasil jadwal ke format PDF landscape atau Excel (.xlsx) untuk distribusi tim.',
    ],
    tips: [
      'Cuti & tukar shift yang sudah disetujui otomatis tersinkron ke matriks jadwal ini.',
    ],
  },
  {
    id: 'pekerjaan',
    group: 'Operasional',
    title: 'Jadwal Pekerjaan (SPK)',
    summary: 'Penjadwalan tugas operasional & proyek pelanggan lengkap dengan deteksi bentrok jadwal tim, permintaan pekerjaan NOC, dan cetak SPK.',
    roles: ['Admin', 'Supervisor'],
    steps: [
      'Tambahkan tugas baru atau terima permintaan pekerjaan dari tab Permintaan NOC.',
      'Pilih pelanggan, divisi, anggota tim, serta alat/material yang dibutuhkan.',
      'Periksa peringatan bentrok jadwal bila teknisi sedang libur, cuti, atau kelebihan beban.',
      'Cetak SPK digital dan pantau status progres (Belum Mulai, Berjalan, Review, Selesai, Ditunda).',
    ],
    tips: [
      'Tersedia tampilan Daftar, Kalender, Matriks Bulanan, dan Peta Operasional.',
    ],
  },
  {
    id: 'penjualan',
    group: 'Operasional',
    title: 'Penjualan & BoQ',
    summary: 'Alur lengkap pra-penjualan hingga penagihan: penyusunan BoQ dari katalog inventory, Penawaran, PO Pelanggan, Invoice termin, dan analisis laba vs HPP.',
    roles: ['Admin', 'Supervisor'],
    steps: [
      'Susun BoQ baru dengan mengambil harga langsung dari katalog Inventory & Aset.',
      'Konversi BoQ menjadi Penawaran resmi dan cetak PDF untuk dikirim ke pelanggan.',
      'Catat PO Pelanggan yang disetujui, lalu terbitkan Invoice termin sesuai progres.',
      'Pantau aging piutang serta margin laba proyek dibanding biaya material/HPP pada tab Profit.',
    ],
    tips: [
      'Biaya reimbursement yang dikaitkan ke PO pelanggan akan terakumulasi otomatis pada perhitungan proyek.',
    ],
  },
  {
    id: 'tiket',
    group: 'Operasional',
    title: 'Tiket & SLA',
    summary: 'Pelacakan insiden jaringan NOC/MS/EOS dengan prioritas P1–P4, penghitung MTTR, target SLA, eskalasi, dan ekspor laporan pelanggan.',
    roles: ['Admin', 'Supervisor', 'Karyawan'],
    steps: [
      'Buat tiket gangguan baru: pilih pelanggan, divisi penanggung jawab, prioritas (P1–P4), dan target SLA.',
      'Catat waktu respon pertama (Responded At) saat tim mulai menangani.',
      'Setelah pulih, isi akar masalah (root cause), solusi, ubah status ke Selesai agar MTTR tercatat akurat.',
      'Gunakan fitur ekspor SLA & PM pelanggan untuk laporan bulanan ke klien.',
    ],
    tips: [
      'Tiket P1 - Kritis dan P2 - Tinggi yang masih terbuka disorot animasi pulse halus agar menjadi prioritas.',
    ],
  },
  {
    id: 'laporan',
    group: 'Operasional',
    title: 'Laporan & Analisis Komparatif',
    summary: 'Rekapitulasi performa pekerjaan, beban tim, pemakaian material, analisis komparatif tiket SLA & PM per divisi, serta grafik tren absensi & tingkat kedisiplinan per divisi.',
    roles: ['Admin', 'Supervisor'],
    steps: [
      'Pilih mode periode (Per Bulan atau Semua Periode) untuk menyaring seluruh metrik dan grafik.',
      'Tinjau rekap per status, divisi, pelanggan, beban kerja karyawan, dan pemakaian material.',
      'Periksa bagian Analisis Komparatif Tiket SLA & PM per Divisi (kepatuhan SLA, MTTR, PM selesai, dan skor komposit).',
      'Gulir ke bagian Analisis Tren Absensi & Tingkat Kedisiplinan per Divisi untuk melihat tren harian/bulanan (mode Komposisi atau Tren %) serta peringkat skor disiplin.',
      'Gunakan Export Excel (.xlsx) untuk seluruh sheet termasuk SLA & PM per Divisi, Absensi & Disiplin, serta Tren Absensi — atau Export PDF pada masing-masing bagian analisis.',
    ],
    tips: [
      'Di grafik SLA/PM, gunakan tombol Volume vs MTTR vs Target; di grafik absensi, beralih antara Komposisi & Tren % atau Tingkat % & Status.',
    ],
  },
  {
    id: 'lembur',
    group: 'Operasional',
    title: 'Lembur & Tukar Shift',
    summary: 'Pengelolaan pengajuan jam lembur dan tukar shift antar karyawan dengan sinkronisasi otomatis ke Jadwal Kerja dan Payroll.',
    roles: ['Admin', 'Supervisor', 'Karyawan'],
    steps: [
      'Pilih tab Lembur untuk mengajukan jam kerja tambahan lengkap dengan tanggal, durasi, dan alasan.',
      'Pilih tab Tukar Shift untuk mengusulkan pergantian shift dengan rekan satu tim/divisi.',
      'Supervisor/Admin memverifikasi pengajuan di modul ini atau lewat Pusat Persetujuan.',
    ],
    tips: [
      'Lembur berstatus Disetujui otomatis dihitung dalam Rekap Payroll bulanan.',
    ],
  },
  {
    id: 'pm',
    group: 'Operasional',
    title: 'PM & BAST Digital',
    summary: 'Formulir Preventive Maintenance POP/ODP/CPE/AC dengan checklist kondisi aset, tanda tangan digital teknisi & pelanggan, dan cetak BAST.',
    roles: ['Admin', 'Supervisor', 'Karyawan'],
    steps: [
      'Buat laporan PM baru berdasarkan template aset (POP, ODP/FO, Router Pelanggan, AC, dll.).',
      'Isi hasil pemeriksaan tiap item checklist (Baik, Perlu Perhatian, atau Tidak Ada).',
      'Tambahkan tanda tangan digital teknisi serta perwakilan pelanggan/pimpinan.',
      'Ubah status menjadi Selesai agar masuk ke perhitungan laporan performa PM per divisi.',
    ],
    tips: [
      'Tersedia fitur penomoran otomatis BAST dan pratinjau cetak dokumen resmi.',
    ],
  },
  {
    id: 'reimburse',
    group: 'Operasional',
    title: 'Reimbursement & Kasbon',
    summary: 'Pengajuan klaim BBM, tol, makan lembur, akomodasi, material darurat, dan kasbon dengan lampiran foto struk.',
    roles: ['Admin', 'Supervisor', 'Karyawan'],
    steps: [
      'Input jenis biaya, nominal, keterangan, serta unggah foto nota/struk sebagai bukti.',
      'Kaitkan ke tugas atau PO pelanggan bila biaya tersebut terkait proyek tertentu.',
      'Pantau proses verifikasi hingga status berubah menjadi Disetujui dan Dibayar.',
    ],
    tips: [
      'Admin dapat mengekspor rekap klaim untuk pencairan keuangan dan buku kas.',
    ],
  },
  {
    id: 'pengajuan_pembelian',
    group: 'Operasional',
    title: 'Pembelian Perangkat (PR)',
    summary: 'Pengajuan kebutuhan pembelian perangkat/material oleh leader divisi yang dapat disetujui berjenjang dan dikonversi langsung ke PO.',
    roles: ['Admin', 'Supervisor'],
    steps: [
      'Buat PR baru: isi urgensi, tanggal dibutuhkan, daftar item beserta estimasi harga.',
      'Tunggu proses approval berjenjang hingga status Disetujui.',
      'Klik Konversi ke PO untuk meneruskan pengadaan ke modul Inventory & Aset tanpa input ulang.',
    ],
    tips: [
      'Status penerimaan barang dari PO (termasuk diterima sebagian) akan tampil sebagai tautan langsung pada PR.',
    ],
  },
  {
    id: 'payroll',
    group: 'Operasional',
    title: 'Rekap Payroll',
    summary: 'Kalkulasi estimasi gaji bulanan otomatis dari kehadiran, lembur disetujui, tunjangan piket libur (M), potongan telat/alpha, dan cetak slip gaji PDF.',
    roles: ['Admin'],
    steps: [
      'Pastikan jadwal kerja, absensi bulanan, dan lembur bulan berjalan sudah final.',
      'Atur parameter gaji pokok, tarif lembur, tunjangan piket, serta potongan per karyawan.',
      'Ekspor rekap payroll ke Excel atau cetak slip gaji PDF individual.',
    ],
    tips: [
      'Perubahan koreksi absensi dan lembur yang disetujui otomatis memperbarui angka estimasi payroll.',
    ],
  },
  {
    id: 'armada',
    group: 'Operasional',
    title: 'Armada & Logbook BBM',
    summary: 'Pencatatan kendaraan operasional, pengingat STNK/KIR/servis berkala, riwayat odometer, dan pemakaian BBM.',
    roles: ['Admin', 'Supervisor', 'Karyawan'],
    steps: [
      'Daftarkan kendaraan lengkap dengan plat nomor, penanggung jawab, dan tanggal jatuh tempo dokumen.',
      'Catat pengisian BBM dan odometer setiap perjalanan lapangan.',
      'Pantau indikator jatuh tempo pajak/KIR/servis agar armada tetap siap operasi.',
    ],
    tips: [
      'Membantu menghitung efisiensi konsumsi BBM per kendaraan atau per kilometer.',
    ],
  },
  {
    id: 'rma',
    group: 'Operasional',
    title: 'RMA & Garansi Vendor',
    summary: 'Pelacakan perangkat rusak yang diklaim ke vendor beserta nomor RMA, status pengiriman, unit loaner sementara, dan SN pengganti.',
    roles: ['Admin', 'Supervisor', 'Karyawan'],
    steps: [
      'Buat tiket RMA dengan nama perangkat, serial number (SN) rusak, sumber (stok/pelanggan), dan vendor.',
      'Isi SN unit pengganti sementara (loaner) bila diperlukan selama perbaikan.',
      'Saat klaim selesai, masukkan SN pengganti baru agar status perangkat tersinkron ke inventory & aset pelanggan.',
    ],
    tips: [
      'Klaim berstatus Menunggu Kirim ditandai pulse halus agar segera diproses ke vendor.',
    ],
  },
  {
    id: 'kas',
    group: 'Operasional',
    title: 'Kas Operasional',
    summary: 'Buku kas kecil & arus kas operasional non-proyek (utilitas, upstream, BBM, reimbursement) dengan saldo berjalan otomatis.',
    roles: ['Admin', 'Finance'],
    steps: [
      'Catat setiap pemasukan dan pengeluaran kas lengkap dengan kategori, tanggal, dan keterangan.',
      'Pantau saldo berjalan, ringkasan kas masuk vs keluar per periode.',
      'Ekspor laporan arus kas untuk pembukuan bulanan atau sinkronkan ke Jurnal Umum di menu Akuntansi.',
    ],
    tips: [
      'Pisahkan pencatatan berdasarkan kategori agar mudah dievaluasi tiap akhir bulan.',
    ],
  },
  {
    id: 'akuntansi',
    group: 'Operasional',
    title: 'Akuntansi & Laporan Keuangan',
    summary: 'Sistem akuntansi double-entry lengkap (9 tab): COA, Jurnal Umum, Buku Besar, Neraca Saldo, Laba Rugi & Neraca, Rekonsiliasi Bank (CSV), Anggaran vs Realisasi, Pajak (PPN/PPh 21), dan Tutup Buku.',
    roles: ['Admin', 'Finance'],
    steps: [
      'Atur Daftar Akun (COA) dan input saldo awal melalui Jurnal Manual (Debit = Kredit).',
      'Klik Sinkron Otomatis untuk menarik jurnal dari Kas Operasional, Invoice Proyek, Reimbursement Dibayar, Arsip Payroll, Penyusutan Aset, PO/GRN & Retur, serta Pemakaian Stok (HPP).',
      'Gunakan tab Rekonsiliasi Bank untuk mengimpor mutasi CSV & mencocokkan otomatis dengan jurnal, tab Anggaran untuk target vs realisasi, dan tab Pajak untuk rekap & setoran PPN/PPh 21.',
      'Review Buku Besar, Neraca Saldo, Laba Rugi & Neraca, lalu tutup & kunci bulan final melalui tab Tutup Buku.',
    ],
    tips: [
      'Sinkronisasi bersifat anti-duplikat dan otomatis melewati periode yang sudah ditutup/dikunci.',
      'Catat faktur pajak pembelian dengan mendebit akun 1106 PPN Masukan agar otomatis dikreditkan terhadap PPN Keluaran.',
    ],
  },
  {
    id: 'k3',
    group: 'Operasional',
    title: 'K3 & Izin Kerja (HSE)',
    summary: 'Pengelolaan Work Permit pekerjaan berisiko tinggi (panjat tower, listrik, galian FO), checklist APD wajib, serta laporan insiden/near-miss.',
    roles: ['Admin', 'Supervisor', 'Karyawan'],
    steps: [
      'Ajukan Izin Kerja K3 sebelum pekerjaan berisiko tinggi dimulai dengan mencantumkan lokasi, tim, pengawas, dan tingkat risiko.',
      'Centang seluruh APD wajib yang harus dibawa tim lapangan.',
      'Catat setiap insiden atau kondisi near-miss pada tab Insiden beserta tindakan korektifnya.',
    ],
    tips: [
      'Izin risiko Kritis/Tinggi dan insiden Berat/Sedang yang masih terbuka diberi penanda pulse visual.',
    ],
  },

  // Master Data
  {
    id: 'pelanggan',
    group: 'Master Data',
    title: 'Data Pelanggan',
    summary: 'Direktori pelanggan ISP beserta layanan, PIC, kontak, lokasi, aset CPE terpasang, serta riwayat tiket/PM.',
    roles: ['Admin', 'Supervisor'],
    steps: [
      'Tambahkan data pelanggan lengkap dengan alamat, koordinat, kontak PIC, dan paket layanan.',
      'Pantau daftar aset/perangkat pelanggan (Serial Number) yang terpasang di lokasi klien.',
      'Akses cepat riwayat tiket gangguan, pekerjaan SPK, dan dokumen PM/BAST tiap pelanggan.',
    ],
    tips: [
      'Data pelanggan di sini otomatis muncul sebagai pilihan di modul Jadwal Pekerjaan, Tiket, dan Penjualan.',
    ],
  },
  {
    id: 'tool',
    group: 'Master Data',
    title: 'Inventory & Aset',
    summary: 'Manajemen stok multi-gudang, lokasi rak/bin, batch/expiry, serial number, PO & penerimaan parsial (GRN), retur vendor, valuasi HPP (FIFO/LIFO/Moving Avg), depresiasi aset, dan opname.',
    roles: ['Admin', 'Supervisor'],
    steps: [
      'Kelola katalog barang, kode rak/bin, batas stok minimum, dan serial number per unit.',
      'Buat PO ke supplier, lalu catat penerimaan penuh atau bertahap (GRN) termasuk nomor Surat Jalan & batch/kadaluwarsa.',
      'Gunakan fitur Mutasi Gudang (dengan pilihan SN) untuk memindahkan stok antar gudang.',
      'Pantau tab Biaya & HPP dengan pilihan metode valuasi (Statis, Moving Average, FIFO, LIFO), serta tab Aset Tetap untuk depresiasi & disposal.',
    ],
    tips: [
      'Gunakan fitur Scan Barcode/QR dan cetak label untuk mempercepat stock opname fisik di gudang.',
    ],
  },
  {
    id: 'preset',
    group: 'Master Data',
    title: 'Preset Jadwal Rutin',
    summary: 'Template pola rotasi shift (NOC, MS/EOS) dan daftar pekerjaan rutin harian/mingguan/bulanan.',
    roles: ['Admin', 'Supervisor'],
    steps: [
      'Susun pola rotasi shift berulang (misal: Pagi-Siang-Malam-Libur) untuk diterapkan ke matriks jadwal.',
      'Buat template pekerjaan rutin agar penjadwalan PM atau pengecekan berkala menjadi lebih cepat.',
    ],
    tips: [
      'Menghemat waktu saat membuat roster bulanan bagi tim shift 24/7.',
    ],
  },
  {
    id: 'dokumen',
    group: 'Master Data',
    title: 'Dokumen & SOP',
    summary: 'Pustaka terpusat untuk menyimpan SOP NOC/lapangan, form K3, topologi jaringan, panduan perangkat, serta kontrak pelanggan.',
    roles: ['Admin', 'Supervisor', 'Karyawan'],
    steps: [
      'Unggah atau tulis dokumen baru lengkap dengan kategori dan nomor versi.',
      'Gunakan kolom pencarian untuk menemukan SOP atau topologi dengan cepat saat penanganan gangguan.',
    ],
    tips: [
      'Tautkan dokumen eksternal bila file berukuran besar disimpan di cloud storage perusahaan.',
    ],
  },
  {
    id: 'infrastruktur',
    group: 'Master Data',
    title: 'Aset POP / ODP',
    summary: 'Inventarisasi node jaringan (POP, ODC, ODP, Tower) beserta kapasitas port, sumber listrik, masa sewa lokasi, dan jadwal PM.',
    roles: ['Admin', 'Supervisor', 'Karyawan'],
    steps: [
      'Catat setiap titik node lengkap dengan koordinat, kapasitas port total vs terpakai, dan sumber daya.',
      'Pantau masa sewa lokasi dan jadwal PM berikutnya untuk mencegah downtime tak terduga.',
    ],
    tips: [
      'Node dengan kapasitas port hampir penuh mudah dikenali untuk perencanaan ekspansi.',
    ],
  },
  {
    id: 'ipam',
    group: 'Master Data',
    title: 'IPAM & VLAN',
    summary: 'Pengelolaan blok subnet IP publik/privat, ID VLAN, gateway, alokasi pelanggan, serta deteksi konflik alamat IP.',
    roles: ['Admin', 'Supervisor', 'Karyawan'],
    steps: [
      'Tambahkan blok subnet/CIDR dan VLAN beserta deskripsi penggunaannya.',
      'Alokasikan alamat IP ke perangkat atau pelanggan agar tidak terjadi duplikasi.',
    ],
    tips: [
      'Meminimalkan salah konfigurasi dan mempercepat troubleshooting tim NOC.',
    ],
  },
  {
    id: 'upstream',
    group: 'Master Data',
    title: 'Vendor Upstream',
    summary: 'Catatan kontrak bandwidth transit/IIX/colocation, SLA vendor, tanggal jatuh tempo sewa, dan log gangguan upstream.',
    roles: ['Admin', 'Supervisor'],
    steps: [
      'Masukkan detail kontrak kapasitas, nilai sewa, kontak NOC vendor, dan target SLA.',
      'Catat riwayat gangguan upstream untuk bahan evaluasi & klaim restitusi SLA.',
    ],
    tips: [
      'Pantau tanggal akhir kontrak agar perpanjangan bandwidth dilakukan tepat waktu.',
    ],
  },

  // SDM & Organisasi
  {
    id: 'struktur',
    group: 'SDM & Organisasi',
    title: 'Struktur & Divisi',
    summary: 'Pengelolaan bagan organisasi, profil perusahaan, hierarki divisi/sub-divisi, serta lokasi kantor.',
    roles: ['Admin'],
    steps: [
      'Perbarui nama, alamat, dan kontak profil perusahaan untuk header dokumen PDF/Excel.',
      'Tambahkan divisi utama serta sub-divisi sesuai kebutuhan operasional ISP.',
    ],
    tips: [
      'Hierarki divisi menentukan cakupan data yang dilihat oleh akun Supervisor (Leader Divisi).',
    ],
  },
  {
    id: 'karyawan',
    group: 'SDM & Organisasi',
    title: 'Data Karyawan',
    summary: 'Direktori lengkap data personel, NIK, foto selfie profil, indikator kelengkapan data, divisi, jabatan, status aktif, tanggal kontrak, dan kuota cuti tahunan.',
    roles: ['Admin'],
    steps: [
      'Tambahkan atau impor data karyawan lengkap dengan NIK dan divisi.',
      'Isi tanggal berakhir PKWT agar muncul pengingat otomatis 30 hari sebelum habis.',
      'Tetapkan kuota cuti tahunan agar saldo cuti terhitung akurat.',
      'Pantau indikator titik hijau (profil & selfie lengkap) atau kuning (belum dilengkapi karyawan) di samping nama karyawan.',
    ],
    tips: [
      'Pastikan akun login di menu Hak Akses (RBAC) tertaut ke profil karyawan terkait agar alur lengkapi profil otomatis berjalan; peran yang dipilih di tab Peran Karyawan otomatis ikut tercentang saat membuat akun.',
    ],
  },
  {
    id: 'onboarding',
    group: 'SDM & Organisasi',
    title: 'Onboarding & Offboarding',
    summary: 'Checklist terstruktur untuk proses karyawan masuk (seragam, akun, alat kerja, induksi K3) maupun keluar (serah terima aset).',
    roles: ['Admin', 'Supervisor'],
    steps: [
      'Buat rencana Onboarding untuk karyawan baru atau Offboarding untuk karyawan resign.',
      'Tandai setiap item checklist seiring penyelesaian serah terima akun dan perangkat kerja.',
    ],
    tips: [
      'Memastikan tidak ada alat kerja atau akses jaringan yang tertinggal saat karyawan berhenti.',
    ],
  },
  {
    id: 'kpi',
    group: 'SDM & Organisasi',
    title: 'KPI & Kontrak',
    summary: 'Pemantauan masa berlaku kontrak PKWT, sertifikasi teknis (MTCNA/CCNA/K3), serta evaluasi skor KPI karyawan.',
    roles: ['Admin', 'Supervisor'],
    steps: [
      'Pantau peringatan kontrak atau sertifikasi yang akan kedaluwarsa dalam 30 hari.',
      'Tambahkan catatan sertifikasi teknis dan lakukan evaluasi KPI periodik.',
    ],
    tips: [
      'Ringkasan kontrak/sertifikasi ≤ 30 hari otomatis ditampilkan di halaman Ringkasan.',
    ],
  },
  {
    id: 'cuti',
    group: 'SDM & Organisasi',
    title: 'Manajemen Cuti',
    summary: 'Pengajuan, pemantauan saldo cuti tahunan, serta persetujuan yang otomatis memperbarui Jadwal Kerja.',
    roles: ['Admin', 'Supervisor', 'Karyawan'],
    steps: [
      'Pilih karyawan, jenis cuti/izin/sakit, rentang tanggal, dan alasan pengajuan.',
      'Atasan dapat menyetujui atau menolak dari tabel ini maupun lewat Pusat Persetujuan.',
    ],
    tips: [
      'Cuti yang disetujui otomatis menandai sel tanggal terkait di Jadwal Kerja Bulanan.',
    ],
  },
  {
    id: 'absensi',
    group: 'SDM & Organisasi',
    title: 'Absensi & Rekap Kehadiran',
    summary: 'Pencatatan kehadiran harian dengan verifikasi foto & GPS, matriks bulanan, koreksi absensi mandiri, serta ekspor PDF/Excel.',
    roles: ['Admin', 'Supervisor'],
    steps: [
      'Gunakan tab Harian untuk memantau jam masuk/pulang, bukti foto+GPS, dan keterlambatan.',
      'Gunakan tab Matriks untuk melihat pola kehadiran sebulan penuh seluruh tim.',
      'Buka tab Rekap Bulanan lalu klik Export PDF untuk mengunduh laporan tabel lengkap beserta KPI, ringkasan per divisi, dan tanda tangan.',
      'Verifikasi pengajuan karyawan pada tab Koreksi Absensi.',
    ],
    tips: [
      'Import Excel hanya digunakan untuk status Sakit, Izin, Cuti, Alpha, atau Libur karena Hadir/Terlambat wajib bukti GPS & kamera langsung.',
    ],
  },
  {
    id: 'audit',
    group: 'SDM & Organisasi',
    title: 'Log Audit',
    summary: 'Jejak riwayat otomatis setiap perubahan penting di aplikasi (jadwal, tugas, cuti, lembur, stok, PO, dan pengaturan).',
    roles: ['Admin'],
    steps: [
      'Filter riwayat berdasarkan kategori, nama pelaku, atau rentang tanggal.',
      'Gunakan log audit untuk menelusuri siapa dan kapan suatu perubahan data dilakukan.',
    ],
    tips: [
      'Dapat diekspor jika dibutuhkan untuk keperluan pemeriksaan internal.',
    ],
  },
  {
    id: 'rbac',
    group: 'SDM & Organisasi',
    title: 'Hak Akses (RBAC)',
    summary: 'Pengaturan matriks izin (Lihat, Tambah, Ubah, Hapus, Setujui, Export) per peran serta manajemen akun & karyawan multi-peran.',
    roles: ['Admin'],
    steps: [
      'Centang atau hapus centang izin tiap modul untuk peran Admin, Supervisor, Finance, dan Karyawan.',
      'Pada tab Akun User, centang satu atau beberapa peran (mis. Supervisor + Finance) untuk memberi gabungan izin pada 1 akun login.',
      'Pada tab Peran Karyawan, aktifkan chip peran langsung pada baris karyawan; seluruh peran akan otomatis terpilih saat membuat akun dari karyawan tersebut.',
      'Perubahan multi-peran otomatis tersinkron ke aplikasi Android (label peran gabungan & daftar halaman yang diizinkan).',
    ],
    tips: [
      'Gunakan peran Finance untuk staf akuntansi agar memiliki akses penuh keuangan & Tutup Buku tanpa akses pengaturan Admin/RBAC.',
      'Izin akhir akun multi-peran adalah gabungan (union) dari semua peran aktif, termasuk akses persetujuan (approval) lintas peran.',
      'Admin dapat memakai dropdown Pratinjau Peran di bagian bawah sidebar untuk menguji tampilan Supervisor/Finance/Karyawan.',
    ],
  },
];

export const GUIDE_WORKFLOWS: GuideWorkflowItem[] = [
  {
    id: 'hr-payroll',
    title: 'Alur SDM, Absensi & Payroll',
    subtitle: 'Dari penyusunan shift hingga penerbitan slip gaji bulanan',
    steps: [
      { pageId: 'jadwal', label: '1. Jadwal Kerja', detail: 'Susun shift bulanan & libur nasional.' },
      { pageId: 'portal', label: '2. Absensi GPS/Kamera', detail: 'Check-in/out harian oleh karyawan.' },
      { pageId: 'cuti', label: '3. Cuti & Lembur', detail: 'Pengajuan mandiri dari portal/modul.' },
      { pageId: 'approval', label: '4. Persetujuan', detail: 'Verifikasi berjenjang oleh atasan.' },
      { pageId: 'absensi', label: '5. Rekap Absensi', detail: 'Validasi & ekspor PDF/Excel bulanan.' },
      { pageId: 'payroll', label: '6. Rekap Payroll', detail: 'Hitung gaji, lembur, dan cetak slip.' },
    ],
  },
  {
    id: 'isp-sla-pm',
    title: 'Alur Tiket Gangguan SLA & PM',
    subtitle: 'Penanganan insiden cepat hingga evaluasi performa divisi',
    steps: [
      { pageId: 'tiket', label: '1. Catat Tiket SLA', detail: 'Tentukan prioritas P1–P4 & target SLA.' },
      { pageId: 'pekerjaan', label: '2. Jadwal SPK', detail: 'Tugaskan tim lapangan & material.' },
      { pageId: 'k3', label: '3. Izin Kerja K3', detail: 'Wajib untuk pekerjaan berisiko tinggi.' },
      { pageId: 'pm', label: '4. PM & BAST Digital', detail: 'Isi checklist & tanda tangan digital.' },
      { pageId: 'laporan', label: '5. Analisis SLA & PM', detail: 'Bandingkan skor & MTTR antar divisi.' },
    ],
  },
  {
    id: 'procurement-inventory',
    title: 'Alur Pengadaan & Inventory',
    subtitle: 'Kontrol stok, penerimaan parsial (GRN), serial number, dan valuasi HPP',
    steps: [
      { pageId: 'pengajuan_pembelian', label: '1. Pengajuan (PR)', detail: 'Leader divisi ajukan kebutuhan barang.' },
      { pageId: 'approval', label: '2. Approval PR', detail: 'Persetujuan berjenjang manajemen.' },
      { pageId: 'tool', label: '3. PO & GRN Parsial', detail: 'Konversi PR ke PO, terima stok & batch/SN.' },
      { pageId: 'rma', label: '4. Mutasi / RMA', detail: 'Transfer gudang SN atau klaim garansi.' },
      { pageId: 'tool', label: '5. Biaya & HPP', detail: 'Pantau nilai stok (FIFO/LIFO/Moving Avg).' },
    ],
  },
  {
    id: 'sales-project',
    title: 'Alur Penjualan & Laba Proyek',
    subtitle: 'Dari penyusunan BoQ hingga perhitungan margin proyek aktual',
    steps: [
      { pageId: 'pelanggan', label: '1. Data Pelanggan', detail: 'Lengkapi profil & PIC klien.' },
      { pageId: 'penjualan', label: '2. BoQ & Penawaran', detail: 'Ambil harga dari katalog inventory.' },
      { pageId: 'approval', label: '3. Review Penawaran', detail: 'Persetujuan harga bila diperlukan.' },
      { pageId: 'penjualan', label: '4. PO & Invoice', detail: 'Catat PO pelanggan & tagih termin.' },
      { pageId: 'penjualan', label: '5. Laba vs HPP', detail: 'Evaluasi margin bersih tiap proyek.' },
    ],
  },
  {
    id: 'accounting-cycle',
    title: 'Alur Keuangan, Akuntansi & Tutup Buku',
    subtitle: 'Dari transaksi operasional hingga laporan keuangan final bulanan',
    steps: [
      { pageId: 'akuntansi', label: '1. Sinkron Otomatis', detail: 'Tarik Kas, Invoice, Reimbursement, Payroll, PO & HPP.' },
      { pageId: 'akuntansi', label: '2. Rekonsiliasi Bank', detail: 'Impor CSV mutasi bank & cocokkan otomatis.' },
      { pageId: 'akuntansi', label: '3. Anggaran & Pajak', detail: 'Cek serapan budget serta rekap PPN & PPh 21.' },
      { pageId: 'akuntansi', label: '4. Laba Rugi & Neraca', detail: 'Pastikan Neraca Saldo & Neraca seimbang.' },
      { pageId: 'akuntansi', label: '5. Tutup Buku', detail: 'Buat jurnal penutup & kunci periode.' },
    ],
  },
];

export const GUIDE_FAQS: GuideFaqItem[] = [
  {
    category: 'Umum',
    q: 'Bagaimana cara mencari menu atau karyawan dengan cepat?',
    a: 'Tekan tombol pencarian di header atas atau gunakan pintasan keyboard Ctrl+K (Cmd+K di Mac) untuk membuka Command Palette dan melompat langsung ke modul atau data.',
  },
  {
    category: 'Umum',
    q: 'Di mana data aplikasi disimpan dan bagaimana cara mencadangkannya?',
    a: 'Aplikasi terhubung ke backend Express & PostgreSQL (`DATABASE_URL`). Jika PostgreSQL belum dikonfigurasi, data disimpan sementara di memori server dan dapat dicadangkan secara lokal. Admin disarankan rutin membuka menu Pengaturan & Telegram → tab Backup Data untuk mengunduh cadangan file JSON.',
  },
  {
    category: 'Umum',
    q: 'Apakah satu akun pengguna atau karyawan bisa memiliki lebih dari satu peran?',
    a: 'Bisa. Di menu Hak Akses (RBAC), centang lebih dari satu peran pada tab Akun User (misalnya Supervisor + Finance) atau aktifkan beberapa chip peran di tab Peran Karyawan. Izin yang berlaku adalah gabungan (union) dari semua peran aktif dan otomatis tersinkron ke aplikasi Android.',
  },
  {
    category: 'Umum',
    q: 'Mengapa beberapa menu berlabel Mode Baca Saja (Read-Only)?',
    a: 'Tampilan dan tombol aksi menyesuaikan matriks Hak Akses (RBAC) peran aktif Anda. Admin dapat mengubah izin tiap peran melalui menu Hak Akses (RBAC).',
  },
  {
    category: 'Umum',
    q: 'Apa arti indikator berkedip (pulse) pada badge status?',
    a: 'Animasi pulse halus menandakan item yang masih aktif dan memerlukan perhatian segera, seperti pengajuan berstatus Menunggu, tiket P1/P2 terbuka, atau izin K3 risiko tinggi/kritis. Begitu selesai atau ditutup, animasi berhenti otomatis.',
  },
  {
    category: 'Absensi & HR',
    q: 'Mengapa absensi Hadir/Terlambat tidak bisa diimpor melalui Excel?',
    a: 'Untuk menjaga keabsahan kehadiran, status Hadir dan Terlambat wajib diverifikasi langsung menggunakan foto selfie dan GPS dari Portal Karyawan. Import Excel tetap bisa dipakai untuk status Sakit, Izin, Cuti, Alpha, atau Libur.',
  },
  {
    category: 'Absensi & HR',
    q: 'Bagaimana cara mengunduh rekap absensi bulanan dalam bentuk PDF rapi?',
    a: 'Buka menu Absensi → pilih tab Rekap Bulanan → atur bulan & divisi → klik tombol Export PDF. Dokumen akan berisi kartu KPI, tabel lengkap, ringkasan per divisi (jika lebih dari satu), dan kolom tanda tangan.',
  },
  {
    category: 'Absensi & HR',
    q: 'Mengapa akun Karyawan diminta melengkapi foto selfie & data pribadi saat login?',
    a: 'Untuk memastikan validitas identitas dan kontak darurat, akun Karyawan yang terhubung ke data karyawan wajib melengkapi foto selfie (kamera langsung atau unggah), no. HP, email, no. KTP, tanggal lahir, jenis kelamin, alamat, dan kontak darurat sebelum mengakses portal. Data rekening bank bersifat opsional dan seluruh data dapat diperbarui lagi lewat tombol Ubah Profil.',
  },
  {
    category: 'Absensi & HR',
    q: 'Bagaimana cara menghitung Skor Disiplin di Laporan Tren Absensi per Divisi?',
    a: 'Skor Disiplin (0–100) dihitung dari hari kerja wajib: Hadir tepat waktu bernilai 100 poin, Terlambat 70 poin, dan Alpha 0 poin. Hari Sakit, Izin, Cuti, dan Libur tidak mengurangi skor.',
  },
  {
    category: 'Operasional ISP',
    q: 'Bagaimana cara menghitung Skor Komposit di Laporan SLA & PM per Divisi?',
    a: 'Skor Komposit adalah rata-rata dari persentase yang tersedia antara Kepatuhan SLA (%), Penyelesaian PM/BAST (%), dan Checklist Kondisi Baik (%). Jika satu metrik belum ada datanya, skor dihitung dari metrik lain yang tersedia.',
  },
  {
    category: 'Inventory & Keuangan',
    q: 'Apakah aplikasi mendukung penerimaan barang PO secara bertahap (parsial)?',
    a: 'Ya. Di menu Inventory & Aset → tab Purchase Order, Anda dapat menerima sebagian jumlah barang (status Diterima Sebagian), mencatat nomor Surat Jalan, batch/expiry, serial number, bahkan memproses retur ke supplier.',
  },
  {
    category: 'Inventory & Keuangan',
    q: 'Metode perhitungan HPP apa saja yang tersedia?',
    a: 'Pada laporan biaya Inventory & Aset, Anda dapat memilih metode valuasi Statis (harga master), Moving Average (rata-rata bergerak), FIFO (First-In First-Out), atau LIFO (Last-In First-Out).',
  },
  {
    category: 'Inventory & Keuangan',
    q: 'Apa yang terjadi saat saya melakukan Tutup Buku bulanan?',
    a: 'Sistem membuat jurnal penutup otomatis yang memindahkan saldo Pendapatan (4xxx) dan Beban (5xxx) ke Laba Ditahan (3201) tanpa menghapus histori Laba Rugi bulan tersebut, lalu mengunci bulan itu dari perubahan. Hanya peran dengan izin Setujui pada Akuntansi (Admin/Finance) yang dapat membuka kembali periode.',
  },
  {
    category: 'Inventory & Keuangan',
    q: 'Format CSV apa yang didukung di tab Rekonsiliasi Bank?',
    a: 'Mendukung pemisah koma atau titik koma, nominal format Indonesia (1.500.000,00) maupun standar, serta kolom Debit/Kredit atau kolom tunggal Jumlah/Nominal. Gunakan tombol Template CSV di tab Rekonsiliasi Bank sebagai contoh.',
  },
  {
    category: 'Inventory & Keuangan',
    q: 'Bagaimana cara mencatat PPN Masukan dan setoran pajak?',
    a: 'Catat faktur pajak pembelian melalui Jurnal Manual dengan mendebit akun 1106 PPN Masukan. Tab Pajak (PPN/PPh) akan otomatis menghitung PPN Keluaran dikurangi PPN Masukan serta menyediakan tombol Setor PPN dan Setor PPh 21.',
  },
];
