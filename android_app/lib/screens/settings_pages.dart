import 'package:flutter/material.dart';
import '../core/api.dart';
import '../core/repo.dart';
import '../core/theme.dart';

class ChangePasswordPage extends StatefulWidget {
  const ChangePasswordPage({super.key});

  @override
  State<ChangePasswordPage> createState() => _ChangePasswordPageState();
}

class _ChangePasswordPageState extends State<ChangePasswordPage> {
  final _old = TextEditingController();
  final _new = TextEditingController();
  final _confirm = TextEditingController();
  bool _busy = false;
  bool _obscure = true;
  String? _message;
  bool _ok = false;

  @override
  void dispose() {
    _old.dispose();
    _new.dispose();
    _confirm.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    setState(() {
      _message = null;
      _ok = false;
    });
    if (_new.text.length < 8) {
      setState(() => _message = 'Kata sandi baru minimal 8 karakter.');
      return;
    }
    if (_new.text != _confirm.text) {
      setState(() => _message = 'Konfirmasi tidak cocok.');
      return;
    }
    setState(() => _busy = true);
    try {
      await Api.changePassword(_old.text, _new.text);
      if (!mounted) return;
      setState(() {
        _ok = true;
        _message = 'Kata sandi berhasil diubah.';
        _old.clear();
        _new.clear();
        _confirm.clear();
      });
    } catch (e) {
      if (!mounted) return;
      setState(() => _message = e.toString());
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: NK.surface,
      appBar: AppBar(title: const Text('Ganti Password')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          if (_message != null)
            Container(
              margin: const EdgeInsets.only(bottom: 12),
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: _ok ? NK.successBg : NK.dangerBg,
                borderRadius: BorderRadius.circular(10),
                border: Border.all(color: (_ok ? NK.success : NK.danger).withValues(alpha: 0.3)),
              ),
              child: Text(_message!, style: TextStyle(fontSize: 12, color: _ok ? NK.success : NK.danger)),
            ),
          TextField(
            controller: _old,
            obscureText: _obscure,
            decoration: InputDecoration(
              labelText: 'Password Saat Ini',
              prefixIcon: const Icon(Icons.lock_outline),
              suffixIcon: IconButton(
                icon: Icon(_obscure ? Icons.visibility_outlined : Icons.visibility_off_outlined),
                onPressed: () => setState(() => _obscure = !_obscure),
              ),
            ),
          ),
          const SizedBox(height: 12),
          TextField(
            controller: _new,
            obscureText: true,
            decoration: const InputDecoration(labelText: 'Password Baru (min. 8 karakter)', prefixIcon: Icon(Icons.lock_reset)),
          ),
          const SizedBox(height: 12),
          TextField(
            controller: _confirm,
            obscureText: true,
            decoration: const InputDecoration(labelText: 'Konfirmasi Password Baru', prefixIcon: Icon(Icons.lock_reset)),
          ),
          const SizedBox(height: 20),
          FilledButton(
            onPressed: _busy ? null : _submit,
            child: Text(_busy ? 'Menyimpan...' : 'Simpan Password Baru'),
          ),
        ],
      ),
    );
  }
}

class GeofenceSettingsPage extends StatefulWidget {
  const GeofenceSettingsPage({super.key});

  @override
  State<GeofenceSettingsPage> createState() => _GeofenceSettingsPageState();
}

class _GeofenceSettingsPageState extends State<GeofenceSettingsPage> {
  final _label = TextEditingController(text: 'Kantor');
  final _lat = TextEditingController(text: '-6.2400');
  final _lng = TextEditingController(text: '106.8600');
  final _radius = TextEditingController(text: '100');
  bool _busy = false;
  String? _message;
  bool _ok = false;

  @override
  void initState() {
    super.initState();
    final g = Repo.I.geofence;
    if (g != null) {
      _label.text = (g['label'] ?? 'Kantor').toString();
      _lat.text = (g['lat'] ?? -6.24).toString();
      _lng.text = (g['lng'] ?? 106.86).toString();
      _radius.text = (g['radiusMeters'] ?? 100).toString();
    }
  }

