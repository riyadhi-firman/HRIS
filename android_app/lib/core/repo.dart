import 'package:flutter/foundation.dart';
import 'api.dart';
import 'local_db.dart';
import 'sync.dart';
import 'widget_bridge.dart';

/// Cache-first repository + outbox. Semua layar baca lewat sini.
class Repo extends ChangeNotifier {
  static final Repo I = Repo._();
  Repo._();

  List<Map<String, dynamic>> _tasks = [];
  List<Map<String, dynamic>> _tickets = [];
  List<Map<String, dynamic>> _attendance = [];
  Map<String, dynamic>? _geofence;
  List<String> _announcements = [];
  Map<String, dynamic> _appVersion = {'versionCode': 1, 'versionName': '1.0.0', 'apkUrl': ''};
  List<String> _rbacPages = ['*'];
  List<Map<String, dynamic>> _pmRecords = [];
  List<Map<String, dynamic>> _inventory = [];
  Map<String, dynamic>? _profile;
  Map<String, dynamic>? _workHours;
  Map<String, dynamic>? _myShift;
  String? _error;

  List<Map<String, dynamic>> get tasks => _tasks;
  List<Map<String, dynamic>> get tickets => _tickets;
  List<Map<String, dynamic>> get attendance => _attendance;
  Map<String, dynamic>? get geofence => _geofence;
  List<String> get announcements => _announcements;
  Map<String, dynamic> get appVersion => _appVersion;
  List<String> get rbacPages => _rbacPages;
  List<Map<String, dynamic>> get pmRecords => _pmRecords;
  List<Map<String, dynamic>> get inventory => _inventory;
  Map<String, dynamic>? get profile => _profile;
  Map<String, dynamic>? get workHours => _workHours;
  Map<String, dynamic>? get myShift => _myShift;
  String? get error => _error;

  static const _k = ['nk_tasks', 'nk_tickets', 'nk_att', 'nk_geo', 'nk_ann', 'nk_ver', 'nk_rbac', 'nk_pm', 'nk_wh', 'nk_inv', 'nk_prof', 'nk_shift'];

  Future<void> _cache(String key, Object value) async {
    await LocalDb.setCache(key, value);
  }

  Future<dynamic> _fromCache(String key) async {
    return LocalDb.getCache(key);
  }

  Future<void> _syncWidget() async {
    final now = DateTime.now();
    final todayIso =
        '${now.year}-${now.month.toString().padLeft(2, '0')}-${now.day.toString().padLeft(2, '0')}';
    final hasIn = _attendance.any((a) => (a['date'] ?? '').toString() == todayIso && (a['kind'] ?? 'in') == 'in');
    final hasOut = _attendance.any((a) => (a['date'] ?? '').toString() == todayIso && (a['kind'] ?? '') == 'out');
    final shiftLabel = (_myShift?['label'] ?? 'Shift Reguler (08:00–17:00)').toString();
    final badge = hasOut ? 'Pulang' : hasIn ? 'Masuk' : 'Siap';
    final status = hasOut
        ? 'Absensi hari ini selesai'
        : hasIn
            ? 'Sudah absen masuk · siap check-out'
            : 'Ketuk untuk Absen GPS & Selfie';
    final activeTasks = _tasks.where((t) => (t['status'] ?? '') != 'Selesai').length;
    final openTickets = _tickets.where((t) => (t['status'] ?? '') != 'Selesai').length;
    await WidgetBridge.update(
      shift: shiftLabel,
      status: status,
      badge: badge,
      tasksCount: activeTasks,
      ticketsCount: openTickets,
    );
  }

  /// Baca cache segera (offline-first), lalu refresh dari server di belakang.
  Future<void> boot() async {
    _tasks = ((await _fromCache(_k[0])) as List? ?? []).cast<Map<String, dynamic>>();
    _tickets = ((await _fromCache(_k[1])) as List? ?? []).cast<Map<String, dynamic>>();
    _attendance = ((await _fromCache(_k[2])) as List? ?? []).cast<Map<String, dynamic>>();
    _geofence = (await _fromCache(_k[3]) as Map?)?.cast<String, dynamic>();
    _announcements = ((await _fromCache(_k[4])) as List? ?? []).cast<String>();
    final v = await _fromCache(_k[5]);
    if (v is Map) _appVersion = v.cast<String, dynamic>();
    final rbac = await _fromCache(_k[6]);
    if (rbac is List) _rbacPages = rbac.map((e) => e.toString()).toList();
    _pmRecords = ((await _fromCache(_k[7])) as List? ?? []).cast<Map<String, dynamic>>();
    _workHours = (await _fromCache(_k[8]) as Map?)?.cast<String, dynamic>();
    _inventory = ((await _fromCache(_k[9])) as List? ?? []).cast<Map<String, dynamic>>();
    _profile = (await _fromCache(_k[10]) as Map?)?.cast<String, dynamic>();
    _myShift = (await _fromCache(_k[11]) as Map?)?.cast<String, dynamic>();
    notifyListeners();
    _syncWidget();

    if (Api.isLoggedIn) {
      // tidak di-await: UI langsung tampil dari cache
      refresh();
    }
  }

