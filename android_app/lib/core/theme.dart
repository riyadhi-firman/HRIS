import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

class NK {
  /// Mode gelap: token warna otomatis mengikuti nilai gelap.
  static bool dark = false;

  static Color get navy => dark ? const Color(0xFF3A6EA8) : const Color(0xFF163A6C);
  static Color get navyContainer => dark ? const Color(0xFF1E2A44) : const Color(0xFFE8EEF6);
  static Color get surface => dark ? const Color(0xFF0B1220) : const Color(0xFFF8FAFC);
  static Color get surfaceContainer => dark ? const Color(0xFF111B2E) : const Color(0xFFFFFFFF);
  static Color get outline => dark ? const Color(0xFF243349) : const Color(0xFFE2E8F0);
  static Color get textPrimary => dark ? const Color(0xFFE6EDF7) : const Color(0xFF0F172A);
  static Color get textSecondary => dark ? const Color(0xFF94A3B8) : const Color(0xFF64748B);
  static Color get success => dark ? const Color(0xFF34D399) : const Color(0xFF059669);
  static Color get successBg => dark ? const Color(0xFF0E2E25) : const Color(0xFFECFDF5);
  static Color get warning => dark ? const Color(0xFFFBBF24) : const Color(0xFFD97706);
  static Color get warningBg => dark ? const Color(0xFF33280D) : const Color(0xFFFFFBEB);
  static Color get danger => dark ? const Color(0xFFFB7185) : const Color(0xFFE11D48);
  static Color get dangerBg => dark ? const Color(0xFF3A1520) : const Color(0xFFFFF1F2);
  static Color get info => dark ? const Color(0xFF60A5FA) : const Color(0xFF2563EB);
  static Color get infoBg => dark ? const Color(0xFF16263F) : const Color(0xFFEFF6FF);
  static Color get teal => dark ? const Color(0xFF2DD4BF) : const Color(0xFF0D9488);
  static Color get tealBg => dark ? const Color(0xFF0C2F2C) : const Color(0xFFF0FDFA);
}

TextStyle mono(double size, {FontWeight w = FontWeight.w600, Color? c}) =>
    GoogleFonts.jetBrainsMono(fontSize: size, fontWeight: w, color: c ?? NK.textPrimary, fontFeatures: const [FontFeature.tabularFigures()]);

ThemeData lightTheme() {
  final base = ThemeData(
    useMaterial3: true,
    colorScheme: ColorScheme.fromSeed(
      seedColor: NK.navy,
      primary: NK.navy,
      surface: NK.surface,
    ),
    scaffoldBackgroundColor: NK.surface,
  );
  final text = GoogleFonts.plusJakartaSansTextTheme(base.textTheme).apply(
    bodyColor: NK.textPrimary,
    displayColor: NK.textPrimary,
  );
  return base.copyWith(
    textTheme: text,
    appBarTheme: AppBarTheme(
      backgroundColor: NK.navy,
      foregroundColor: Colors.white,
      elevation: 0,
      centerTitle: false,
      titleTextStyle: GoogleFonts.plusJakartaSans(fontSize: 18, fontWeight: FontWeight.w700, color: Colors.white),
    ),
    cardTheme: CardThemeData(
      color: NK.surfaceContainer,
      elevation: 0.5,
      margin: EdgeInsets.zero,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(14),
        side: BorderSide(color: NK.outline),
      ),
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: Colors.white,
      contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
      border: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: BorderSide(color: NK.outline)),
      enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: BorderSide(color: NK.outline)),
      focusedBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: BorderSide(color: NK.navy, width: 1.5)),
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        backgroundColor: NK.navy,
        foregroundColor: Colors.white,
        minimumSize: const Size(48, 48),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
        textStyle: GoogleFonts.plusJakartaSans(fontSize: 14, fontWeight: FontWeight.w600),
      ),
    ),
    navigationBarTheme: NavigationBarThemeData(
      backgroundColor: Colors.white,
      indicatorColor: NK.navyContainer,
      elevation: 2,
      labelTextStyle: WidgetStatePropertyAll(
        GoogleFonts.plusJakartaSans(fontSize: 11, fontWeight: FontWeight.w600),
      ),
    ),
    chipTheme: ChipThemeData(
      side: BorderSide(color: NK.outline),
      backgroundColor: Colors.white,
      selectedColor: NK.navyContainer,
      labelStyle: GoogleFonts.plusJakartaSans(fontSize: 12, fontWeight: FontWeight.w600, color: NK.textPrimary),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(8)),
    ),
  );
}

ThemeData darkTheme() {
  final base = ThemeData(
    useMaterial3: true,
    colorScheme: ColorScheme.fromSeed(
      seedColor: NK.navy,
      brightness: Brightness.dark,
      surface: const Color(0xFF0B1220),
    ),
  );
  final text = GoogleFonts.plusJakartaSansTextTheme(base.textTheme);
  return base.copyWith(
    scaffoldBackgroundColor: const Color(0xFF0B1220),
    textTheme: text,
    appBarTheme: const AppBarTheme(backgroundColor: Color(0xFF111B2E), foregroundColor: Colors.white, elevation: 0),
    cardTheme: CardThemeData(
      color: const Color(0xFF111B2E),
      elevation: 0,
      margin: EdgeInsets.zero,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14), side: const BorderSide(color: Color(0xFF1E2A44))),
    ),
  );
}

class StatusBadge extends StatefulWidget {
  final String label;
  final Color fg;
  final Color bg;
  final bool pulse;

  const StatusBadge({super.key, required this.label, required this.fg, required this.bg, this.pulse = false});

  @override
  State<StatusBadge> createState() => _StatusBadgeState();
}

class _StatusBadgeState extends State<StatusBadge> with SingleTickerProviderStateMixin {
  AnimationController? _ctrl;

  @override
  void initState() {
    super.initState();
    if (widget.pulse) {
      _ctrl = AnimationController(vsync: this, duration: const Duration(milliseconds: 900))..repeat(reverse: true);
    }
  }

  @override
  void dispose() {
    _ctrl?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final badge = Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      decoration: BoxDecoration(color: widget.bg, borderRadius: BorderRadius.circular(8)),
      child: Text(widget.label, style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: widget.fg)),
    );
    if (_ctrl == null) return badge;
    return FadeTransition(
      opacity: Tween<double>(begin: 0.55, end: 1.0).animate(CurvedAnimation(parent: _ctrl!, curve: Curves.easeInOut)),
      child: badge,
    );
  }
}
