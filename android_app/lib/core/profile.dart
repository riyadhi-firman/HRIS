/// Kelengkapan profil karyawan — aturan sama dengan web (`src/utils/employeeProfile.ts`).
class ProfileField {
  final String key;
  final String label;
  final bool required;
  const ProfileField(this.key, this.label, {this.required = true});
}

const profileFields = <ProfileField>[
  ProfileField('photoDataUrl', 'Foto selfie profil'),
  ProfileField('phone', 'No. HP / WhatsApp aktif'),
  ProfileField('email', 'Email aktif'),
  ProfileField('idCardNumber', 'No. KTP / Identitas'),
  ProfileField('birthDate', 'Tanggal lahir'),
  ProfileField('gender', 'Jenis kelamin'),
  ProfileField('address', 'Alamat domisili lengkap'),
  ProfileField('emergencyContactName', 'Nama kontak darurat'),
  ProfileField('emergencyContactPhone', 'No. HP kontak darurat'),
  ProfileField('bank', 'Rekening bank payroll (opsional)', required: false),
];

bool _isImageDataUrl(String? v) {
  if (v == null) return false;
  final s = v.trim();
  return s.startsWith('data:image/') && s.length > 64;
}

bool profileFieldFilled(String key, Map<String, dynamic> p) {
  String s(String k) => (p[k] ?? '').toString().trim();
  switch (key) {
    case 'photoDataUrl':
      return _isImageDataUrl(p['photoDataUrl']?.toString());
    case 'phone':
      return s('phone').length >= 8;
    case 'email':
      return RegExp(r'^[^\s@]+@[^\s@]+\.[^\s@]+$').hasMatch(s('email'));
    case 'idCardNumber':
      return s('idCardNumber').replaceAll(RegExp(r'\D'), '').length >= 10;
    case 'birthDate':
      return RegExp(r'^\d{4}-\d{2}-\d{2}$').hasMatch(s('birthDate'));
    case 'gender':
      return s('gender') == 'Laki-laki' || s('gender') == 'Perempuan';
    case 'address':
      return s('address').length >= 8;
    case 'emergencyContactName':
      return s('emergencyContactName').length >= 2;
    case 'emergencyContactPhone':
      return s('emergencyContactPhone').length >= 8;
    case 'bank':
      return s('bankName').isNotEmpty && s('bankAccountNumber').length >= 6;
    default:
      return s(key).isNotEmpty;
  }
}

List<ProfileField> missingRequiredFields(Map<String, dynamic> p) =>
    profileFields.where((f) => f.required && !profileFieldFilled(f.key, p)).toList();

bool isProfileComplete(Map<String, dynamic> p) => missingRequiredFields(p).isEmpty;

int profileCompletionPct(Map<String, dynamic> p) {
  final required = profileFields.where((f) => f.required).toList();
  if (required.isEmpty) return 100;
  final filled = required.where((f) => profileFieldFilled(f.key, p)).length;
  return ((filled / required.length) * 100).round();
}
