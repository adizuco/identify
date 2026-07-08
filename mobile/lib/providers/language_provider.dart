import 'package:flutter/material.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

class LanguageProvider extends ChangeNotifier {
  static const _key = 'app_locale';
  static const _storage = FlutterSecureStorage();

  Locale _locale = const Locale('uz');
  Locale get locale => _locale;

  Future<void> load() async {
    try {
      final code = await _storage.read(key: _key);
      if (code != null && const ['uz', 'ru', 'en'].contains(code)) {
        _locale = Locale(code);
        notifyListeners();
      }
    } catch (_) {}
  }

  Future<void> setLocale(String code) async {
    if (!const ['uz', 'ru', 'en'].contains(code)) return;
    _locale = Locale(code);
    notifyListeners();
    try {
      await _storage.write(key: _key, value: code);
    } catch (_) {}
  }
}
