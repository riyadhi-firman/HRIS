import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

class NK {
  /// Mode gelap: token warna otomatis mengikuti nilai gelap.
  static bool dark = false;

  static Color get navy => dark ? const Color(0xFF3A6EA8) : const Color(0xFF163A6C);
  static Color get headerBg => dark ? const Color(0xFF0E1D34) : const Color(0xFF163A6C);
  static Color get navyDeep => dark ? const Color(0xFF1E3A5F) : const Color(0xFF0F2A52);
  static Color get navyContainer => dark ? const Color(0xFF1E2A44) : const Color(0xFFE8EEF6);
  static Color get surface => dark ? const Color(0xFF0B1220) : const Color(0xFFF8FAFC);
  static Color get surfaceContainer => dark ? const Color(0xFF111B2E) : const Color(0xFFFFFFFF);
  static Color get surfaceMuted => dark ? const Color(0xFF18243A) : const Color(0xFFF1F5F9);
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
  static Color get skyAccent => const Color(0xFF38BDF8);
}

TextStyle mono(double size, {FontWeight w = FontWeight.w600, Color? c}) =>
    GoogleFonts.jetBrainsMono(
      fontSize: size,
      fontWeight: w,
      color: c ?? NK.textPrimary,
      fontFeatures: const [FontFeature.tabularFigures()],
    );

ThemeData lightTheme() => _buildTheme(isDark: false);

ThemeData darkTheme() => _buildTheme(isDark: true);

ThemeData _buildTheme({required bool isDark}) {
  final navy = isDark ? const Color(0xFF3A6EA8) : const Color(0xFF163A6C);
  final headerBg = isDark ? const Color(0xFF0E1D34) : const Color(0xFF163A6C);
  final navyContainer = isDark ? const Color(0xFF1E2A44) : const Color(0xFFE8EEF6);
  final surface = isDark ? const Color(0xFF0B1220) : const Color(0xFFF8FAFC);
  final surfaceContainer = isDark ? const Color(0xFF111B2E) : const Color(0xFFFFFFFF);
  final outline = isDark ? const Color(0xFF243349) : const Color(0xFFE2E8F0);
  final textPrimary = isDark ? const Color(0xFFE6EDF7) : const Color(0xFF0F172A);
  final textSecondary = isDark ? const Color(0xFF94A3B8) : const Color(0xFF64748B);

  final base = ThemeData(
    useMaterial3: true,
    brightness: isDark ? Brightness.dark : Brightness.light,
    colorScheme: ColorScheme.fromSeed(
      seedColor: const Color(0xFF163A6C),
      brightness: isDark ? Brightness.dark : Brightness.light,
      primary: navy,
      onPrimary: Colors.white,
      primaryContainer: navyContainer,
      onPrimaryContainer: isDark ? textPrimary : navy,
      surface: surface,
      onSurface: textPrimary,
      outline: outline,
    ),
    scaffoldBackgroundColor: surface,
  );
  final text = GoogleFonts.plusJakartaSansTextTheme(base.textTheme).apply(
    bodyColor: textPrimary,
    displayColor: textPrimary,
  );
  return base.copyWith(
    textTheme: text,
    dividerTheme: DividerThemeData(color: outline, thickness: 1, space: 1),
    appBarTheme: AppBarTheme(
      backgroundColor: headerBg,
      foregroundColor: Colors.white,
      elevation: 0,
      scrolledUnderElevation: 0,
      centerTitle: false,
      titleTextStyle: GoogleFonts.plusJakartaSans(
        fontSize: 18,
        fontWeight: FontWeight.w700,
        color: Colors.white,
        letterSpacing: -0.2,
      ),
    ),
    cardTheme: CardThemeData(
      color: surfaceContainer,
      elevation: isDark ? 0 : 0.6,
      shadowColor: const Color(0xFF0F172A).withValues(alpha: 0.06),
      margin: EdgeInsets.zero,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(14),
        side: BorderSide(color: outline),
      ),
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: surfaceContainer,
      contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
      hintStyle: GoogleFonts.plusJakartaSans(fontSize: 13, color: textSecondary),
      labelStyle: GoogleFonts.plusJakartaSans(fontSize: 13, color: textSecondary),
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(12),
        borderSide: BorderSide(color: outline),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(12),
        borderSide: BorderSide(color: outline),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(12),
        borderSide: BorderSide(color: navy, width: 1.5),
      ),
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        backgroundColor: navy,
        foregroundColor: Colors.white,
        minimumSize: const Size(48, 48),
        elevation: 0,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
        textStyle: GoogleFonts.plusJakartaSans(fontSize: 14, fontWeight: FontWeight.w600),
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        foregroundColor: isDark ? const Color(0xFF93C5FD) : navy,
        minimumSize: const Size(48, 48),
        side: BorderSide(color: outline),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
        textStyle: GoogleFonts.plusJakartaSans(fontSize: 13, fontWeight: FontWeight.w600),
      ),
    ),
    textButtonTheme: TextButtonThemeData(
      style: TextButton.styleFrom(
        foregroundColor: isDark ? const Color(0xFF93C5FD) : navy,
        textStyle: GoogleFonts.plusJakartaSans(fontSize: 13, fontWeight: FontWeight.w600),
      ),
    ),
    navigationBarTheme: NavigationBarThemeData(
      backgroundColor: surfaceContainer,
      indicatorColor: navyContainer,
      surfaceTintColor: Colors.transparent,
      elevation: 0,
      height: 68,
      iconTheme: WidgetStateProperty.resolveWith((states) {
        if (states.contains(WidgetState.selected)) {
          return IconThemeData(color: isDark ? const Color(0xFF93C5FD) : navy, size: 22);
        }
        return IconThemeData(color: textSecondary, size: 22);
      }),
      labelTextStyle: WidgetStateProperty.resolveWith((states) {
        if (states.contains(WidgetState.selected)) {
          return GoogleFonts.plusJakartaSans(
            fontSize: 11,
            fontWeight: FontWeight.w700,
            color: isDark ? const Color(0xFF93C5FD) : navy,
          );
        }
        return GoogleFonts.plusJakartaSans(
          fontSize: 11,
          fontWeight: FontWeight.w500,
          color: textSecondary,
        );
      }),
    ),
    chipTheme: ChipThemeData(
      side: BorderSide(color: outline),
      backgroundColor: surfaceContainer,
      selectedColor: navy,
      secondarySelectedColor: navy,
      labelStyle: GoogleFonts.plusJakartaSans(fontSize: 12, fontWeight: FontWeight.w600, color: textPrimary),
      secondaryLabelStyle: GoogleFonts.plusJakartaSans(fontSize: 12, fontWeight: FontWeight.w600, color: Colors.white),
      checkmarkColor: Colors.white,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
    ),
  );
}

