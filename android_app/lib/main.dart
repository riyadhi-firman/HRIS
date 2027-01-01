import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'core/api.dart';
import 'core/background.dart';
import 'core/repo.dart';
import 'core/sync.dart';
import 'core/theme.dart';
import 'screens/login_screen.dart';
import 'screens/home_screen.dart';
import 'screens/attendance_screen.dart';
import 'screens/tasks_screen.dart';
import 'screens/tickets_screen.dart';
import 'screens/more_screen.dart';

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

  @override
  void initState() {
    super.initState();
    NK.dark = _mode == ThemeMode.dark;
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
    if (mounted) setState(() => _loggedIn = true);
  }

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'NetKerja',
      debugShowCheckedModeBanner: false,
      theme: lightTheme(),
      darkTheme: darkTheme(),
      themeMode: _mode,
      home: _loggedIn
          ? MainShell(
              onLogout: () async {
                await BackgroundScheduler.stop();
                await Api.logout();
                setState(() => _loggedIn = false);
              },
              onToggleTheme: _toggleTheme,
            )
          : LoginScreen(onLogin: _afterLogin),
    );
  }
}

class MainShell extends StatefulWidget {
  final VoidCallback onLogout;
  final VoidCallback onToggleTheme;
  const MainShell({super.key, required this.onLogout, required this.onToggleTheme});

  @override
  State<MainShell> createState() => _MainShellState();
}

class _MainShellState extends State<MainShell> {
  int _index = 0;

  static const _localVersionCode = 4;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _checkUpdate());
  }

  Future<void> _checkUpdate() async {
    final v = Repo.I.appVersion;
    final remote = (v['versionCode'] as num?)?.toInt() ?? 0;
    if (remote <= _localVersionCode || !mounted) return;
    showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Versi baru tersedia'),
        content: Text('Versi ${v['versionName'] ?? ''} tersedia di server.\n${v['notes'] ?? ''}\n\nUnduh: https://office.mmd.net.id${v['apkUrl'] ?? ''}'),
        actions: [
          TextButton(onPressed: () => Navigator.of(ctx).pop(), child: const Text('Nanti')),
          FilledButton(
            onPressed: () {
              Navigator.of(ctx).pop();
              ScaffoldMessenger.of(context).showSnackBar(
                SnackBar(content: Text('Buka di browser: https://office.mmd.net.id${v['apkUrl'] ?? ''}')),
              );
            },
            child: const Text('Unduh'),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final pages = [
      HomeScreen(
        onOpenAttendance: () => setState(() => _index = 1),
        onOpenTasks: () => setState(() => _index = 2),
      ),
      const AttendanceScreen(),
      const TasksScreen(),
      const TicketsScreen(),
      MoreScreen(onLogout: widget.onLogout, onToggleTheme: widget.onToggleTheme),
    ];
    return Scaffold(
      body: IndexedStack(index: _index, children: pages),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _index,
        onDestinationSelected: (i) => setState(() => _index = i),
        height: 68,
        destinations: const [
          NavigationDestination(icon: Icon(Icons.dashboard_outlined), selectedIcon: Icon(Icons.dashboard), label: 'Beranda'),
          NavigationDestination(icon: Icon(Icons.fingerprint), selectedIcon: Icon(Icons.fingerprint), label: 'Absensi'),
          NavigationDestination(icon: Icon(Icons.assignment_outlined), selectedIcon: Icon(Icons.assignment), label: 'Tugas'),
          NavigationDestination(icon: Icon(Icons.support_agent_outlined), selectedIcon: Icon(Icons.support_agent), label: 'Tiket'),
          NavigationDestination(icon: Icon(Icons.grid_view_outlined), selectedIcon: Icon(Icons.grid_view), label: 'Lainnya'),
        ],
      ),
    );
  }
}
