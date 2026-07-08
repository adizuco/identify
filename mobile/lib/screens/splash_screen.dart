import 'dart:io' show Platform;
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../api/api_service.dart';
import '../providers/auth_provider.dart';
import '../theme/app_theme.dart';
import 'auth/login_screen.dart';
import 'main/app_shell.dart';
import 'main/admin_shell.dart';
import 'main/face_enrollment_screen.dart';

const String kAppVersion = '1.0.0';

class SplashScreen extends StatefulWidget {
  const SplashScreen({super.key});

  @override
  State<SplashScreen> createState() => _SplashScreenState();
}

class _SplashScreenState extends State<SplashScreen> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _boot());
  }

  Future<void> _boot() async {
    final auth = context.read<AuthProvider>();

    try {
      final platform = Platform.isIOS ? 'ios' : 'android';
      final info = await ApiService.getAppVersion(platform);
      if (info.forceUpdate && _isOlder(kAppVersion, info.minVersion)) {
        if (!mounted) return;
        await _showForceUpdate(info.message ?? 'Iltimos, ilovani yangilang.', info.updateUrl);
        return;
      }
    } catch (_) {}

    await auth.bootstrap();
    if (!mounted) return;

    if (!auth.isAuthenticated) {
      Navigator.of(context).pushReplacement(MaterialPageRoute(builder: (_) => const LoginScreen()));
      return;
    }

    final u = auth.user!;
    if (auth.isAdmin) {
      Navigator.of(context).pushReplacement(MaterialPageRoute(builder: (_) => const AdminShell()));
    } else if (auth.isWorker) {
      if (!u.faceEnrolled) {
        Navigator.of(context).pushReplacement(MaterialPageRoute(builder: (_) => const FaceEnrollmentScreen(firstTime: true)));
      } else {
        Navigator.of(context).pushReplacement(MaterialPageRoute(builder: (_) => const AppShell()));
      }
    } else {
      Navigator.of(context).pushReplacement(MaterialPageRoute(builder: (_) => const LoginScreen()));
    }
  }

  bool _isOlder(String current, String min) {
    int parse(String v) {
      final parts = v.split('.').map(int.tryParse).map((e) => e ?? 0).toList();
      while (parts.length < 3) parts.add(0);
      return parts[0] * 10000 + parts[1] * 100 + parts[2];
    }
    return parse(current) < parse(min);
  }

  Future<void> _showForceUpdate(String message, String? url) async {
    await showDialog(
      context: context,
      barrierDismissible: false,
      builder: (_) => AlertDialog(
        title: const Text('Yangilanish kerak'),
        content: Text(message),
        actions: [
          if (url != null && url.isNotEmpty)
            TextButton(
              onPressed: () {},
              child: const Text('Yangilash'),
            ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return const Scaffold(
      backgroundColor: AppColors.bg,
      body: Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(Icons.face_retouching_natural, size: 72, color: AppColors.primary),
            SizedBox(height: 16),
            Text('FaceID HRD',
                style: TextStyle(color: AppColors.text, fontSize: 24, fontWeight: FontWeight.w800)),
            SizedBox(height: 32),
            CircularProgressIndicator(color: AppColors.primary),
          ],
        ),
      ),
    );
  }
}
