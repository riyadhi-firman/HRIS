/// Utilitas pemformatan tanggal, hari, dan angka Bahasa Indonesia
/// tanpa ketergantungan inisialisasi locale intl di runtime.
class IdFmt {
  static const _days = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
  static const _daysShort = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
  static const _monthsShort = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

  static String two(int n) => n.toString().padLeft(2, '0');

  /// Contoh: `Kamis, 1 Jan 2027`
  static String fullDate(DateTime d) => '${_days[d.weekday - 1]}, ${d.day} ${_monthsShort[d.month - 1]} ${d.year}';

  /// Contoh: `1 Jan 2027`
  static String shortDate(DateTime d) => '${d.day} ${_monthsShort[d.month - 1]} ${d.year}';

  /// Contoh: `Sen`
  static String dayShort(DateTime d) => _daysShort[d.weekday - 1];

  /// Contoh: `Jan 2027`
  static String monthYear(DateTime d) => '${_monthsShort[d.month - 1]} ${d.year}';

  /// Parse `YYYY-MM-DD` atau ISO string lalu format jadi `1 Jan 2027`.
  static String formatIsoDate(String raw) {
    final d = DateTime.tryParse(raw.trim());
    if (d == null) return raw.isEmpty ? '-' : raw;
    return shortDate(d);
  }

  /// Key bulan `YYYY-MM` dari string tanggal.
  static String monthKey(DateTime d) => '${d.year}-${two(d.month)}';

  /// Format label jam singkat dengan WIB.
  static String clockWib(DateTime d) => '${two(d.hour)}:${two(d.minute)}:${two(d.second)}';
}
