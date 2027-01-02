import 'package:flutter_test/flutter_test.dart';
import 'package:netkerja/core/modules.dart';
import 'package:netkerja/core/profile.dart';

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

  test('menuAllowed: Finance melihat Akuntansi dan Kas', () {
    const finance = ['portal', 'akuntansi', 'kas', 'payroll', 'reimburse', 'laporan'];
    expect(menuAllowed('Akuntansi', finance), isTrue);
    expect(menuAllowed('Kas Operasional', finance), isTrue);
    expect(menuAllowed('Payroll', finance), isTrue);
    expect(menuAllowed('IPAM & VLAN', finance), isFalse);
  });

  test('semua quickMenus punya mapping RBAC', () {
    const titles = [
      'Pusat Persetujuan', 'Jadwal Shift', 'Cuti', 'Lembur & Tukar Shift', 'KPI & Kontrak',
      'Reimbursement', 'Payroll', 'Pengajuan NOC', 'Sales & Proyek', 'Purchase Request',
      'Inventory & Aset', 'Pelanggan / CMDB', 'Dokumen & SOP', 'Laporan & Analitik',
      'Armada & BBM', 'Aset POP / ODP', 'IPAM & VLAN', 'RMA & Garansi', 'Kas Operasional',
      'Akuntansi', 'Vendor Upstream', 'K3 & Izin Kerja',
    ];
    for (final t in titles) {
      expect(menuRbacPage.containsKey(t), isTrue, reason: 'menu "$t" belum dipetakan');
    }
  });

  test('profil: kosong -> belum lengkap, 9 field wajib hilang', () {
    expect(isProfileComplete({}), isFalse);
    expect(missingRequiredFields({}).length, 9);
    expect(profileCompletionPct({}), 0);
  });

  test('profil: semua wajib terisi -> lengkap 100%', () {
    final p = {
      'photoDataUrl': 'data:image/jpeg;base64,${'A' * 80}',
      'phone': '081234567890',
      'email': 'user@contoh.id',
      'idCardNumber': '3201010101010001',
      'birthDate': '1995-05-20',
      'gender': 'Laki-laki',
      'address': 'Jl. Merdeka No. 10, Jakarta',
      'emergencyContactName': 'Budi',
      'emergencyContactPhone': '081298765432',
    };
    expect(isProfileComplete(p), isTrue);
    expect(profileCompletionPct(p), 100);
  });

  test('profil: validasi format (email, KTP, HP, tanggal)', () {
    expect(profileFieldFilled('email', {'email': 'bukan-email'}), isFalse);
    expect(profileFieldFilled('idCardNumber', {'idCardNumber': '123'}), isFalse);
    expect(profileFieldFilled('phone', {'phone': '0812'}), isFalse);
    expect(profileFieldFilled('birthDate', {'birthDate': '20-05-1995'}), isFalse);
    expect(profileFieldFilled('gender', {'gender': 'X'}), isFalse);
    expect(profileFieldFilled('bank', {'bankName': 'BCA', 'bankAccountNumber': '1234567'}), isTrue);
  });

  test('moduleDefs mencakup semua menu kecuali Laporan', () {
    for (final t in menuRbacPage.keys) {
      if (t == 'Laporan & Analitik') continue;
      expect(moduleDefs.containsKey(t), isTrue, reason: 'moduleDefs kurang "$t"');
    }
  });
}

// --- Kelengkapan profil ---