  @override
  void dispose() {
    _label.dispose();
    _lat.dispose();
    _lng.dispose();
    _radius.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    setState(() {
      _message = null;
      _ok = false;
    });
    final lat = double.tryParse(_lat.text.trim());
    final lng = double.tryParse(_lng.text.trim());
    final radius = double.tryParse(_radius.text.trim());
    if (lat == null || lng == null || radius == null || radius <= 0) {
      setState(() => _message = 'Koordinat dan radius harus angka valid.');
      return;
    }
    if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      setState(() => _message = 'Koordinat di luar rentang (-90..90, -180..180).');
      return;
    }
    setState(() => _busy = true);
    try {
      await Api.putGeofence({
        'enabled': true,
        'label': _label.text.trim().isEmpty ? 'Kantor' : _label.text.trim(),
        'lat': lat,
        'lng': lng,
        'radiusMeters': radius,
      });
      await Repo.I.refresh();
      if (!mounted) return;
      setState(() {
        _ok = true;
        _message = 'Geofence tersimpan.';
      });
    } catch (e) {
      if (!mounted) return;
      setState(() => _message = e.toString());
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: NK.surface,
      appBar: AppBar(title: const Text('Pengaturan Geofence')),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Text(
            'Koordinat kantor dipakai untuk validasi radius absensi. Beberapa lokasi (multi-geofence) dikelola dari web; layar ini mengatur lokasi utama.',
            style: TextStyle(fontSize: 12, color: NK.textSecondary),
          ),
          const SizedBox(height: 12),
          if (_message != null)
            Container(
              margin: const EdgeInsets.only(bottom: 12),
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: _ok ? NK.successBg : NK.dangerBg,
                borderRadius: BorderRadius.circular(10),
              ),
              child: Text(_message!, style: TextStyle(fontSize: 12, color: _ok ? NK.success : NK.danger)),
            ),
          TextField(controller: _label, decoration: const InputDecoration(labelText: 'Label Lokasi', prefixIcon: Icon(Icons.place_outlined))),
          const SizedBox(height: 12),
          TextField(controller: _lat, keyboardType: const TextInputType.numberWithOptions(decimal: true, signed: true), decoration: const InputDecoration(labelText: 'Latitude', prefixIcon: Icon(Icons.my_location))),
          const SizedBox(height: 12),
          TextField(controller: _lng, keyboardType: const TextInputType.numberWithOptions(decimal: true, signed: true), decoration: const InputDecoration(labelText: 'Longitude', prefixIcon: Icon(Icons.my_location))),
          const SizedBox(height: 12),
          TextField(controller: _radius, keyboardType: const TextInputType.numberWithOptions(decimal: true), decoration: const InputDecoration(labelText: 'Radius (meter)', prefixIcon: Icon(Icons.radio_button_checked))),
          const SizedBox(height: 20),
          FilledButton(
            onPressed: _busy ? null : _save,
            child: Text(_busy ? 'Menyimpan...' : 'Simpan Geofence'),
          ),
        ],
      ),
    );
  }
}

class GuidePage extends StatefulWidget {
  const GuidePage({super.key});

  @override
  State<GuidePage> createState() => _GuidePageState();
}

class _GuidePageState extends State<GuidePage> {
  String _tab = 'Semua';
  String _query = '';

  static const _tabs = ['Semua', 'Mulai Cepat', 'Panduan Modul', 'Alur Kerja', 'FAQ'];

  static const _items = <(String, String, String, IconData)>[
    (
      'Mulai Cepat',
      'Login & Biometrik',
      'Masuk dengan akun yang dibuat Admin. Setelah login pertama, aktifkan sidik jari / wajah agar masuk berikutnya lebih cepat.',
      Icons.fingerprint_rounded,
    ),
    (
      'Mulai Cepat',
      'Beranda & Pintasan',
      'Pantau Kehadiran Hari Ini, Tugas Berjalan, Tiket SLA Aktif, dan Stok Menipis langsung dari kartu KPI. Ketuk kartu untuk membuka modul terkait.',
      Icons.home_outlined,
    ),
    (
      'Panduan Modul',
      'Absensi GPS & Selfie',
      'Pastikan GPS aktif di area radius kantor, ambil foto selfie kamera depan, lalu tekan Check-In Sekarang. Aplikasi mendeteksi lokasi palsu (mock GPS).',
      Icons.location_on_outlined,
    ),
    (
      'Panduan Modul',
      'Tugas Lapangan & SPK',
      'Buka SPK untuk mencentang checklist pekerjaan, memindai QR Serial Number alat, melampirkan foto bukti, tanda tangan BAST, dan membagikan PDF.',
      Icons.assignment_outlined,
    ),
    (
      'Panduan Modul',
      'Tiket SLA & PM',
      'Timer countdown dihitung otomatis dari waktu lapor + target SLA. Gunakan filter prioritas (P1/P2/P3) dan tombol Respon, Eskalasi, atau Selesai.',
      Icons.confirmation_number_outlined,
    ),
    (
      'Alur Kerja',
      'Mode Offline & Sinkronisasi',
      'Saat sinyal hilang, absensi dan perubahan tugas otomatis masuk antrean lokal. Banner kuning menampilkan jumlah data tertunda dan otomatis terkirim saat online.',
      Icons.sync_rounded,
    ),
    (
      'FAQ',
      'Lupa Password?',
      'Hubungi Admin untuk mengatur ulang password Anda. Jika sudah login, ubah password melalui Lainnya > Ganti Password.',
      Icons.help_outline_rounded,
    ),
    (
      'FAQ',
      'Data Tidak Muncul?',
      'Tarik layar ke bawah (pull-to-refresh) atau buka Lainnya > Sinkronisasi Offline untuk memicu pembaruan data terbaru dari server.',
      Icons.refresh_rounded,
    ),
  ];

