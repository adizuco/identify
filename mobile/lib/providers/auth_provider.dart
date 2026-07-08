import 'package:flutter/foundation.dart';
import '../api/api_client.dart';
import '../api/api_service.dart';
import '../models/models.dart';

class AuthProvider extends ChangeNotifier {
  UserPublic? _user;
  bool _loading = true;

  UserPublic? get user => _user;
  bool get loading => _loading;
  bool get isAuthenticated => _user != null;
  bool get isAdmin => _user?.role == 'super_admin' || _user?.role == 'company_admin';
  bool get isSuperAdmin => _user?.role == 'super_admin';
  bool get isWorker => _user?.role == 'worker';

  Future<void> bootstrap() async {
    final token = await ApiClient.I.readToken();
    if (token == null || token.isEmpty) {
      _loading = false;
      notifyListeners();
      return;
    }
    try {
      _user = await ApiService.me();
    } catch (_) {
      await ApiClient.I.clearToken();
      _user = null;
    }
    _loading = false;
    notifyListeners();
  }

  Future<void> login(String phone, String password) async {
    final res = await ApiService.login(phone, password);
    _user = res.user;
    notifyListeners();
  }

  Future<void> refresh() async {
    try {
      _user = await ApiService.me();
      notifyListeners();
    } catch (_) {}
  }

  Future<void> logout() async {
    await ApiService.logout();
    _user = null;
    notifyListeners();
  }

  void updateUser(UserPublic u) {
    _user = u;
    notifyListeners();
  }
}
