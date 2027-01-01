import 'package:flutter/material.dart';
import 'package:local_auth/local_auth.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import '../core/api.dart';
import '../core/theme.dart';

class LoginScreen extends StatefulWidget {
  final VoidCallback onLogin;
  const LoginScreen({super.key, required this.onLogin});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _email = TextEditingController();
  final _pass = TextEditingController();
  final _name = TextEditingController();
  final _confirm = TextEditingController();
  final _localAuth = LocalAuthentication();
  final _secure = const FlutterSecureStorage();
  bool _obscure = true;
  bool _busy = false;
  bool _setupMode = false;
  String? _error;
  bool _bioAvailable = false;

  @override
  void initState() {
    super.initState();
    _init();
  }

  Future<void> _init() async {
    try {
      final needSetup = await Api.needsSetup();
      final canBio = await _localAuth.canCheckBiometrics;
      final bio = (await _secure.read(key: 'nk_bio_enabled')) == '1';
      if (!mounted) return;
      setState(() {
        _setupMode = needSetup;
        _bioAvailable = canBio && bio;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() => _error = 'Tidak dapat terhubung ke server: $e');
    }
  }

  Future<void> _biometricLogin() async {
    setState(() => _error = null);
    try {
      final ok = await _localAuth.authenticate(
        localizedReason: 'Masuk ke NetKerja dengan sidik jari / wajah',
        options: const AuthenticationOptions(biometricOnly: true),
      );
      if (!ok) return;
      final username = await _secure.read(key: 'nk_bio_user');
      final password = await _secure.read(key: 'nk_bio_pass');
      if (username == null || password == null) {
        setState(() => _error = 'Data biometrik belum tersimpan. Masuk manual sekali dulu.');
        return;
      }
      await _doLogin(username, password, saveBio: false);
    } catch (e) {
      setState(() => _error = 'Biometrik gagal: $e');
    }
  }

  Future<void> _submit() async {
    setState(() => _error = null);
    if (_setupMode) {
      if (_pass.text.length < 6) {
        setState(() => _error = 'Kata sandi minimal 6 karakter.');
        return;
      }
      if (_pass.text != _confirm.text) {
        setState(() => _error = 'Konfirmasi kata sandi tidak cocok.');
        return;
      }
      setState(() => _busy = true);
      try {
        await Api.setup(_email.text.trim(), _pass.text, _name.text.trim().isEmpty ? 'Administrator' : _name.text.trim());
        await _doLogin(_email.text.trim(), _pass.text);
      } catch (e) {
        setState(() => _error = e.toString());
      } finally {
        if (mounted) setState(() => _busy = false);
      }
      return;
    }
    await _doLogin(_email.text.trim(), _pass.text);
  }

  Future<void> _doLogin(String username, String password, {bool saveBio = true}) async {
    setState(() => _busy = true);
    try {
      await Api.login(username, password);
      if (saveBio) {
        try {
          final canBio = await _localAuth.canCheckBiometrics;
          if (canBio) {
            await _secure.write(key: 'nk_bio_user', value: username);
            await _secure.write(key: 'nk_bio_pass', value: password);
            await _secure.write(key: 'nk_bio_enabled', value: '1');
          }
        } catch (_) {}
      }
      widget.onLogin();
    } catch (e) {
      setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: NK.surface,
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(24),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Center(
                  child: Container(
                    width: 64,
                    height: 64,
                    alignment: Alignment.center,
                    decoration: BoxDecoration(color: NK.navy, borderRadius: BorderRadius.circular(18)),
                    child: const Icon(Icons.wifi_tethering, color: Colors.white, size: 32),
                  ),
                ),
                const SizedBox(height: 16),
                const Center(child: Text('NetKerja', style: TextStyle(fontSize: 24, fontWeight: FontWeight.w800, color: NK.navy))),
                Center(
                  child: Text(
                    _setupMode ? 'Buat Akun Admin Pertama' : 'Masuk ke NetKerja',
                    style: const TextStyle(fontSize: 13, color: NK.textSecondary),
                  ),
                ),
                const SizedBox(height: 28),
                if (_error != null)
                  Container(
                    margin: const EdgeInsets.only(bottom: 12),
                    padding: const EdgeInsets.all(10),
                    decoration: BoxDecoration(color: NK.dangerBg, borderRadius: BorderRadius.circular(10), border: Border.all(color: NK.danger.withValues(alpha: 0.3))),
                    child: Text(_error!, style: const TextStyle(fontSize: 12, color: NK.danger)),
                  ),
                if (_setupMode)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 12),
                    child: TextField(
                      controller: _name,
                      decoration: const InputDecoration(labelText: 'Nama Lengkap Admin', prefixIcon: Icon(Icons.badge_outlined)),
                    ),
                  ),
                TextField(
                  controller: _email,
                  keyboardType: TextInputType.emailAddress,
                  decoration: const InputDecoration(labelText: 'Username', prefixIcon: Icon(Icons.person_outline)),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: _pass,
                  obscureText: _obscure,
                  decoration: InputDecoration(
                    labelText: 'Password',
                    prefixIcon: const Icon(Icons.lock_outline),
                    suffixIcon: IconButton(
                      icon: Icon(_obscure ? Icons.visibility_outlined : Icons.visibility_off_outlined),
                      onPressed: () => setState(() => _obscure = !_obscure),
                    ),
                  ),
                ),
                if (_setupMode) ...[
                  const SizedBox(height: 12),
                  TextField(
                    controller: _confirm,
                    obscureText: true,
                    decoration: const InputDecoration(labelText: 'Konfirmasi Password', prefixIcon: Icon(Icons.lock_outline)),
                  ),
                ],
                const SizedBox(height: 20),
                FilledButton(
                  onPressed: _busy ? null : _submit,
                  child: _busy
                      ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white))
                      : Text(_setupMode ? 'Buat Akun Admin & Masuk' : 'Masuk'),
                ),
                if (!_setupMode && _bioAvailable) ...[
                  const SizedBox(height: 12),
                  OutlinedButton.icon(
                    onPressed: _busy ? null : _biometricLogin,
                    icon: const Icon(Icons.fingerprint),
                    label: const Text('Masuk dengan Sidik Jari / Wajah'),
                    style: OutlinedButton.styleFrom(
                      minimumSize: const Size(48, 48),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                    ),
                  ),
                ],
                const SizedBox(height: 16),
                const Center(
                  child: Text('Server: office.mmd.net.id', style: TextStyle(fontSize: 11, color: NK.textSecondary)),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