  @override
  Widget build(BuildContext context) {
    final q = _query.trim().toLowerCase();
    final filtered = _items.where((it) {
      if (_tab != 'Semua' && it.$1 != _tab) return false;
      if (q.isEmpty) return true;
      return it.$2.toLowerCase().contains(q) || it.$3.toLowerCase().contains(q) || it.$1.toLowerCase().contains(q);
    }).toList();

    return Scaffold(
      backgroundColor: NK.surface,
      appBar: AppBar(title: const Text('Panduan Aplikasi')),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
            child: TextField(
              onChanged: (v) => setState(() => _query = v),
              decoration: const InputDecoration(
                hintText: 'Cari panduan, alur kerja, FAQ...',
                prefixIcon: Icon(Icons.search),
                isDense: true,
              ),
            ),
          ),
          SizedBox(
            height: 54,
            child: ListView.separated(
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
              scrollDirection: Axis.horizontal,
              itemCount: _tabs.length,
              separatorBuilder: (_, __) => const SizedBox(width: 8),
              itemBuilder: (_, i) {
                final t = _tabs[i];
                final selected = _tab == t;
                return InkWell(
                  borderRadius: BorderRadius.circular(999),
                  onTap: () => setState(() => _tab = t),
                  child: Container(
                    padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
                    decoration: BoxDecoration(
                      color: selected ? NK.navy : NK.surfaceContainer,
                      borderRadius: BorderRadius.circular(999),
                      border: Border.all(color: selected ? NK.navy : NK.outline),
                    ),
                    child: Text(
                      t,
                      style: TextStyle(
                        fontSize: 12,
                        fontWeight: FontWeight.w600,
                        color: selected ? Colors.white : NK.textPrimary,
                      ),
                    ),
                  ),
                );
              },
            ),
          ),
          Expanded(
            child: filtered.isEmpty
                ? Center(child: Text('Tidak ada panduan yang cocok.', style: TextStyle(fontSize: 13, color: NK.textSecondary)))
                : ListView.separated(
                    padding: const EdgeInsets.fromLTRB(16, 4, 16, 24),
                    itemCount: filtered.length,
                    separatorBuilder: (_, __) => const SizedBox(height: 10),
                    itemBuilder: (_, i) {
                      final it = filtered[i];
                      return Card(
                        child: Padding(
                          padding: const EdgeInsets.all(14),
                          child: Row(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Container(
                                width: 38,
                                height: 38,
                                decoration: BoxDecoration(color: NK.navyContainer, borderRadius: BorderRadius.circular(10)),
                                child: Icon(it.$4, color: NK.navy, size: 20),
                              ),
                              const SizedBox(width: 12),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(it.$1, style: TextStyle(fontSize: 10, fontWeight: FontWeight.w700, color: NK.navy)),
                                    const SizedBox(height: 2),
                                    Text(it.$2, style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w700)),
                                    const SizedBox(height: 4),
                                    Text(it.$3, style: TextStyle(fontSize: 12, color: NK.textSecondary, height: 1.45)),
                                  ],
                                ),
                              ),
                            ],
                          ),
                        ),
                      );
                    },
                  ),
          ),
        ],
      ),
    );
  }
}
