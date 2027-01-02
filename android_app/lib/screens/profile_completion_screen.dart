import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import '../core/api.dart';
import '../core/profile.dart';
import '../core/theme.dart';

/// Layar "Lengkapi Data" — wajib diisi bila profil karyawan belum lengkap.
class ProfileCompletionScreen extends StatefulWidget {
  final Map<String, dynamic> initial;
  final bool canSkip;
  final VoidCallback? onDone;
  const ProfileCompletionScreen({
    super.key,
    required this.initial,
    this.canSkip = false,
    this.onDone,
  });

  @override
  State<ProfileCompletionScreen> createState() => _ProfileCompletionScreenState();
}

class _ProfileCompletionScreenState extends State<ProfileCompletionScreen> {
  late final Map<String, TextEditingController> _c;
  String _gender = '';
  String _relation = 'Orang Tua';
  String _photo = '';
  bool _busy = false;
  String? _error;
  List<String> _missing = [];

  static const _relations = ['Orang Tua', 'Pasangan (Suami/Istri)', 'Saudara Kandung', 'Kerabat', 'Lainnya'];
  static const _banks = ['BCA', 'BRI', 'BNI', 'Mandiri', 'BSI', 'CIMB Niaga', 'BTN', 'SeaBank', 'Dana/OVO'];

  @override
  void initState() {
    super.initState();
    final p = widget.initial;
    String v(String k) => (p[k] ?? '').toString();
    _c = {
      'name': TextEditingController(text: v('name')),
      'phone': TextEditingController(text: v('phone')),
      'email': TextEditingController(text: v('email')),
      'idCardNumber': TextEditingController(text: v('idCardNumber')),
      'birthPlace': TextEditingController(text: v('birthPlace')),
      'birthDate': TextEditingController(text: v('birthDate')),
      'address': TextEditingController(text: v('address')),
      'emergencyContactName': TextEditingController(text: v('emergencyContactName')),
      'emergencyContactPhone': TextEditingController(text: v('emergencyContactPhone')),
      'bankName': TextEditingController(text: v('bankName')),
      'bankAccountNumber': TextEditingController(text: v('bankAccountNumber')),
      'bankAccountHolder': TextEditingController(text: v('bankAccountHolder')),
    };
    _gender = v('gender');
    _relation = v('emergencyContactRelation').isEmpty ? 'Orang Tua' : v('emergencyContactRelation');
    _photo = v('photoDataUrl');
    _missing = missingRequiredFields(_current()).map((f) => f.key).toList();
  }

  @override
  void dispose() {
    for (final c in _c.values) {
      c.dispose();
    }
    super.dispose();
  }

  Map<String, dynamic> _current() => {
        'name': _c['name']!.text.trim(),
        'phone': _c['phone']!.text.trim(),
        'email': _c['email']!.text.trim(),
        'idCardNumber': _c['idCardNumber']!.text.trim(),
        'birthPlace': _c['birthPlace']!.text.trim(),
        'birthDate': _c['birthDate']!.text.trim(),
        'gender': _gender,
        'address': _c['address']!.text.trim(),
        'emergencyContactName': _c['emergencyContactName']!.text.trim(),
        'emergencyContactPhone': _c['emergencyContactPhone']!.text.trim(),
        'emergencyContactRelation': _relation,
        'bankName': _c['bankName']!.text.trim(),
        'bankAccountNumber': _c['bankAccountNumber']!.text.trim(),
        'bankAccountHolder': _c['bankAccountHolder']!.text.trim(),
        'photoDataUrl': _photo,
      };

  Future<void> _pickPhoto() async {
    final picker = ImagePicker();
    final x = await picker.pickImage(source: ImageSource.camera, preferredCameraDevice: CameraDevice.front, maxWidth: 480, imageQuality: 72);
    if (x == null) return;
    final bytes = await x.readAsBytes();
    if (!mounted) return;
    setState(() => _photo = 'data:image/jpeg;base64,${base64Encode(bytes)}');
  }

