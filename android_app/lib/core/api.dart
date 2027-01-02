import 'dart:convert';
import 'dart:io';
import 'package:http/http.dart' as http;
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

class ApiException implements Exception {
  final String message;
  final int status;
  ApiException(this.message, this.status);
  @override
  String toString() => message;
}

class Api {
  static const baseUrl = String.fromEnvironment('API_BASE_URL', defaultValue: 'https://office.mmd.net.id');
  static const _storage = FlutterSecureStorage();

  static String? _token;
  static String? _role;
  static List<String> _roles = [];
  static String? _displayName;

  static String? get token => _token;
  static String? get role => _role;
  static List<String> get roles => List.unmodifiable(_roles);
  static String get rolesLabel {
    if (_roles.isNotEmpty) return _roles.join(' + ');
    final fallback = (_role ?? '').trim();
    return fallback.isNotEmpty ? fallback : 'Karyawan';
  }
  static bool hasRole(String r) => _roles.contains(r) || _role == r;
  static String? get displayName => _displayName;
  static bool get isLoggedIn => _token != null;

  static List<String> _parseRoles(dynamic raw, String fallback) {
    final result = <String>[];
    if (raw is List) {
      for (final item in raw) {
        final v = item?.toString().trim() ?? '';
        if (v.isNotEmpty && !result.contains(v)) {
          result.add(v);
        }
      }
    }
    if (result.isEmpty) {
      final fb = fallback.trim();
      if (fb.isNotEmpty) result.add(fb);
    }
    return result;
  }

  static Future<void> loadSession() async {
    _token = await _storage.read(key: 'nk_token');
    _role = await _storage.read(key: 'nk_role');
    _displayName = await _storage.read(key: 'nk_name');
    final rolesJson = await _storage.read(key: 'nk_roles');
    dynamic decoded;
    if (rolesJson != null && rolesJson.isNotEmpty) {
      try {
        decoded = jsonDecode(rolesJson);
      } catch (_) {}
    }
    _roles = _parseRoles(decoded, _role ?? '');
    if (_role == null && _roles.isNotEmpty) {
      _role = _roles.first;
    }
  }

  static Future<void> _saveSession(
    String token,
    String role,
    String name, {
    List<String>? roles,
  }) async {
    final normalizedRoles = _parseRoles(roles, role);
    final primaryRole = normalizedRoles.isNotEmpty ? normalizedRoles.first : role;
    _token = token;
    _role = primaryRole;
    _roles = normalizedRoles;
    _displayName = name;
    await _storage.write(key: 'nk_token', value: token);
    await _storage.write(key: 'nk_role', value: primaryRole);
    await _storage.write(key: 'nk_roles', value: jsonEncode(normalizedRoles));
    await _storage.write(key: 'nk_name', value: name);
  }

  static Future<void> logout() async {
    try {
      if (_token != null) {
        await http.post(Uri.parse('$baseUrl/api/auth/logout'), headers: _headers()).timeout(const Duration(seconds: 5));
      }
    } catch (_) {}
    _token = null;
    _role = null;
    _roles = [];
    _displayName = null;
    await _storage.delete(key: 'nk_token');
    await _storage.delete(key: 'nk_role');
    await _storage.delete(key: 'nk_roles');
    await _storage.delete(key: 'nk_name');
  }

  static Map<String, String> _headers() => {
        'Content-Type': 'application/json',
        if (_token != null) 'Authorization': 'Bearer $_token',
      };

  static Future<Map<String, dynamic>> _json(http.Response r) async {
    Map<String, dynamic> body;
    try {
      body = (jsonDecode(r.body) as Map).cast<String, dynamic>();
    } catch (_) {
      body = {'ok': false, 'error': 'Respons server tidak valid (${r.statusCode})'};
    }
    if (r.statusCode >= 400 || body['ok'] == false) {
      throw ApiException((body['error'] ?? 'Terjadi kesalahan').toString(), r.statusCode);
    }
    return body;
  }

  static Future<Map<String, dynamic>> _get(String path) async {
    final r = await http.get(Uri.parse('$baseUrl$path'), headers: _headers()).timeout(const Duration(seconds: 10));
    return _json(r);
  }

  static Future<Map<String, dynamic>> _post(String path, Map<String, dynamic> body) async {
    final r = await http
        .post(Uri.parse('$baseUrl$path'), headers: _headers(), body: jsonEncode(body))
        .timeout(const Duration(seconds: 10));
    return _json(r);
  }

  static Future<Map<String, dynamic>> _put(String path, Map<String, dynamic> body) async {
    final r = await http
        .put(Uri.parse('$baseUrl$path'), headers: _headers(), body: jsonEncode(body))
        .timeout(const Duration(seconds: 10));
    return _json(r);
  }

  static Future<bool> needsSetup() async {
    final r = await _get('/api/auth/needs-setup');
    return r['needsSetup'] == true;
  }

  static Future<void> setup(String username, String password, String displayName) async {
    await _post('/api/auth/setup', {'username': username, 'password': password, 'displayName': displayName});
  }

