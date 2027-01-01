/// Data demo lokal. Nanti diganti repository API (lihat PRD 7.3).
class TaskItem {
  final String title;
  final String customer;
  final String status; // Berjalan | Review | Selesai
  final double progress;
  TaskItem(this.title, this.customer, this.status, this.progress);
}

class TicketItem {
  final String code;
  final String title;
  final String severity; // P1 | P2 | P3
  final String division;
  final Duration remaining;
  TicketItem(this.code, this.title, this.severity, this.division, this.remaining);
}

class AttendanceDay {
  final String date;
  final String clockIn;
  final String status; // Hadir | Terlambat | Alpha | Sakit
  AttendanceDay(this.date, this.clockIn, this.status);
}

class DemoData {
  static const userName = 'Firman Riyadhi';
  static const role = 'Supervisor';
  static const division = 'Divisi NOC';

  static const kpi = {
    'Kehadiran': '96%',
    'Tugas Berjalan': '5',
    'Tiket SLA Aktif': '3',
    'Stok Menipis': '7',
  };

  static final tasks = [
    TaskItem('Pasang ODP-FTTH Cluster Anggrek', 'PT Sinar Netindo', 'Berjalan', 0.45),
    TaskItem('Tarik Drop Core ke Pelanggan #8812', 'CV Mitra Jaya', 'Berjalan', 0.70),
    TaskItem('Perbaikan Link Radio POP Barat', 'Internal', 'Review', 0.90),
    TaskItem('Ganti Power Module POP Timur', 'Internal', 'Selesai', 1.0),
  ];

  static final tickets = [
    TicketItem('TKT-2041', 'Link Down Pelanggan Corporate', 'P1', 'NOC', const Duration(hours: 1, minutes: 12)),
    TicketItem('TKT-2042', 'Latency tinggi segmen distribusi', 'P2', 'TECH', const Duration(hours: 4, minutes: 30)),
    TicketItem('TKT-2043', 'Permintaan upgrade bandwidth', 'P3', 'SALES', const Duration(days: 1, hours: 3)),
  ];

  static final attendance = [
    AttendanceDay('31 Des 2026', '07:58', 'Hadir'),
    AttendanceDay('30 Des 2026', '08:12', 'Terlambat'),
    AttendanceDay('29 Des 2026', '07:55', 'Hadir'),
  ];

  static final quickMenus = <(String, String)>[
    ('Pusat Persetujuan', 'Setujui/tolak pengajuan berjenjang'),
    ('Jadwal Shift', 'Kalender shift & libur nasional'),
    ('Cuti', 'Ajukan cuti & lihat saldo'),
    ('Lembur & Tukar Shift', 'Pengajuan lembur / tukar jadwal'),
    ('KPI & Kontrak', 'Skor KPI dan kontrak kerja'),
    ('Reimbursement', 'Klaim biaya operasional'),
    ('Payroll', 'Slip gaji PDF'),
    ('Pengajuan NOC', 'Permintaan pekerjaan NOC'),
    ('Sales & Proyek', 'BoQ, penawaran, PO, invoice'),
    ('Purchase Request', 'Pengajuan pembelian'),
    ('Inventory & Aset', 'Multi-gudang, Zone/Rack/Bin, SN'),
    ('Pelanggan / CMDB', 'Data pelanggan & aset terpasang'),
    ('Dokumen & SOP', 'Dokumen kerja & panduan'),
    ('Laporan & Analitik', 'SLA/PM & Tren Absensi per Divisi'),
    ('Armada & BBM', 'Kendaraan, odometer, BBM'),
    ('Aset POP / ODP', 'Inventory perangkat jaringan'),
    ('IPAM & VLAN', 'Alokasi IP dan VLAN'),
    ('RMA & Garansi', 'Klaim garansi perangkat'),
    ('Kas Operasional', 'Kas masuk/keluar operasional'),
    ('Vendor Upstream', 'Data vendor & kontrak'),
    ('K3 & Izin Kerja', 'Checklist APD & permit'),
  ];
}