  Future<void> _pickDate() async {
    final now = DateTime.now();
    final initial = DateTime.tryParse(_c['birthDate']!.text) ?? DateTime(now.year - 25);
    final picked = await showDatePicker(
      context: context,
      initialDate: initial,
      firstDate: DateTime(now.year - 80),
      lastDate: DateTime(now.year - 15),
    );
    if (picked == null) return;
    _c['birthDate']!.text = '${picked.year}-${picked.month.toString().padLeft(2, '0')}-${picked.day.toString().padLeft(2, '0')}';
  }

  Future<void> _save() async {
    final data = _current();
    final missing = missingRequiredFields(data);
    if (missing.isNotEmpty) {
      setState(() {
        _missing = missing.map((f) => f.key).toList();
        _error = 'Masih ada ${missing.length} data wajib yang belum lengkap.';
      });
      return;
    }
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await Api.saveMyProfile(data);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Data profil tersimpan.')));
      widget.onDone?.call();
      if (widget.canSkip && mounted) Navigator.of(context).pop(true);
    } catch (e) {
      if (!mounted) return;
      setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  bool _isMissing(String key) => _missing.contains(key);

  InputDecoration _dec(String label, {String? hint, Widget? suffix, bool missing = false}) => InputDecoration(
        labelText: label,
        hintText: hint,
        suffixIcon: suffix,
        errorText: missing ? 'Wajib diisi' : null,
      );

  @override
  Widget build(BuildContext context) {
    final pct = profileCompletionPct(_current());
    return Scaffold(
      backgroundColor: NK.surface,
      appBar: AppBar(
        title: const Text('Lengkapi Data'),
        automaticallyImplyLeading: widget.canSkip,
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          Card(
            child: Padding(
              padding: const EdgeInsets.all(14),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          widget.canSkip ? 'Kelengkapan Profil' : 'Data Anda belum lengkap',
                          style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w700),
                        ),
                      ),
                      Text('$pct%', style: mono(16, w: FontWeight.w700, c: pct == 100 ? NK.success : NK.warning)),
                    ],
                  ),
                  const SizedBox(height: 8),
                  ClipRRect(
                    borderRadius: BorderRadius.circular(4),
                    child: LinearProgressIndicator(
                      value: pct / 100,
                      minHeight: 6,
                      backgroundColor: NK.outline,
                      valueColor: AlwaysStoppedAnimation(pct == 100 ? NK.success : NK.warning),
                    ),
                  ),
                  const SizedBox(height: 8),
                  Text(
                    widget.canSkip
                        ? 'Lengkapi data agar slip gaji, kontak darurat, dan absensi berjalan benar.'
                        : 'Lengkapi data wajib berikut sebelum memakai aplikasi.',
                    style: TextStyle(fontSize: 12, color: NK.textSecondary),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 14),
          if (_error != null)
            Container(
              margin: const EdgeInsets.only(bottom: 12),
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(color: NK.dangerBg, borderRadius: BorderRadius.circular(10)),
              child: Text(_error!, style: TextStyle(fontSize: 12, color: NK.danger)),
            ),
          _section('Identitas'),
          _photoTile(),
          const SizedBox(height: 12),
          TextField(controller: _c['name'], decoration: _dec('Nama Lengkap')),
          const SizedBox(height: 12),
          TextField(
            controller: _c['idCardNumber'],
            keyboardType: TextInputType.number,
            decoration: _dec('No. KTP / Identitas', hint: '16 digit', missing: _isMissing('idCardNumber')),
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(child: TextField(controller: _c['birthPlace'], decoration: _dec('Tempat lahir'))),
              const SizedBox(width: 10),
              Expanded(
                child: TextField(
                  controller: _c['birthDate'],
                  readOnly: true,
                  onTap: _pickDate,
                  decoration: _dec('Tanggal lahir', hint: 'YYYY-MM-DD', suffix: const Icon(Icons.calendar_today_outlined), missing: _isMissing('birthDate')),
                ),
              ),
            ],
          ),
          const SizedBox(height: 12),
          DropdownButtonFormField<String>(
            value: _gender.isEmpty ? null : _gender,
            decoration: _dec('Jenis kelamin', missing: _isMissing('gender')),
            items: const [
              DropdownMenuItem(value: 'Laki-laki', child: Text('Laki-laki')),
              DropdownMenuItem(value: 'Perempuan', child: Text('Perempuan')),
            ],
            onChanged: (v) => setState(() => _gender = v ?? ''),
          ),
          const SizedBox(height: 12),
          TextField(
            controller: _c['address'],
            maxLines: 2,
            decoration: _dec('Alamat domisili lengkap', missing: _isMissing('address')),
          ),
          const SizedBox(height: 18),
          _section('Kontak'),
          TextField(
            controller: _c['phone'],
            keyboardType: TextInputType.phone,
            decoration: _dec('No. HP / WhatsApp aktif', missing: _isMissing('phone')),
          ),
          const SizedBox(height: 12),
          TextField(
            controller: _c['email'],
            keyboardType: TextInputType.emailAddress,
            decoration: _dec('Email aktif', missing: _isMissing('email')),
          ),
          const SizedBox(height: 18),
          _section('Kontak Darurat'),
          TextField(
            controller: _c['emergencyContactName'],
            decoration: _dec('Nama kontak darurat', missing: _isMissing('emergencyContactName')),
          ),
          const SizedBox(height: 12),
          TextField(
            controller: _c['emergencyContactPhone'],
            keyboardType: TextInputType.phone,
            decoration: _dec('No. HP kontak darurat', missing: _isMissing('emergencyContactPhone')),
          ),
          const SizedBox(height: 12),
          DropdownButtonFormField<String>(
            value: _relation,
            decoration: _dec('Hubungan'),
            items: [for (final r in _relations) DropdownMenuItem(value: r, child: Text(r))],
            onChanged: (v) => setState(() => _relation = v ?? 'Orang Tua'),
          ),
          const SizedBox(height: 18),
          _section('Rekening Payroll (opsional)'),
          TextField(controller: _c['bankName'], decoration: _dec('Nama Bank', hint: 'BCA / BRI / Mandiri ...')),
          const SizedBox(height: 8),
          Wrap(
            spacing: 6,
            runSpacing: 6,
            children: [
              for (final b in _banks)
                ActionChip(
                  label: Text(b, style: const TextStyle(fontSize: 11)),
                  onPressed: () => setState(() => _c['bankName']!.text = b),
                ),
            ],
          ),
          const SizedBox(height: 12),
          TextField(
            controller: _c['bankAccountNumber'],
            keyboardType: TextInputType.number,
            decoration: _dec('No. Rekening'),
          ),
          const SizedBox(height: 12),
          TextField(controller: _c['bankAccountHolder'], decoration: _dec('Nama Pemilik Rekening')),
          const SizedBox(height: 22),
          FilledButton.icon(
            onPressed: _busy ? null : _save,
            icon: _busy
                ? const SizedBox(width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                : const Icon(Icons.save_outlined),
            label: Text(_busy ? 'Menyimpan...' : 'Simpan Data'),
          ),
          if (widget.canSkip) ...[
            const SizedBox(height: 8),
            TextButton(
              onPressed: () => Navigator.of(context).pop(false),
              child: const Text('Nanti Saja'),
            ),
          ],
          const SizedBox(height: 16),
        ],
      ),
    );
  }

  Widget _section(String title) => Padding(
        padding: const EdgeInsets.only(bottom: 10),
        child: Text(title, style: TextStyle(fontSize: 13, fontWeight: FontWeight.w700, color: NK.navy)),
      );

  Widget _photoTile() {
    final hasPhoto = _photo.startsWith('data:image/');
    return InkWell(
      borderRadius: BorderRadius.circular(12),
      onTap: _pickPhoto,
      child: Container(
        height: 120,
        decoration: BoxDecoration(
          color: NK.surfaceContainer,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: _isMissing('photoDataUrl') ? NK.danger : NK.outline),
        ),
        child: hasPhoto
            ? ClipRRect(
                borderRadius: BorderRadius.circular(11),
                child: Image.memory(base64Decode(_photo.split(',').last), fit: BoxFit.cover, width: double.infinity),
              )
            : Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Icon(Icons.add_a_photo_outlined, color: NK.navy, size: 28),
                  const SizedBox(height: 6),
                  Text('Ambil foto selfie profil', style: TextStyle(fontSize: 12, color: NK.textSecondary)),
                  if (_isMissing('photoDataUrl'))
                    Text('Wajib diisi', style: TextStyle(fontSize: 11, color: NK.danger)),
                ],
              ),
      ),
    );
  }
}
