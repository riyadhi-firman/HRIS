import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

class NK {
  static const navy = Color(0xFF163A6C);
  static const navyContainer = Color(0xFFE8EEF6);
  static const surface = Color(0xFFF8FAFC);
  static const surfaceContainer = Color(0xFFFFFFFF);
  static const outline = Color(0xFFE2E8F0);
  static const textPrimary = Color(0xFF0F172A);
  static const textSecondary = Color(0xFF64748B);
  static const success = Color(0xFF059669);
  static const successBg = Color(0xFFECFDF5);
  static const warning = Color(0xFFD97706);
  static const warningBg = Color(0xFFFFFBEB);
  static const danger = Color(0xFFE11D48);
  static const dangerBg = Color(0xFFFFF1F2);
  static const info = Color(0xFF2563EB);
  static const infoBg = Color(0xFFEFF6FF);
  static const teal = Color(0xFF0D9488);
  static const tealBg = Color(0xFFF0FDFA);
}

TextStyle mono(double size, {FontWeight w = FontWeight.w600, Color c = NK.textPrimary}) =>
    GoogleFonts.jetBrainsMono(fontSize: size, fontWeight: w, color: c, fontFeatures: const [FontFeature.tabularFigures()]);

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
        side: const BorderSide(color: NK.outline),
      ),
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: Colors.white,
      contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
      border: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: const BorderSide(color: NK.outline)),
      enabledBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: const BorderSide(color: NK.outline)),
      focusedBorder: OutlineInputBorder(borderRadius: BorderRadius.circular(12), borderSide: const BorderSide(color: NK.navy, width: 1.5)),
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
      side: const BorderSide(color: NK.outline),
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

class StatusBadge extends StatelessWidget {
  final String label;
  final Color fg;
  final Color bg;
  final bool pulse;

  const StatusBadge({super.key, required this.label, required this.fg, required this.bg, this.pulse = false});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(8)),
      child: Text(label, style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: fg)),
    );
  }
}