  static Future<Map<String, dynamic>> login(String username, String password) async {
    final r = await _post('/api/auth/login', {'username': username, 'password': password});
    final user = (r['user'] as Map).cast<String, dynamic>();
    final primaryRole = (user['role'] ?? 'Karyawan').toString();
    final parsedRoles = _parseRoles(user['roles'], primaryRole);
    await _saveSession(
      r['token'] as String,
      primaryRole,
      user['displayName'] as String,
      roles: parsedRoles,
    );
    await registerDevice();
    return user;
  }

  static Future<void> registerDevice({String? fcmToken}) async {
    try {
      await _post('/api/devices', {
        'platform': Platform.isAndroid ? 'android' : Platform.operatingSystem,
        'version': '2.0.1+20',
        if (fcmToken != null && fcmToken.isNotEmpty) 'fcmToken': fcmToken,
      });
    } catch (_) {}
  }

  static Future<List<Map<String, dynamic>>> collection(String name) async {
    final r = await _get('/api/collections/$name');
    return (r['items'] as List).cast<Map<String, dynamic>>();
  }

  static Future<void> putDoc(String collection, String id, Map<String, dynamic> doc) async {
    await _put('/api/collections/$collection/$id', doc);
  }

  static Future<void> deleteDoc(String collection, String id) async {
    final r = await http
        .delete(Uri.parse('$baseUrl/api/collections/$collection/$id'), headers: _headers())
        .timeout(const Duration(seconds: 10));
    await _json(r);
  }

  static Future<Map<String, dynamic>?> geofence() async {
    final r = await _get('/api/geofence');
    return (r['config'] as Map?)?.cast<String, dynamic>();
  }

  static Future<void> putGeofence(Map<String, dynamic> config) async {
    await _put('/api/geofence', config);
  }

  /// Upload gambar (data URL) ke server; kembalikan path relatif /uploads/....
  static Future<String> uploadImage(String dataUrl, {String name = ''}) async {
    final r = await _post('/api/uploads', {'dataUrl': dataUrl, 'name': name});
    return r['path'] as String;
  }

  static Future<void> changePassword(String currentPassword, String newPassword) async {
    await _post('/api/auth/password', {
      'currentPassword': currentPassword,
      'newPassword': newPassword,
    });
  }

  static Future<void> postAttendance(Map<String, dynamic> payload) async {
    await _post('/api/attendance', payload);
  }

  static Future<Map<String, dynamic>> appVersion() async {
    return _get('/api/app/version');
  }

  /// Halaman yang boleh dilihat peran saat ini (dari matriks RBAC server).
  /// Daftar PM & BAST dari server.
  static Future<List<Map<String, dynamic>>> pmRecords() async {
    final r = await _get('/api/pm');
    return ((r['items'] as List?) ?? const []).cast<Map<String, dynamic>>();
  }

  /// Konfigurasi jam kerja / shift dari server.
  static Future<Map<String, dynamic>?> workHours() async {
    final r = await _get('/api/workhours');
    return (r['config'] as Map?)?.cast<String, dynamic>();
  }

  /// Jadwal shift karyawan yang login untuk tanggal tertentu (default hari ini).
  static Future<Map<String, dynamic>?> myShift({String? date}) async {
    final qs = (date != null && date.isNotEmpty) ? '?date=${Uri.encodeQueryComponent(date)}' : '';
    final r = await _get('/api/me/shift$qs');
    return r;
  }

  /// Profil karyawan milik akun yang login.
  static Future<Map<String, dynamic>?> myProfile() async {
    final r = await _get('/api/me/profile');
    return (r['profile'] as Map?)?.cast<String, dynamic>();
  }

  static Future<Map<String, dynamic>> saveMyProfile(Map<String, dynamic> profile) async {
    final r = await _put('/api/me/profile', profile);
    return (r['profile'] as Map).cast<String, dynamic>();
  }

  /// Verifikasi wajah selfie vs foto profil terdaftar (endpoint sama dengan web).
  static Future<Map<String, dynamic>> verifyFace({
    required String referencePhotoDataUrl,
    required String livePhotoDataUrl,
    String employeeName = '',
  }) async {
    return _post('/api/face/verify', {
      'referencePhotoDataUrl': referencePhotoDataUrl,
      'livePhotoDataUrl': livePhotoDataUrl,
      'employeeName': employeeName,
    });
  }

  static Future<List<String>> rbacPages() async {
    final r = await _get('/api/rbac');
    final rawRoles = r['roles'];
    if (rawRoles is List && rawRoles.isNotEmpty) {
      final parsedRoles = _parseRoles(rawRoles, _role ?? 'Karyawan');
      if (parsedRoles.isNotEmpty) {
        _roles = parsedRoles;
        _role = parsedRoles.first;
        await _storage.write(key: 'nk_roles', value: jsonEncode(_roles));
        await _storage.write(key: 'nk_role', value: _role!);
      }
    }
    return ((r['pages'] as List?) ?? const []).map((e) => e.toString()).toList();
  }
}
