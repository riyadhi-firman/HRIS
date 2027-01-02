/// Registry modul generik: tiap menu di "Lainnya" punya koleksi, field, dan aksi.
class ModuleField {
  final String key;
  final String label;
  final String type; // text | number | date | select | multiline
  final List<String> options;
  const ModuleField(this.key, this.label, this.type, [this.options = const []]);
}

class ModuleDef {
  final String collection;
  final String title;
  final String subtitle;
  final List<ModuleField> fields;
  final List<ModuleField>? detailFields;
  const ModuleDef({
    required this.collection,
    required this.title,
    required this.subtitle,
    required this.fields,
    this.detailFields,
  });
}

const moduleDefs = <String, ModuleDef>{
  'Pusat Persetujuan': ModuleDef(
    collection: 'approval_requests',
    title: 'Pusat Persetujuan',
    subtitle: 'Persetujuan berjenjang',
    fields: [
      ModuleField('type', 'Jenis', 'select', ['Cuti', 'Lembur', 'Tukar Shift', 'Reimbursement', 'PR', 'Quotation']),
      ModuleField('requester', 'Pemohon', 'text'),
      ModuleField('summary', 'Rincian', 'multiline'),
      ModuleField('status', 'Status', 'select', ['Menunggu', 'Disetujui', 'Ditolak']),
      ModuleField('reason', 'Alasan Tolak', 'multiline'),
      ModuleField('stage', 'Tahap', 'text'),
    ],
    detailFields: [
      ModuleField('status', 'Status', 'select', ['Menunggu', 'Disetujui', 'Ditolak']),
      ModuleField('reason', 'Alasan Tolak', 'multiline'),
    ],
  ),
  'Jadwal Shift': ModuleDef(
    collection: 'shift_schedules',
    title: 'Jadwal Shift',
    subtitle: 'Kalender shift & libur nasional',
    fields: [
      ModuleField('date', 'Tanggal', 'date'),
      ModuleField('shift', 'Shift', 'select', ['Pagi', 'Malam', 'Libur', 'Cuti']),
      ModuleField('employee', 'Karyawan', 'text'),
      ModuleField('note', 'Catatan', 'text'),
    ],
  ),
  'Cuti': ModuleDef(
    collection: 'leave_requests',
    title: 'Cuti',
    subtitle: 'Ajukan cuti & lihat saldo',
    fields: [
      ModuleField('type', 'Jenis', 'select', ['Cuti Tahunan', 'Sakit', 'Izin Khusus', 'Cuti Melahirkan']),
      ModuleField('startDate', 'Mulai', 'date'),
      ModuleField('endDate', 'Selesai', 'date'),
      ModuleField('days', 'Jumlah Hari', 'number'),
      ModuleField('reason', 'Alasan', 'multiline'),
      ModuleField('status', 'Status', 'select', ['Menunggu', 'Disetujui', 'Ditolak']),
    ],
  ),
  'Lembur & Tukar Shift': ModuleDef(
    collection: 'overtime_requests',
    title: 'Lembur & Tukar Shift',
    subtitle: 'Pengajuan lembur / tukar jadwal',
    fields: [
      ModuleField('type', 'Jenis', 'select', ['Lembur', 'Tukar Shift']),
      ModuleField('date', 'Tanggal', 'date'),
      ModuleField('hours', 'Jam Lembur', 'number'),
      ModuleField('peer', 'Rekan Tukar', 'text'),
      ModuleField('reason', 'Alasan', 'multiline'),
      ModuleField('status', 'Status', 'select', ['Menunggu', 'Disetujui', 'Ditolak']),
    ],
  ),
  'KPI & Kontrak': ModuleDef(
    collection: 'kpi_evaluations',
    title: 'KPI & Kontrak',
    subtitle: 'Skor KPI dan kontrak kerja',
    fields: [
      ModuleField('period', 'Periode', 'text'),
      ModuleField('employee', 'Karyawan', 'text'),
      ModuleField('score', 'Skor', 'number'),
      ModuleField('contractType', 'Jenis Kontrak', 'select', ['PKWTT', 'PKWT', 'Magang', 'Freelance']),
      ModuleField('contractEnd', 'Akhir Kontrak', 'date'),
      ModuleField('note', 'Catatan', 'multiline'),
    ],
  ),
  'Reimbursement': ModuleDef(
    collection: 'expense_claims',
    title: 'Reimbursement',
    subtitle: 'Klaim biaya operasional',
    fields: [
      ModuleField('date', 'Tanggal', 'date'),
      ModuleField('category', 'Kategori', 'select', ['Transport', 'Makan', 'Material', 'Lainnya']),
      ModuleField('amount', 'Nominal (Rp)', 'number'),
      ModuleField('project', 'Proyek / PO', 'text'),
      ModuleField('note', 'Keterangan', 'multiline'),
      ModuleField('status', 'Status', 'select', ['Menunggu', 'Disetujui', 'Ditolak', 'Dibayar']),
    ],
  ),
  'Payroll': ModuleDef(
    collection: 'payroll_archives',
    title: 'Payroll',
    subtitle: 'Slip gaji PDF',
    fields: [
      ModuleField('period', 'Periode', 'text'),
      ModuleField('employee', 'Karyawan', 'text'),
      ModuleField('base', 'Gaji Pokok (Rp)', 'number'),
      ModuleField('allowance', 'Tunjangan (Rp)', 'number'),
      ModuleField('deduction', 'Potongan (Rp)', 'number'),
      ModuleField('net', 'Take Home Pay (Rp)', 'number'),
      ModuleField('status', 'Status', 'select', ['Draft', 'Final', 'Dibayar']),
    ],
  ),
  'Pengajuan NOC': ModuleDef(
    collection: 'noc_job_requests',
    title: 'Pengajuan NOC',
    subtitle: 'Permintaan pekerjaan NOC',
    fields: [
      ModuleField('requestNumber', 'Nomor', 'text'),
      ModuleField('title', 'Judul', 'text'),
      ModuleField('priority', 'Prioritas', 'select', ['Rendah', 'Sedang', 'Tinggi', 'Mendesak']),
      ModuleField('division', 'Divisi', 'text'),
      ModuleField('description', 'Deskripsi', 'multiline'),
      ModuleField('status', 'Status', 'select', ['Terbuka', 'Dikerjakan', 'Selesai']),
    ],
  ),
  'Sales & Proyek': ModuleDef(
    collection: 'sales_projects',
    title: 'Sales & Proyek',
    subtitle: 'BoQ, penawaran, PO, invoice',
    fields: [
      ModuleField('type', 'Jenis', 'select', ['BoQ', 'Penawaran', 'PO', 'Invoice']),
      ModuleField('number', 'Nomor', 'text'),
      ModuleField('customer', 'Pelanggan', 'text'),
      ModuleField('amount', 'Nilai (Rp)', 'number'),
      ModuleField('status', 'Status', 'select', ['Draft', 'Terkirim', 'Disetujui', 'Lunas']),
      ModuleField('note', 'Catatan', 'multiline'),
    ],
  ),
  'Purchase Request': ModuleDef(
    collection: 'purchase_requests',
    title: 'Purchase Request',
    subtitle: 'Pengajuan pembelian',
    fields: [
      ModuleField('number', 'Nomor', 'text'),
      ModuleField('item', 'Barang', 'text'),
      ModuleField('qty', 'Jumlah', 'number'),
      ModuleField('unit', 'Satuan', 'text'),
      ModuleField('estimatedPrice', 'Estimasi Harga (Rp)', 'number'),
      ModuleField('status', 'Status', 'select', ['Menunggu', 'Disetujui', 'Ditolak', 'Dibeli']),
    ],
  ),
  'Inventory & Aset': ModuleDef(
    collection: 'inventory_items',
    title: 'Inventory & Aset',
    subtitle: 'Multi-gudang, Zone/Rack/Bin, SN',
    fields: [
      ModuleField('code', 'Kode', 'text'),
      ModuleField('name', 'Nama Barang', 'text'),
      ModuleField('warehouse', 'Gudang', 'text'),
      ModuleField('location', 'Zone / Rack / Bin', 'text'),
      ModuleField('stock', 'Stok', 'number'),
      ModuleField('minStock', 'Stok Minimum', 'number'),
      ModuleField('serial', 'Serial Number', 'text'),
      ModuleField('expiry', 'Kedaluwarsa', 'date'),
    ],
  ),
  'Pelanggan / CMDB': ModuleDef(
    collection: 'customers',
    title: 'Pelanggan / CMDB',
    subtitle: 'Data pelanggan & aset terpasang',
    fields: [
      ModuleField('name', 'Nama Pelanggan', 'text'),
      ModuleField('address', 'Alamat', 'text'),
      ModuleField('service', 'Layanan', 'text'),
      ModuleField('pic', 'PIC', 'text'),
      ModuleField('phone', 'Telepon', 'text'),
      ModuleField('assets', 'Aset Terpasang', 'multiline'),
    ],
  ),
  'Dokumen & SOP': ModuleDef(
    collection: 'documents',
    title: 'Dokumen & SOP',
    subtitle: 'Dokumen kerja & panduan',
    fields: [
      ModuleField('title', 'Judul', 'text'),
      ModuleField('category', 'Kategori', 'select', ['SOP', 'Kontrak', 'BAST', 'Lainnya']),
      ModuleField('version', 'Versi', 'text'),
      ModuleField('content', 'Isi / Ringkasan', 'multiline'),
    ],
  ),
  'Armada & BBM': ModuleDef(
    collection: 'fleet_vehicles',
    title: 'Armada & BBM',
    subtitle: 'Kendaraan, odometer, BBM',
    fields: [
      ModuleField('plate', 'Nomor Polisi', 'text'),
      ModuleField('type', 'Jenis', 'select', ['Motor', 'Mobil', 'Pickup', 'Truck']),
      ModuleField('odometer', 'Odometer (km)', 'number'),
      ModuleField('fuelType', 'BBM', 'select', ['Bensin', 'Solar', 'Listrik']),
      ModuleField('driver', 'Pengemudi', 'text'),
      ModuleField('note', 'Catatan', 'multiline'),
    ],
  ),
  'Aset POP / ODP': ModuleDef(
    collection: 'network_nodes',
    title: 'Aset POP / ODP',
    subtitle: 'Inventory perangkat jaringan',
    fields: [
      ModuleField('name', 'Nama Node', 'text'),
      ModuleField('type', 'Jenis', 'select', ['POP', 'ODP', 'ODC', 'Router', 'Switch']),
      ModuleField('location', 'Lokasi', 'text'),
      ModuleField('capacity', 'Kapasitas', 'number'),
      ModuleField('used', 'Terpakai', 'number'),
      ModuleField('note', 'Catatan', 'multiline'),
    ],
  ),
  'IPAM & VLAN': ModuleDef(
    collection: 'ip_allocations',
    title: 'IPAM & VLAN',
    subtitle: 'Alokasi IP dan VLAN',
    fields: [
      ModuleField('subnet', 'Subnet', 'text'),
      ModuleField('ip', 'IP Address', 'text'),
      ModuleField('vlan', 'VLAN', 'number'),
      ModuleField('customer', 'Pelanggan', 'text'),
      ModuleField('status', 'Status', 'select', ['Kosong', 'Terpakai', 'Reserved']),
    ],
  ),
  'RMA & Garansi': ModuleDef(
    collection: 'rma_claims',
    title: 'RMA & Garansi',
    subtitle: 'Klaim garansi perangkat',
    fields: [
      ModuleField('serial', 'Serial Number', 'text'),
      ModuleField('item', 'Perangkat', 'text'),
      ModuleField('vendor', 'Vendor', 'text'),
      ModuleField('date', 'Tanggal Klaim', 'date'),
      ModuleField('issue', 'Kendala', 'multiline'),
      ModuleField('status', 'Status', 'select', ['Diajukan', 'Diproses', 'Diganti', 'Ditolak']),
    ],
  ),
  'Kas Operasional': ModuleDef(
    collection: 'cash_transactions',
    title: 'Kas Operasional',
    subtitle: 'Kas masuk/keluar operasional',
    fields: [
      ModuleField('date', 'Tanggal', 'date'),
      ModuleField('type', 'Jenis', 'select', ['Masuk', 'Keluar']),
      ModuleField('amount', 'Nominal (Rp)', 'number'),
      ModuleField('category', 'Kategori', 'text'),
      ModuleField('note', 'Keterangan', 'multiline'),
    ],
  ),
  'Akuntansi': ModuleDef(
    collection: 'journal_entries',
    title: 'Akuntansi',
    subtitle: 'Jurnal umum, COA, Laba Rugi & Neraca',
    fields: [
      ModuleField('entryNumber', 'Nomor Jurnal', 'text'),
      ModuleField('date', 'Tanggal', 'date'),
      ModuleField('description', 'Deskripsi', 'multiline'),
      ModuleField('source', 'Sumber', 'text'),
      ModuleField('status', 'Status', 'select', ['Draft', 'Posted']),
    ],
  ),
  'Vendor Upstream': ModuleDef(
    collection: 'upstream_vendors',
    title: 'Vendor Upstream',
    subtitle: 'Data vendor & kontrak',
    fields: [
      ModuleField('name', 'Nama Vendor', 'text'),
      ModuleField('service', 'Layanan', 'text'),
      ModuleField('contact', 'Kontak', 'text'),
      ModuleField('contractEnd', 'Akhir Kontrak', 'date'),
      ModuleField('bandwidth', 'Bandwidth (Mbps)', 'number'),
      ModuleField('note', 'Catatan', 'multiline'),
    ],
  ),
  'K3 & Izin Kerja': ModuleDef(
    collection: 'hse_permits',
    title: 'K3 & Izin Kerja',
    subtitle: 'Checklist APD & permit',
    fields: [
      ModuleField('number', 'Nomor Permit', 'text'),
      ModuleField('date', 'Tanggal', 'date'),
      ModuleField('location', 'Lokasi Kerja', 'text'),
      ModuleField('apd', 'Checklist APD', 'multiline'),
      ModuleField('status', 'Status', 'select', ['Draft', 'Aktif', 'Selesai', 'Ditolak']),
    ],
  ),
};

