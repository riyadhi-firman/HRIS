import 'dart:io';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:http/http.dart' as http;
import 'package:path_provider/path_provider.dart';
import 'api.dart';

class LocalAppVersion {
  final int versionCode;
  final String versionName;
  const LocalAppVersion({required this.versionCode, required this.versionName});
}

/// Pemeriksa & pengunduh pembaruan APK langsung di dalam aplikasi Android.
/// Berjalan otomatis saat aplikasi dibuka atau kembali aktif (tanpa membuka browser).
class AppUpdater {
  static const _channel = MethodChannel('id.net.mmd.netkerja/updater');
  static const _fallbackCode = 20;
  static const _fallbackName = '2.0.1';

  static bool _checking = false;
  static bool _dialogOpen = false;
  static String? _pendingInstallPath;
  static DateTime? _lastCheckAt;

  static Future<LocalAppVersion> getLocalVersion() async {
    try {
      final raw = await _channel.invokeMethod<Map<dynamic, dynamic>>('getVersionInfo');
      if (raw != null) {
        final code = (raw['versionCode'] as num?)?.toInt() ?? _fallbackCode;
        final name = (raw['versionName'] ?? _fallbackName).toString();
        return LocalAppVersion(versionCode: code, versionName: name);
      }
    } catch (_) {
      // fallback jika bukan Android atau channel gagal
    }
    return const LocalAppVersion(versionCode: _fallbackCode, versionName: _fallbackName);
  }

  static Uri? _resolveApkUri(String rawUrl) {
    final trimmed = rawUrl.trim();
    if (trimmed.isEmpty) return null;
    final full = trimmed.startsWith('http://') || trimmed.startsWith('https://')
        ? trimmed
        : '${Api.baseUrl}${trimmed.startsWith('/') ? '' : '/'}$trimmed';
    final uri = Uri.tryParse(full);
    if (uri == null || (uri.scheme != 'https' && uri.scheme != 'http')) return null;
    return uri;
  }

  /// Jika user baru kembali dari halaman izin "Instal aplikasi tidak dikenal",
  /// lanjutkan pemasangan APK yang sudah selesai diunduh secara otomatis.
  static Future<bool> resumePendingInstall(BuildContext context) async {
    final pending = _pendingInstallPath;
    if (pending == null || pending.isEmpty) return false;
    final file = File(pending);
    if (!await file.exists()) {
      _pendingInstallPath = null;
      return false;
    }
    try {
      final canInstall = await _channel.invokeMethod<bool>('canInstallPackages') ?? false;
      if (!canInstall) return false;
      final res = await _channel.invokeMethod<String>('installApk', {'filePath': file.path});
      if (res == 'started') {
        _pendingInstallPath = null;
        return true;
      }
    } catch (e) {
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Gagal memasang APK: $e')),
        );
      }
    }
    return false;
  }

  /// Cek versi terbaru di server dan langsung tawarkan/unduh + pasang APK.
  static Future<void> checkAndPrompt(
    BuildContext context, {
    bool manual = false,
  }) async {
    if (_checking || _dialogOpen) return;
    if (!manual && _lastCheckAt != null) {
      // Hindari request berulang terlalu cepat saat berpindah lifecycle
      if (DateTime.now().difference(_lastCheckAt!) < const Duration(seconds: 15)) {
        return;
      }
    }
    _checking = true;
    _lastCheckAt = DateTime.now();

    try {
      final local = await getLocalVersion();
      final remoteInfo = await Api.appVersion();
      final remoteCode = (remoteInfo['versionCode'] as num?)?.toInt() ?? 0;
      final remoteName = (remoteInfo['versionName'] ?? '').toString();
      final notes = (remoteInfo['notes'] ?? '').toString().trim();
      final apkUrlRaw = (remoteInfo['apkUrl'] ?? '').toString();
      final forceUpdate = remoteInfo['forceUpdate'] == true;

      if (!context.mounted) return;

      if (remoteCode <= local.versionCode) {
        if (manual) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text('Aplikasi sudah versi terbaru (v${local.versionName}).')),
          );
        }
        return;
      }

      final apkUri = _resolveApkUri(apkUrlRaw);
      if (apkUri == null) {
        if (manual) {
          ScaffoldMessenger.of(context).showSnackBar(
            const SnackBar(content: Text('Tautan unduhan APK di server tidak valid.')),
          );
        }
        return;
      }

      _dialogOpen = true;
      await showDialog<void>(
        context: context,
        barrierDismissible: !forceUpdate,
        builder: (ctx) => _UpdateDialog(
          localVersion: local.versionName,
          remoteVersionName: remoteName.isEmpty ? '#$remoteCode' : remoteName,
          remoteVersionCode: remoteCode,
          notes: notes,
          apkUri: apkUri,
          forceUpdate: forceUpdate,
        ),
      );
    } catch (e) {
      if (manual && context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Gagal memeriksa pembaruan: $e')),
        );
      }
    } finally {
      _checking = false;
      _dialogOpen = false;
    }
  }
}

class _UpdateDialog extends StatefulWidget {
  final String localVersion;
  final String remoteVersionName;
  final int remoteVersionCode;
  final String notes;
  final Uri apkUri;
  final bool forceUpdate;

