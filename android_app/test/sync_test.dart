import 'package:flutter_test/flutter_test.dart';
import 'package:netkerja/core/modules.dart';

void main() {
  test('menuAllowed: Admin wildcard melihat semua menu', () {
    expect(menuAllowed('Payroll', ['*']), isTrue);
    expect(menuAllowed('Kas Operasional', ['*']), isTrue);
  });

  test('menuAllowed: Karyawan tidak melihat Payroll/Kas', () {
    const karyawan = ['portal', 'jadwal', 'tiket', 'pm', 'lembur', 'reimburse', 'dokumen', 'cuti'];
    expect(menuAllowed('Payroll', karyawan), isFalse);
    expect(menuAllowed('Kas Operasional', karyawan), isFalse);
    expect(menuAllowed('Cuti', karyawan), isTrue);
    expect(menuAllowed('Tiket SLA', karyawan), isTrue);
  });

  test('menuAllowed: menu tanpa mapping selalu boleh', () {
    expect(menuAllowed('Menu Tak Dikenal', ['cuti']), isTrue);
  });

  test('semua quickMenus punya mapping RBAC', () {
    const titles = [
      'Pusat Persetujuan', 'Jadwal Shift', 'Cuti', 'Lembur & Tukar Shift', 'KPI & Kontrak',
      'Reimbursement', 'Payroll', 'Pengajuan NOC', 'Sales & Proyek', 'Purchase Request',
      'Inventory & Aset', 'Pelanggan / CMDB', 'Dokumen & SOP', 'Laporan & Analitik',
      'Armada & BBM', 'Aset POP / ODP', 'IPAM & VLAN', 'RMA & Garansi', 'Kas Operasional',
      'Vendor Upstream', 'K3 & Izin Kerja',
    ];
    for (final t in titles) {
      expect(menuRbacPage.containsKey(t), isTrue, reason: 'menu "$t" belum dipetakan');
    }
  });

  test('moduleDefs mencakup semua menu kecuali Laporan', () {
    for (final t in menuRbacPage.keys) {
      if (t == 'Laporan & Analitik') continue;
      expect(moduleDefs.containsKey(t), isTrue, reason: 'moduleDefs kurang "$t"');
    }
  });
}
