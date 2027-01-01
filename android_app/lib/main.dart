import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'core/theme.dart';
import 'screens/login_screen.dart';
import 'screens/home_screen.dart';
import 'screens/attendance_screen.dart';
import 'screens/tasks_screen.dart';
import 'screens/tickets_screen.dart';
import 'screens/more_screen.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  SystemChrome.setSystemUIOverlayStyle(const SystemUiOverlayStyle(
    statusBarColor: Colors.transparent,
    statusBarIconBrightness: Brightness.light,
  ));
  runApp(const NetKerjaApp());
}

class NetKerjaApp extends StatefulWidget {
  const NetKerjaApp({super.key});

  @override
  State<NetKerjaApp> createState() => _NetKerjaAppState();
}

class _NetKerjaAppState extends State<NetKerjaApp> {
  bool _loggedIn = false;
  ThemeMode _mode = ThemeMode.light;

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
              onLogout: () => setState(() => _loggedIn = false),
              onToggleTheme: () => setState(() => _mode = _mode == ThemeMode.light ? ThemeMode.dark : ThemeMode.light),
            )
          : LoginScreen(onLogin: () => setState(() => _loggedIn = true)),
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
