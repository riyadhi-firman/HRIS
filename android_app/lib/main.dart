import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'core/api.dart';
import 'core/background.dart';
import 'core/modules.dart';
import 'core/profile.dart';
import 'core/repo.dart';
import 'core/sync.dart';
import 'core/theme.dart';
import 'screens/accounting_screen.dart';
import 'screens/login_screen.dart';
import 'screens/home_screen.dart';
import 'screens/attendance_screen.dart';
import 'screens/module_screen.dart';
import 'screens/tasks_screen.dart';
import 'screens/tickets_screen.dart';
import 'screens/more_screen.dart';
import 'screens/profile_completion_screen.dart';

void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  SystemChrome.setSystemUIOverlayStyle(const SystemUiOverlayStyle(
    statusBarColor: Colors.transparent,
    statusBarIconBrightness: Brightness.light,
  ));
  await Api.loadSession();
  await Repo.I.boot();
  await Notifier.init();
  if (Api.isLoggedIn) {
    await SyncQueue.init();
    await BackgroundScheduler.start();
  }
  runApp(const NetKerjaApp());
}

class NetKerjaApp extends StatefulWidget {
  const NetKerjaApp({super.key});

  @override
  State<NetKerjaApp> createState() => _NetKerjaAppState();
}

class _NetKerjaAppState extends State<NetKerjaApp> {
  bool _loggedIn = Api.isLoggedIn;
  ThemeMode _mode = ThemeMode.light;
  Map<String, dynamic>? _profile;
  bool _profileChecked = false;

  @override
  void initState() {
    super.initState();
    NK.dark = _mode == ThemeMode.dark;
    if (_loggedIn) _loadProfile();
  }

  Future<void> _loadProfile() async {
    try {
      final p = await Api.myProfile();
      if (!mounted) return;
      setState(() {
        _profile = p ?? <String, dynamic>{};
        _profileChecked = true;
      });
    } catch (_) {
      if (!mounted) return;
      // gagal memuat profil (offline) -> jangan blokir aplikasi
      setState(() {
        _profile = null;
        _profileChecked = true;
      });
    }
  }

  void _toggleTheme() {
    setState(() {
      _mode = _mode == ThemeMode.light ? ThemeMode.dark : ThemeMode.light;
      NK.dark = _mode == ThemeMode.dark;
      // rebuild penuh: token NK adalah getter statis, jadi perlu setState di root
    });
  }

  Future<void> _afterLogin() async {
    await Repo.I.boot();
    await SyncQueue.init();
    await BackgroundScheduler.start();
    await Repo.I.refresh();
    await _loadProfile();
    if (mounted) setState(() => _loggedIn = true);
  }

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'KelolaKerja',
      debugShowCheckedModeBanner: false,
      theme: lightTheme(),
      darkTheme: darkTheme(),
      themeMode: _mode,
      home: _loggedIn
          ? (_profileChecked && _profile != null && !isProfileComplete(_profile!)
              ? ProfileCompletionScreen(
                  initial: _profile!,
                  canSkip: false,
                  onDone: () => _loadProfile(),
                )
              : MainShell(
                  onLogout: () async {
                    await BackgroundScheduler.stop();
                    await Api.logout();
                    setState(() {
                      _loggedIn = false;
                      _profile = null;
                      _profileChecked = false;
                    });
                  },
                  onToggleTheme: _toggleTheme,
                  onOpenProfile: () async {
                    final p = _profile ?? <String, dynamic>{};
                    await Navigator.of(context).push<bool>(
                      MaterialPageRoute<bool>(
                        builder: (_) => ProfileCompletionScreen(initial: p, canSkip: true),
                      ),
                    );
                    await _loadProfile();
                  },
                ))
          : LoginScreen(onLogin: _afterLogin),
    );
  }
}

class MainShell extends StatefulWidget {
  final VoidCallback onLogout;
  final VoidCallback onToggleTheme;
  final VoidCallback onOpenProfile;
  const MainShell({super.key, required this.onLogout, required this.onToggleTheme, required this.onOpenProfile});

  @override
  State<MainShell> createState() => _MainShellState();
}

class _MainShellState extends State<MainShell> {
  int _index = 0;
  bool _updateDialogOpen = false;

  /// Harus sama dengan versionCode di pubspec.yaml (`version: X.Y.Z+N` → N).
  static const _localVersionCode = 17;

  @override
  void initState() {
    super.initState();
    // Cek saat init, lalu setiap Repo selesai refresh (appVersion baru terisi setelah refresh).
    Repo.I.addListener(_onRepoChanged);
    WidgetsBinding.instance.addPostFrameCallback((_) => _checkUpdate());
  }

  @override
  void dispose() {
    Repo.I.removeListener(_onRepoChanged);
    super.dispose();
  }

  void _onRepoChanged() {
    if (!_updateDialogOpen) _checkUpdate();
  }

