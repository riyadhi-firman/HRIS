import 'package:flutter/material.dart';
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
  bool _obscure = true;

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
                const Center(child: Text('HRIS & Operasional ISP', style: TextStyle(fontSize: 13, color: NK.textSecondary))),
                const SizedBox(height: 28),
                TextField(
                  controller: _email,
                  keyboardType: TextInputType.emailAddress,
                  decoration: const InputDecoration(labelText: 'Email / Username', prefixIcon: Icon(Icons.person_outline)),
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
                const SizedBox(height: 20),
                FilledButton(
                  onPressed: widget.onLogin,
                  child: const Text('Masuk'),
                ),
                const SizedBox(height: 12),
                OutlinedButton.icon(
                  onPressed: widget.onLogin,
                  icon: const Icon(Icons.fingerprint),
                  label: const Text('Masuk dengan Sidik Jari / Wajah'),
                  style: OutlinedButton.styleFrom(
                    minimumSize: const Size(48, 48),
                    shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
                  ),
                ),
                const SizedBox(height: 20),
                Row(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Container(width: 8, height: 8, decoration: const BoxDecoration(color: NK.success, shape: BoxShape.circle)),
                    const SizedBox(width: 6),
                    const Text('Server terhubung · online', style: TextStyle(fontSize: 12, color: NK.textSecondary)),
                  ],
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