/// Koleksi yang dipakai bersama layar utama.
const collectionTasks = 'worktasks';
const collectionTickets = 'tickets';

/// Pemetaan judul menu → id halaman RBAC web (untuk gating menu per peran).
const menuRbacPage = <String, String>{
  'Pusat Persetujuan': 'approval',
  'Jadwal Shift': 'jadwal',
  'Cuti': 'cuti',
  'Lembur & Tukar Shift': 'lembur',
  'KPI & Kontrak': 'kpi',
  'Reimbursement': 'reimburse',
  'Payroll': 'payroll',
  'Pengajuan NOC': 'pekerjaan',
  'Sales & Proyek': 'penjualan',
  'Purchase Request': 'pengajuan_pembelian',
  'Inventory & Aset': 'tool',
  'Pelanggan / CMDB': 'pelanggan',
  'Dokumen & SOP': 'dokumen',
  'Laporan & Analitik': 'laporan',
  'Armada & BBM': 'armada',
  'Aset POP / ODP': 'infrastruktur',
  'IPAM & VLAN': 'ipam',
  'RMA & Garansi': 'rma',
  'Kas Operasional': 'kas',
  'Akuntansi': 'akuntansi',
  'Vendor Upstream': 'upstream',
  'K3 & Izin Kerja': 'k3',
};

/// Apakah menu boleh tampil untuk daftar halaman RBAC yang diberikan.
bool menuAllowed(String title, List<String> allowedPages) {
  if (allowedPages.contains('*')) return true;
  final page = menuRbacPage[title];
  if (page == null) return true;
  return allowedPages.contains(page);
}