  Future<void> _checkUpdate() async {
    if (!mounted || _updateDialogOpen) return;
    final v = Repo.I.appVersion;
    final remote = (v['versionCode'] as num?)?.toInt() ?? 0;
    if (remote <= _localVersionCode) return;
    // Jangan tampilkan berulang untuk versi yang sama bila user pilih "Nanti".
    final prefs = await SharedPreferences.getInstance();
    final dismissed = prefs.getInt('nk_update_dismissed') ?? 0;
    if (dismissed >= remote) return;
    if (!mounted) return;
    _updateDialogOpen = true;
    await showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Versi baru tersedia'),
        content: Text('Versi ${v['versionName'] ?? ''} tersedia di server.\n${v['notes'] ?? ''}\n\nUnduh: ${Api.baseUrl}${v['apkUrl'] ?? ''}'),
        actions: [
          TextButton(
            onPressed: () async {
              final prefs = await SharedPreferences.getInstance();
              await prefs.setInt('nk_update_dismissed', remote);
              if (ctx.mounted) Navigator.of(ctx).pop();
            },
            child: const Text('Nanti'),
          ),
          FilledButton(
            onPressed: () {
              Navigator.of(ctx).pop();
              ScaffoldMessenger.of(context).showSnackBar(
                SnackBar(content: Text('Buka di browser: ${Api.baseUrl}${v['apkUrl'] ?? ''}')),
              );
            },
            child: const Text('Unduh'),
          ),
        ],
      ),
    );
    _updateDialogOpen = false;
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: Repo.I,
      builder: (context, _) {
        final allowed = Repo.I.rbacPages;
        final isWildcard = allowed.contains('*');
        final useAccountingTab = !isWildcard && allowed.contains('akuntansi') && !allowed.contains('pekerjaan');
        final useApprovalTab = !isWildcard && allowed.contains('approval') && !allowed.contains('tiket');

        final approvalDef = moduleDefs['Pusat Persetujuan'];

        final pages = [
          HomeScreen(
            onOpenAttendance: () => setState(() => _index = 1),
            onOpenTasks: () {
              if (useAccountingTab) {
                Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => const TasksScreen()));
              } else {
                setState(() => _index = 2);
              }
            },
            onOpenTickets: () {
              if (useApprovalTab) {
                Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => const TicketsScreen()));
              } else {
                setState(() => _index = 3);
              }
            },
            onOpenMore: () => setState(() => _index = 4),
          ),
          const AttendanceScreen(),
          useAccountingTab ? const AccountingScreen() : const TasksScreen(),
          (useApprovalTab && approvalDef != null) ? ModuleScreen(def: approvalDef) : const TicketsScreen(),
          MoreScreen(onLogout: widget.onLogout, onToggleTheme: widget.onToggleTheme, onOpenProfile: widget.onOpenProfile),
        ];

        final safeIndex = _index.clamp(0, pages.length - 1);

        return Scaffold(
          body: IndexedStack(index: safeIndex, children: pages),
          bottomNavigationBar: Container(
            decoration: BoxDecoration(
              border: Border(top: BorderSide(color: NK.outline)),
            ),
            child: NavigationBar(
              selectedIndex: safeIndex,
              onDestinationSelected: (i) => setState(() => _index = i),
              height: 68,
              destinations: [
                const NavigationDestination(
                  icon: Icon(Icons.home_outlined),
                  selectedIcon: Icon(Icons.home_rounded),
                  label: 'Beranda',
                ),
                const NavigationDestination(
                  icon: Icon(Icons.verified_user_outlined),
                  selectedIcon: Icon(Icons.verified_user_rounded),
                  label: 'Absensi',
                ),
                useAccountingTab
                    ? const NavigationDestination(
                        icon: Icon(Icons.account_balance_outlined),
                        selectedIcon: Icon(Icons.account_balance_rounded),
                        label: 'Akuntansi',
                      )
                    : const NavigationDestination(
                        icon: Icon(Icons.assignment_outlined),
                        selectedIcon: Icon(Icons.assignment_rounded),
                        label: 'Tugas',
                      ),
                (useApprovalTab && approvalDef != null)
                    ? const NavigationDestination(
                        icon: Icon(Icons.fact_check_outlined),
                        selectedIcon: Icon(Icons.fact_check_rounded),
                        label: 'Approval',
                      )
                    : const NavigationDestination(
                        icon: Icon(Icons.confirmation_number_outlined),
                        selectedIcon: Icon(Icons.confirmation_number_rounded),
                        label: 'Tiket',
                      ),
                const NavigationDestination(
                  icon: Icon(Icons.more_horiz_rounded),
                  selectedIcon: Icon(Icons.more_horiz_rounded),
                  label: 'Lainnya',
                ),
              ],
            ),
          ),
        );
      },
    );
  }
}
