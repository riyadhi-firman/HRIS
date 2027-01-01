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
          const Text('Koordinat kantor dipakai untuk validasi radius absensi.', style: TextStyle(fontSize: 12, color: NK.textSecondary)),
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

class GuidePage extends StatelessWidget {
  const GuidePage({super.key});

  @override
  Widget build(BuildContext context) {
    const items = [
      ('Mulai Cepat', 'Login dengan akun yang dibuat Admin, lalu buka Beranda untuk melihat KPI dan pintasan absensi.'),
      ('Absensi GPS', 'Aktifkan GPS, ambil selfie kamera depan, lalu tekan Check-In. Absensi tetap tersimpan saat offline dan tersinkron otomatis.'),
      ('Tugas Lapangan', 'Buka SPK, ubah progres, scan QR Serial Number alat, simpan tanda tangan BAST, lalu kirim ke server.'),
      ('Tiket SLA', 'Timer countdown dihitung dari waktu lapor + target SLA. Gunakan tombol Respon dan Selesai untuk memperbarui status.'),
      ('Offline', 'Aksi tulis masuk antrean. Banner kuning menunjukkan jumlah data tertunda. Sinkron berjalan saat koneksi kembali.'),
      ('FAQ', 'Lupa password? Minta Admin mengatur ulang. Data tidak muncul? Tarik layar ke bawah untuk refresh.'),
    ];
    return Scaffold(
      backgroundColor: NK.surface,
      appBar: AppBar(title: const Text('Panduan Aplikasi')),
      body: ListView.separated(
        padding: const EdgeInsets.all(16),
        itemCount: items.length,
        separatorBuilder: (_, __) => const SizedBox(height: 10),
        itemBuilder: (_, i) => Card(
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(items[i].$1, style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w700)),
                const SizedBox(height: 4),
                Text(items[i].$2, style: const TextStyle(fontSize: 12, color: NK.textSecondary, height: 1.45)),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
