import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';
import 'api.dart';
import 'background.dart';

/// Handler pesan FCM saat aplikasi berada di background / terminated.
@pragma('vm:entry-point')
Future<void> firebaseMessagingBackgroundHandler(RemoteMessage message) async {
  try {
    await Firebase.initializeApp();
    await Notifier.init();
    final title = message.notification?.title ?? (message.data['title']?.toString() ?? 'Notifikasi KelolaKerja');
    final body = message.notification?.body ?? (message.data['body']?.toString() ?? '');
    if (body.isNotEmpty) {
      await Notifier.showAlert(title: title, body: body, id: message.messageId?.hashCode);
    }
  } catch (_) {
    // Abaikan bila Firebase belum dikonfigurasi
  }
}

/// Wrapper opsional Firebase Cloud Messaging (FCM).
/// Aman dijalankan meskipun `google-services.json` belum dipasang — otomatis
/// fallback ke notifikasi lokal + polling `WorkManager`.
class FcmService {
  static bool _initialized = false;
  static String? _fcmToken;

  static bool get isActive => _initialized;
  static String? get token => _fcmToken;

  static Future<void> init() async {
    if (_initialized) return;
    try {
      await Firebase.initializeApp();
      final messaging = FirebaseMessaging.instance;
      await messaging.requestPermission(
        alert: true,
        badge: true,
        sound: true,
      );

      FirebaseMessaging.onBackgroundMessage(firebaseMessagingBackgroundHandler);

      FirebaseMessaging.onMessage.listen((RemoteMessage message) {
        final title = message.notification?.title ?? (message.data['title']?.toString() ?? 'KelolaKerja');
        final body = message.notification?.body ?? (message.data['body']?.toString() ?? '');
        if (body.isNotEmpty) {
          Notifier.showAlert(title: title, body: body, id: message.messageId?.hashCode);
        }
      });

      _fcmToken = await messaging.getToken();
      if (_fcmToken != null && _fcmToken!.isNotEmpty && Api.isLoggedIn) {
        await Api.registerDevice(fcmToken: _fcmToken);
      }
      messaging.onTokenRefresh.listen((newToken) async {
        _fcmToken = newToken;
        if (Api.isLoggedIn) {
          await Api.registerDevice(fcmToken: newToken);
        }
      });

      _initialized = true;
    } catch (_) {
      // google-services.json belum dipasang atau perangkat tanpa Google Play Services
      _initialized = false;
    }
  }
}