class StatusBadge extends StatefulWidget {
  final String label;
  final Color fg;
  final Color bg;
  final bool pulse;
  final IconData? icon;
  final Color? borderColor;
  final bool pill;

  const StatusBadge({
    super.key,
    required this.label,
    required this.fg,
    required this.bg,
    this.pulse = false,
    this.icon,
    this.borderColor,
    this.pill = false,
  });

  @override
  State<StatusBadge> createState() => _StatusBadgeState();
}

class _StatusBadgeState extends State<StatusBadge> with SingleTickerProviderStateMixin {
  AnimationController? _ctrl;

  void _syncAnimation() {
    if (widget.pulse && _ctrl == null) {
      _ctrl = AnimationController(vsync: this, duration: const Duration(milliseconds: 950))..repeat(reverse: true);
    } else if (!widget.pulse && _ctrl != null) {
      _ctrl?.dispose();
      _ctrl = null;
    }
  }

  @override
  void initState() {
    super.initState();
    _syncAnimation();
  }

  @override
  void didUpdateWidget(covariant StatusBadge oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.pulse != widget.pulse) _syncAnimation();
  }

  @override
  void dispose() {
    _ctrl?.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final badge = Container(
      padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
      decoration: BoxDecoration(
        color: widget.bg,
        borderRadius: BorderRadius.circular(widget.pill ? 999 : 8),
        border: widget.borderColor != null ? Border.all(color: widget.borderColor!) : null,
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (widget.icon != null) ...[
            Icon(widget.icon, size: 12, color: widget.fg),
            const SizedBox(width: 4),
          ],
          Flexible(
            child: Text(
              widget.label,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: widget.fg),
            ),
          ),
        ],
      ),
    );
    if (_ctrl == null) return badge;
    return FadeTransition(
      opacity: Tween<double>(begin: 0.55, end: 1.0).animate(CurvedAnimation(parent: _ctrl!, curve: Curves.easeInOut)),
      child: badge,
    );
  }
}

/// Titik status berdenyut halus (untuk indikator SLA P1 / notifikasi aktif).
class PulseDot extends StatefulWidget {
  final Color color;
  final double size;
  const PulseDot({super.key, required this.color, this.size = 8});

  @override
  State<PulseDot> createState() => _PulseDotState();
}

class _PulseDotState extends State<PulseDot> with SingleTickerProviderStateMixin {
  late final AnimationController _ctrl;

  @override
  void initState() {
    super.initState();
    _ctrl = AnimationController(vsync: this, duration: const Duration(milliseconds: 950))..repeat(reverse: true);
  }

  @override
  void dispose() {
    _ctrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return FadeTransition(
      opacity: Tween<double>(begin: 0.4, end: 1.0).animate(CurvedAnimation(parent: _ctrl, curve: Curves.easeInOut)),
      child: Container(
        width: widget.size,
        height: widget.size,
        decoration: BoxDecoration(color: widget.color, shape: BoxShape.circle),
      ),
    );
  }
}

/// Logo NetKerja (huruf N putih bulat + titik biru muda di atas navy #163A6C)
/// agar identik dengan ikon APK dan PWA mobile tanpa ketergantungan aset raster.
class NetKerjaLogo extends StatelessWidget {
  final double size;
  const NetKerjaLogo({super.key, this.size = 64});

  @override
  Widget build(BuildContext context) {
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        color: const Color(0xFF163A6C),
        borderRadius: BorderRadius.circular(size * 0.24),
        boxShadow: [
          BoxShadow(
            color: const Color(0xFF163A6C).withValues(alpha: 0.28),
            blurRadius: 16,
            offset: const Offset(0, 6),
          ),
        ],
      ),
      child: CustomPaint(painter: _NetKerjaLogoPainter()),
    );
  }
}

class _NetKerjaLogoPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width;
    final h = size.height;
    final stroke = Paint()
      ..color = Colors.white
      ..strokeWidth = w * 0.135
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round
      ..style = PaintingStyle.stroke;

    final path = Path()
      ..moveTo(w * 0.27, h * 0.75)
      ..lineTo(w * 0.27, h * 0.26)
      ..lineTo(w * 0.73, h * 0.74)
      ..lineTo(w * 0.73, h * 0.27);
    canvas.drawPath(path, stroke);

    canvas.drawCircle(
      Offset(w * 0.76, h * 0.23),
      w * 0.088,
      Paint()..color = const Color(0xFF38BDF8),
    );
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}
