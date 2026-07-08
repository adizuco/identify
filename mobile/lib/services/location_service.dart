import 'dart:async';
import 'dart:ui';

import 'package:battery_plus/battery_plus.dart';
import 'package:dio/dio.dart';
import 'package:flutter_background_service/flutter_background_service.dart';
import 'package:flutter_background_service_android/flutter_background_service_android.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:geolocator/geolocator.dart';

const String _kNotifChannelId = 'identify_hrd_shift';
const String _kNotifChannelName = 'Ish vaqti kuzatuvi';
const int _kNotifId = 4242;
const Duration _kPingInterval = Duration(minutes: 5);
const Duration _kStatusCheckInterval = Duration(minutes: 15);

class LocationService {
  static Future<void> init() async {
    final notifs = FlutterLocalNotificationsPlugin();
    const channel = AndroidNotificationChannel(
      _kNotifChannelId,
      _kNotifChannelName,
      description: 'Ish vaqtida lokatsiya yuborilmoqda',
      importance: Importance.low,
    );
    await notifs
        .resolvePlatformSpecificImplementation<AndroidFlutterLocalNotificationsPlugin>()
        ?.createNotificationChannel(channel);
    await notifs.initialize(
      const InitializationSettings(
        android: AndroidInitializationSettings('@mipmap/ic_launcher'),
      ),
    );

    final service = FlutterBackgroundService();
    await service.configure(
      androidConfiguration: AndroidConfiguration(
        onStart: _onStart,
        autoStart: false,
        isForegroundMode: true,
        notificationChannelId: _kNotifChannelId,
        initialNotificationTitle: 'Identify HRD',
        initialNotificationContent: 'Ish vaqti — lokatsiya yuborilmoqda',
        foregroundServiceNotificationId: _kNotifId,
      ),
      iosConfiguration: IosConfiguration(autoStart: false),
    );
  }

  static Future<void> startShift() async {
    final service = FlutterBackgroundService();
    final running = await service.isRunning();
    if (!running) {
      await service.startService();
    }
  }

  static Future<void> stopShift() async {
    final service = FlutterBackgroundService();
    service.invoke('stop');
  }
}

@pragma('vm:entry-point')
void _onStart(ServiceInstance service) async {
  DartPluginRegistrant.ensureInitialized();

  if (service is AndroidServiceInstance) {
    service.setAsForegroundService();
  }

  service.on('stop').listen((_) {
    service.stopSelf();
  });

  final storage = const FlutterSecureStorage();
  final battery = Battery();
  final dio = Dio(BaseOptions(
    baseUrl: 'https://management.identify.uz/api/v1',
    connectTimeout: const Duration(seconds: 15),
    receiveTimeout: const Duration(seconds: 20),
  ));

  Future<void> sendPing() async {
    final token = await storage.read(key: 'jwt');
    if (token == null || token.isEmpty) {
      service.stopSelf();
      return;
    }

    try {
      final pos = await Geolocator.getCurrentPosition(
        desiredAccuracy: LocationAccuracy.high,
        timeLimit: const Duration(seconds: 15),
      );
      final batteryLevel = await battery.batteryLevel;

      await dio.post(
        '/me/location',
        data: {
          'latitude': pos.latitude,
          'longitude': pos.longitude,
          'accuracy': pos.accuracy,
          'battery_level': batteryLevel,
        },
        options: Options(headers: {'Authorization': 'Bearer $token'}),
      );
    } on DioException {
      // Network/auth error — ignore and try next tick.
    } catch (_) {
      // Permission lost or GPS off — ignore.
    }
  }

  Future<bool> isStillOnShift() async {
    final token = await storage.read(key: 'jwt');
    if (token == null) return false;
    try {
      final res = await dio.get(
        '/me/shift-status',
        options: Options(headers: {'Authorization': 'Bearer $token'}),
      );
      return res.data['is_on_shift'] == true;
    } catch (_) {
      return true; // assume on shift on transient errors
    }
  }

  await sendPing();

  Timer.periodic(_kPingInterval, (_) async {
    await sendPing();
  });

  Timer.periodic(_kStatusCheckInterval, (_) async {
    if (!await isStillOnShift()) {
      service.stopSelf();
    }
  });
}