  /// Refresh tanpa mengubah status error UI; kembalikan daftar tiket terbaru.
  Future<List<Map<String, dynamic>>> refreshQuiet() async {
    if (!Api.isLoggedIn) return _tickets;
    await SyncQueue.flush();
    final tickets = await Api.collection('tickets');
    _tickets = tickets;
    notifyListeners();
    await _cache(_k[1], _tickets);
    return _tickets;
  }

  Future<void> refresh() async {
    if (!Api.isLoggedIn) return;
    _error = null;
    try {
      await SyncQueue.flush();
      final now = DateTime.now();
      final todayIso =
          '${now.year}-${now.month.toString().padLeft(2, '0')}-${now.day.toString().padLeft(2, '0')}';
      final results = await Future.wait([
        Api.collection('worktasks'),
        Api.collection('tickets'),
        Api.collection('attendance_records'),
        Api.geofence(),
        Api.appVersion(),
        Api.rbacPages(),
        Api.pmRecords(),
        Api.workHours(),
        Api.collection('inventory_items'),
        Api.myProfile(),
        Api.myShift(date: todayIso).then<Map<String, dynamic>?>((v) => v, onError: (_) => null),
      ]);
      _tasks = (results[0] as List).cast<Map<String, dynamic>>();
      _tickets = (results[1] as List).cast<Map<String, dynamic>>();
      _attendance = (results[2] as List).cast<Map<String, dynamic>>();
      _geofence = results[3] as Map<String, dynamic>?;
      _appVersion = results[4] as Map<String, dynamic>;
      _rbacPages = (results[5] as List).map((e) => e.toString()).toList();
      _pmRecords = (results[6] as List).cast<Map<String, dynamic>>();
      _workHours = results[7] as Map<String, dynamic>?;
      _inventory = (results[8] as List).cast<Map<String, dynamic>>();
      _profile = results[9] as Map<String, dynamic>?;
      final shiftResult = results[10] as Map<String, dynamic>?;
      if (shiftResult != null) _myShift = shiftResult;
      _announcements = [
        for (final t in _tasks)
          if ((t['announcement'] ?? '').toString().isNotEmpty) (t['announcement'] as String),
      ];
      await _cache(_k[0], _tasks);
      await _cache(_k[1], _tickets);
      await _cache(_k[2], _attendance);
      if (_geofence != null) await _cache(_k[3], _geofence!);
      await _cache(_k[4], _announcements);
      await _cache(_k[5], _appVersion);
      await _cache(_k[6], _rbacPages);
      await _cache(_k[7], _pmRecords);
      if (_workHours != null) await _cache(_k[8], _workHours!);
      await _cache(_k[9], _inventory);
      if (_profile != null) await _cache(_k[10], _profile!);
      if (_myShift != null) await _cache(_k[11], _myShift!);
    } catch (e) {
      _error = e.toString();
    }
    notifyListeners();
    _syncWidget();
  }

  Future<void> saveTask(Map<String, dynamic> task) async {
    final id = (task['id'] ?? 'task_${DateTime.now().millisecondsSinceEpoch}').toString();
    task['id'] = id;
    task['updatedAt'] = DateTime.now().toIso8601String();
    _tasks = [task, ..._tasks.where((t) => t['id'] != id)];
    notifyListeners();
    await _cache(_k[0], _tasks);
    await SyncQueue.enqueue('doc', {'collection': 'worktasks', 'id': id, 'doc': task});
  }

  Future<void> saveTicket(Map<String, dynamic> ticket) async {
    final id = (ticket['id'] ?? 'tkt_${DateTime.now().millisecondsSinceEpoch}').toString();
    ticket['id'] = id;
    ticket['updatedAt'] = DateTime.now().toIso8601String();
    _tickets = [ticket, ..._tickets.where((t) => t['id'] != id)];
    notifyListeners();
    await _cache(_k[1], _tickets);
    await SyncQueue.enqueue('doc', {'collection': 'tickets', 'id': id, 'doc': ticket});
  }

  Future<void> checkInOut(Map<String, dynamic> payload) async {
    _attendance = [payload, ..._attendance];
    notifyListeners();
    await _cache(_k[2], _attendance);
    await SyncQueue.enqueue('attendance', payload);
    _syncWidget();
  }

  // ---- Cache per-koleksi untuk modul generik ----
  Future<List<Map<String, dynamic>>> cachedCollection(String name) async {
    final cached = await _fromCache('nk_col_$name');
    if (cached is List) return cached.cast<Map<String, dynamic>>();
    return [];
  }

  Future<void> cacheCollection(String name, List<Map<String, dynamic>> items) async {
    await _cache('nk_col_$name', items);
  }
}