  const _UpdateDialog({
    required this.localVersion,
    required this.remoteVersionName,
    required this.remoteVersionCode,
    required this.notes,
    required this.apkUri,
    required this.forceUpdate,
  });

  @override
  State<_UpdateDialog> createState() => _UpdateDialogState();
}

class _UpdateDialogState extends State<_UpdateDialog> {
  bool _downloading = false;
  double? _progress;
  String _statusText = '';
  String? _error;
  http.Client? _client;

  @override
  void dispose() {
    _client?.close();
    super.dispose();
  }

  Future<void> _startDownloadAndInstall() async {
    if (_downloading) return;
    setState(() {
      _downloading = true;
      _progress = 0;
      _error = null;
      _statusText = 'Menyiapkan unduhan...';
    });

    File? targetFile;
    final client = http.Client();
    _client = client;

    try {
      final cacheDir = await getTemporaryDirectory();
      final updatesDir = Directory('${cacheDir.path}/updates');
      if (!await updatesDir.exists()) {
        await updatesDir.create(recursive: true);
      }
      // Bersihkan file APK update lama agar hemat penyimpanan
      await for (final entity in updatesDir.list()) {
        if (entity is File && entity.path.endsWith('.apk')) {
          try {
            await entity.delete();
          } catch (_) {}
        }
      }

      targetFile = File('${updatesDir.path}/netkerja-v${widget.remoteVersionCode}.apk');
      final request = http.Request('GET', widget.apkUri);
      final response = await client.send(request).timeout(const Duration(seconds: 30));

      if (response.statusCode != 200) {
        throw HttpException('Server mengembalikan HTTP ${response.statusCode}');
      }

      final totalBytes = response.contentLength ?? 0;
      var receivedBytes = 0;
      final sink = targetFile.openWrite();

      try {
        await for (final chunk in response.stream) {
          sink.add(chunk);
          receivedBytes += chunk.length;
          if (!mounted) {
            await sink.close();
            return;
          }
          final mbDone = (receivedBytes / (1024 * 1024)).toStringAsFixed(1);
          if (totalBytes > 0) {
            final mbTotal = (totalBytes / (1024 * 1024)).toStringAsFixed(1);
            final pct = (receivedBytes / totalBytes).clamp(0.0, 1.0);
            setState(() {
              _progress = pct;
              _statusText = 'Mengunduh ${(pct * 100).round()}% ($mbDone / $mbTotal MB)';
            });
          } else {
            setState(() {
              _progress = null;
              _statusText = 'Mengunduh $mbDone MB...';
            });
          }
        }
      } finally {
        await sink.flush();
        await sink.close();
      }

      if (receivedBytes == 0) {
        throw const FileSystemException('File APK kosong.');
      }

      if (!mounted) return;
      setState(() {
        _progress = 1.0;
        _statusText = 'Membuka pemasang APK...';
      });

      final installRes = await AppUpdater._channel.invokeMethod<String>(
        'installApk',
        {'filePath': targetFile.path},
      );

      if (!mounted) return;
      if (installRes == 'permission_required') {
        AppUpdater._pendingInstallPath = targetFile.path;
        setState(() {
          _downloading = false;
          _statusText = '';
          _error =
              'Izinkan "Instal aplikasi tidak dikenal" untuk KelolaKerja di pengaturan yang baru dibuka. Pemasangan akan otomatis dilanjutkan saat Anda kembali.';
        });
        return;
      }

      AppUpdater._pendingInstallPath = null;
      Navigator.of(context).pop();
    } catch (e) {
      if (targetFile != null && await targetFile.exists()) {
        try {
          await targetFile.delete();
        } catch (_) {}
      }
      if (!mounted) return;
      setState(() {
        _downloading = false;
        _statusText = '';
        _error = 'Gagal mengunduh/memasang pembaruan: $e';
      });
    } finally {
      client.close();
      if (identical(_client, client)) _client = null;
    }
  }

  @override
  Widget build(BuildContext context) {
    return PopScope(
      canPop: !widget.forceUpdate && !_downloading,
      child: AlertDialog(
        title: Text(widget.forceUpdate ? 'Pembaruan Wajib' : 'Pembaruan Tersedia'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Versi baru ${widget.remoteVersionName} siap dipasang langsung (saat ini v${widget.localVersion}).',
            ),
            if (widget.notes.isNotEmpty) ...[
              const SizedBox(height: 10),
              Text(
                widget.notes,
                style: const TextStyle(fontSize: 12),
              ),
            ],
            if (_downloading) ...[
              const SizedBox(height: 16),
              LinearProgressIndicator(value: _progress),
              const SizedBox(height: 8),
              Text(
                _statusText,
                style: const TextStyle(fontSize: 12),
              ),
            ],
            if (_error != null) ...[
              const SizedBox(height: 12),
              Text(
                _error!,
                style: const TextStyle(fontSize: 12, color: Colors.redAccent),
              ),
            ],
          ],
        ),
        actions: [
          if (!widget.forceUpdate && !_downloading)
            TextButton(
              onPressed: () => Navigator.of(context).pop(),
              child: const Text('Nanti'),
            ),
          if (!_downloading)
            FilledButton(
              onPressed: _startDownloadAndInstall,
              child: Text(_error != null ? 'Coba Lagi' : 'Update Sekarang'),
            ),
        ],
      ),
    );
  }
}
