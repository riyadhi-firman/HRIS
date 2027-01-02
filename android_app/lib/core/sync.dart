import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'package:connectivity_plus/connectivity_plus.dart';
import 'package:path_provider/path_provider.dart';
import 'api.dart';
import 'local_db.dart';

/// Outbox offline-first: aksi tulis disimpan dulu, dikirim saat online.
/// ponytail: file JSON tunggal, bukan Drift/SQLite. Ganti kalau data > beberapa ribu item.
class SyncQueue {
  static final _items = <Map<String, dynamic>>[];
  static final _controller = StreamController<int>.broadcast();
  static bool online = true;
  static bool _flushing = false;
  static StreamSubscription<List<ConnectivityResult>>? _connSub;

  static Stream<int> get pendingStream => _controller.stream;
  static int get pendingCount => _items.length;

  static Future<File> _file() async {
    final dir = await getApplicationSupportDirectory();
    return File('${dir.path}/outbox.json');
  }

  static bool _inited = false;

  static Future<void> init({bool fromBackground = false}) async {
    if (_inited && !fromBackground) return;
    _inited = true;
    try {
      final dbItems = await LocalDb.loadOutbox();
      if (dbItems.isNotEmpty) {
        _items
          ..clear()
          ..addAll(dbItems);
      } else {
        final f = await _file();
        if (await f.exists()) {
          final raw = jsonDecode(await f.readAsString()) as List;
          _items
            ..clear()
            ..addAll(raw.cast<Map<String, dynamic>>());
          await LocalDb.replaceOutbox(_items);
        }
      }
    } catch (_) {}
    _emit();
    if (fromBackground) {
      // Task background tidak punya listener UI; anggap online dan langsung flush.
      online = true;
      return;
    }

    final conn = Connectivity();
    _connSub = conn.onConnectivityChanged.listen((results) {
      final nowOnline = results.any((r) => r != ConnectivityResult.none);
      online = nowOnline;
      if (nowOnline) flush();
    });
    final first = await conn.checkConnectivity();
    online = first.any((r) => r != ConnectivityResult.none);
    if (online) flush();
  }

  static Future<void> _persist() async {
    try {
      await LocalDb.replaceOutbox(_items);
    } catch (_) {}
    try {
      final f = await _file();
      await f.writeAsString(jsonEncode(_items));
    } catch (_) {}
  }

  static void _emit() => _controller.add(_items.length);

  static Future<void> enqueue(String kind, Map<String, dynamic> payload) async {
    _items.add({
      'kind': kind,
      'payload': payload,
      'clientUuid': payload['clientUuid'] ?? 'dev_${DateTime.now().microsecondsSinceEpoch}',
      'createdAtDevice': DateTime.now().toIso8601String(),
    });
    await _persist();
    _emit();
    if (online) await flush();
  }

  static Future<void> flush() async {
    if (_flushing || _items.isEmpty || !Api.isLoggedIn) return;
    _flushing = true;
    try {
      final remaining = <Map<String, dynamic>>[];
      for (final item in List<Map<String, dynamic>>.from(_items)) {
        final ok = await _send(item);
        if (!ok) remaining.add(item);
      }
      if (remaining.length != _items.length) {
        _items
          ..clear()
          ..addAll(remaining);
        await _persist();
        _emit();
      }
    } finally {
      _flushing = false;
    }
  }

  static Future<bool> _send(Map<String, dynamic> item) async {
    final kind = item['kind'];
    final payload = (item['payload'] as Map).cast<String, dynamic>();
    try {
      if (kind == 'attendance') {
        await Api.postAttendance({
          ...payload,
          'clientUuid': item['clientUuid'],
          'createdAtDevice': item['createdAtDevice'],
        });
      } else if (kind == 'doc') {
        final doc = Map<String, dynamic>.from((payload['doc'] as Map).cast<String, dynamic>());
        // Foto bukti yang tersimpan sebagai base64 (dibuat saat offline) diunggah dulu,
        // lalu diganti path agar dokumen tidak membengkak.
        final photos = doc['evidencePhotos'];
        if (photos is List) {
          final updated = <Map<String, dynamic>>[];
          for (final raw in photos) {
            if (raw is! Map) continue;
            final ph = Map<String, dynamic>.from(raw.cast<String, dynamic>());
            final dataUrl = (ph['dataUrl'] ?? '').toString();
            if (dataUrl.startsWith('data:image') && (ph['path'] ?? '').toString().isEmpty) {
              try {
                ph['path'] = await Api.uploadImage(dataUrl, name: 'bukti-tugas');
                ph.remove('dataUrl');
              } catch (_) {
                // gagal upload -> biarkan base64, coba lagi nanti
              }
            }
            updated.add(ph);
          }
          doc['evidencePhotos'] = updated;
        }
        await Api.putDoc(payload['collection'], payload['id'], doc);
      } else {
        return true; // unknown -> drop, jangan blokir antrean
      }
      return true;
    } on ApiException catch (e) {
      // 4xx selain 408/429 = permanen; buang supaya antrean tidak macet
      if (e.status >= 400 && e.status < 500 && e.status != 408 && e.status != 429) return true;
      return false;
    } catch (_) {
      return false;
    }
  }

  static Future<void> dispose() async {
    await _connSub?.cancel();
  }
}
