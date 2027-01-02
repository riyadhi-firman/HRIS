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
  bool? _serverOnline;

  @override
  void initState() {
    super.initState();
    _init();
  }

  @override
  void dispose() {
    _email.dispose();
    _pass.dispose();
    _name.dispose();
    _confirm.dispose();
    super.dispose();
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
        _serverOnline = true;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _serverOnline = false;
        _error = 'Tidak dapat terhubung ke server: $e';
      });
    }
  }

  Future<void> _biometricLogin() async {
    setState(() => _error = null);
    try {
      final ok = await _localAuth.authenticate(
        localizedReason: 'Masuk ke KelolaKerja dengan sidik jari / wajah',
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
        await Api.setup(
          _email.text.trim(),
          _pass.text,
          _name.text.trim().isEmpty ? 'Administrator' : _name.text.trim(),
        );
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
    final host = Uri.tryParse(Api.baseUrl)?.host ?? 'office.mmd.net.id';
    final statusColor = _serverOnline == null
        ? NK.textSecondary
        : (_serverOnline! ? NK.success : NK.danger);
    final statusBg = _serverOnline == null
        ? NK.surfaceMuted
        : (_serverOnline! ? NK.successBg : NK.dangerBg);
    final statusText = _serverOnline == null
        ? 'Memeriksa server · $host'
        : (_serverOnline! ? 'Terhubung · $host' : 'Offline · $host');

    return Scaffold(
      backgroundColor: NK.surface,
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 24),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const Center(child: NetKerjaLogo(size: 72)),
                const SizedBox(height: 16),
                Center(
                  child: Text(
                    'KelolaKerja',
                    style: TextStyle(
                      fontSize: 26,
                      fontWeight: FontWeight.w800,
                      color: NK.textPrimary,
                      letterSpacing: -0.5,
                    ),
                  ),
                ),
                const SizedBox(height: 4),
                Center(
                  child: Text(
                    _setupMode ? 'Buat Akun Admin Pertama' : 'HRIS & Operasional ISP',
                    style: TextStyle(fontSize: 13, color: NK.textSecondary, fontWeight: FontWeight.w500),
                  ),
                ),
                const SizedBox(height: 24),
                Card(
                  child: Padding(
                    padding: const EdgeInsets.all(20),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        if (_error != null)
                          Container(
                            margin: const EdgeInsets.only(bottom: 14),
                            padding: const EdgeInsets.all(12),
                            decoration: BoxDecoration(
                              color: NK.dangerBg,
                              borderRadius: BorderRadius.circular(12),
                              border: Border.all(color: NK.danger.withValues(alpha: 0.25)),
                            ),
                            child: Row(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Icon(Icons.error_outline, size: 16, color: NK.danger),
                                const SizedBox(width: 8),
                                Expanded(
                                  child: Text(_error!, style: TextStyle(fontSize: 12, color: NK.danger)),
                                ),
                              ],
                            ),
                          ),
                        if (_setupMode)
                          Padding(
                            padding: const EdgeInsets.only(bottom: 12),
                            child: TextField(
                              controller: _name,
                              decoration: const InputDecoration(
                                labelText: 'Nama Lengkap Admin',
                                prefixIcon: Icon(Icons.badge_outlined),
                              ),
                            ),
                          ),
                        TextField(
                          controller: _email,
                          keyboardType: TextInputType.emailAddress,
                          textInputAction: TextInputAction.next,
                          decoration: const InputDecoration(
                            labelText: 'Username / Email',
                            prefixIcon: Icon(Icons.person_outline),
                          ),
                        ),
                        const SizedBox(height: 12),
                        TextField(
                          controller: _pass,
                          obscureText: _obscure,
                          textInputAction: _setupMode ? TextInputAction.next : TextInputAction.done,
                          onSubmitted: (_) {
                            if (!_setupMode && !_busy) _submit();
                          },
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
                            decoration: const InputDecoration(
                              labelText: 'Konfirmasi Password',
                              prefixIcon: Icon(Icons.lock_outline),
                            ),
                          ),
                        ],
                        const SizedBox(height: 20),
                        FilledButton(
                          onPressed: _busy ? null : _submit,
                          style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(50)),
                          child: _busy
                              ? const SizedBox(
                                  width: 18,
                                  height: 18,
                                  child: CircularProgressIndicator(strokeWidth: 2, color: Colors.white),
                                )
                              : Text(_setupMode ? 'Buat Akun Admin & Masuk' : 'Masuk'),
                        ),
                        if (!_setupMode && _bioAvailable) ...[
                          const SizedBox(height: 10),
                          OutlinedButton.icon(
                            onPressed: _busy ? null : _biometricLogin,
                            icon: const Icon(Icons.fingerprint),
                            label: const Text('Masuk dengan Sidik Jari / Wajah'),
                            style: OutlinedButton.styleFrom(minimumSize: const Size.fromHeight(48)),
                          ),
                        ],
                      ],
                    ),
                  ),
                ),
                const SizedBox(height: 18),
                Center(
                  child: InkWell(
                    borderRadius: BorderRadius.circular(999),
                    onTap: _init,
                    child: Container(
                      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                      decoration: BoxDecoration(
                        color: statusBg,
                        borderRadius: BorderRadius.circular(999),
                        border: Border.all(color: statusColor.withValues(alpha: 0.25)),
                      ),
                      child: Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Container(
                            width: 7,
                            height: 7,
                            decoration: BoxDecoration(color: statusColor, shape: BoxShape.circle),
                          ),
                          const SizedBox(width: 6),
                          Text(
                            statusText,
                            style: mono(11, w: FontWeight.w600, c: statusColor),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
