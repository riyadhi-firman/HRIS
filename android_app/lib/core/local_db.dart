import 'dart:convert';
import 'package:path/path.dart' as p;
import 'package:shared_preferences/shared_preferences.dart';
import 'package:sqflite/sqflite.dart';

/// Penyimpanan offline-first berbasis SQLite (`sqflite`) untuk cache koleksi
/// dan antrean outbox sinkronisasi, dengan fallback `SharedPreferences` bila
/// SQLite tidak tersedia (mis. saat unit test).
class LocalDb {
  static Database? _db;
  static bool _unavailable = false;

  static Future<Database?> _database() async {
    if (_unavailable) return null;
    if (_db != null) return _db;
    try {
      final dbPath = await getDatabasesPath();
      _db = await openDatabase(
        p.join(dbPath, 'kelolakerja_offline.db'),
        version: 1,
        onCreate: (db, version) async {
          await db.execute('''
            CREATE TABLE IF NOT EXISTS kv_cache (
              key TEXT PRIMARY KEY,
              value TEXT NOT NULL,
              updated_at TEXT NOT NULL
            )
          ''');
          await db.execute('''
            CREATE TABLE IF NOT EXISTS sync_outbox (
              client_uuid TEXT PRIMARY KEY,
              kind TEXT NOT NULL,
              payload TEXT NOT NULL,
              created_at_device TEXT NOT NULL,
              retry_count INTEGER NOT NULL DEFAULT 0
            )
          ''');
        },
      );
      return _db;
    } catch (_) {
      _unavailable = true;
      return null;
    }
  }

  static Future<void> setCache(String key, Object value) async {
    final encoded = jsonEncode(value);
    final db = await _database();
    if (db != null) {
      await db.insert(
        'kv_cache',
        {
          'key': key,
          'value': encoded,
          'updated_at': DateTime.now().toIso8601String(),
        },
        conflictAlgorithm: ConflictAlgorithm.replace,
      );
      return;
    }
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(key, encoded);
  }

  static Future<dynamic> getCache(String key) async {
    String? raw;
    final db = await _database();
    if (db != null) {
      final rows = await db.query(
        'kv_cache',
        columns: ['value'],
        where: 'key = ?',
        whereArgs: [key],
        limit: 1,
      );
      if (rows.isNotEmpty) {
        raw = rows.first['value']?.toString();
      }
    }
    if (raw == null) {
      final prefs = await SharedPreferences.getInstance();
      raw = prefs.getString(key);
    }
    if (raw == null || raw.isEmpty) return null;
    try {
      return jsonDecode(raw);
    } catch (_) {
      return null;
    }
  }

  static Future<List<Map<String, dynamic>>> loadOutbox() async {
    final db = await _database();
    if (db == null) return [];
    final rows = await db.query('sync_outbox', orderBy: 'created_at_device ASC');
    final out = <Map<String, dynamic>>[];
    for (final row in rows) {
      try {
        final payload = (jsonDecode(row['payload'].toString()) as Map).cast<String, dynamic>();
        out.add({
          'kind': row['kind'].toString(),
          'payload': payload,
          'clientUuid': row['client_uuid'].toString(),
          'createdAtDevice': row['created_at_device'].toString(),
          'retryCount': (row['retry_count'] as num?)?.toInt() ?? 0,
        });
      } catch (_) {
        // skip corrupted row
      }
    }
    return out;
  }

  static Future<void> replaceOutbox(List<Map<String, dynamic>> items) async {
    final db = await _database();
    if (db == null) return;
    await db.transaction((txn) async {
      await txn.delete('sync_outbox');
      for (final item in items) {
        await txn.insert(
          'sync_outbox',
          {
            'client_uuid': (item['clientUuid'] ?? 'dev_${DateTime.now().microsecondsSinceEpoch}').toString(),
            'kind': (item['kind'] ?? 'doc').toString(),
            'payload': jsonEncode(item['payload'] ?? const <String, dynamic>{}),
            'created_at_device': (item['createdAtDevice'] ?? DateTime.now().toIso8601String()).toString(),
            'retry_count': (item['retryCount'] as num?)?.toInt() ?? 0,
          },
          conflictAlgorithm: ConflictAlgorithm.replace,
        );
      }
    });
  }

  static Future<void> close() async {
    final db = _db;
    _db = null;
    if (db != null) await db.close();
  }
}
