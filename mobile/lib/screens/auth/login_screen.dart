import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../api/api_client.dart';
import '../../l10n/app_l10n.dart';
import '../../providers/auth_provider.dart';
import '../../theme/app_theme.dart';
import '../../widgets/common.dart';
import '../main/admin_shell.dart';
import '../main/app_shell.dart';
import '../main/face_enrollment_screen.dart';
import 'forgot_password_screen.dart';

class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});
  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _phoneCtrl = TextEditingController(text: '+998');
  final _passCtrl = TextEditingController();
  bool _loading = false;
  bool _obscure = true;

  @override
  void dispose() {
    _phoneCtrl.dispose();
    _passCtrl.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (_phoneCtrl.text.trim().isEmpty || _passCtrl.text.isEmpty) {
      showSnack(context, t(context, 'phone_password_required'), error: true);
      return;
    }
    setState(() => _loading = true);
    try {
      final auth = context.read<AuthProvider>();
      await auth.login(_phoneCtrl.text.trim(), _passCtrl.text);
      if (!mounted) return;
      final u = auth.user!;
      if (auth.isAdmin) {
        Navigator.of(context).pushReplacement(MaterialPageRoute(builder: (_) => const AdminShell()));
      } else if (auth.isWorker && !u.faceEnrolled) {
        Navigator.of(context).pushReplacement(
          MaterialPageRoute(builder: (_) => const FaceEnrollmentScreen(firstTime: true)),
        );
      } else {
        Navigator.of(context).pushReplacement(MaterialPageRoute(builder: (_) => const AppShell()));
      }
    } catch (e) {
      if (!mounted) return;
      showSnack(context, ApiClient.I.errorMessage(e), error: true);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 32),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Container(
                  alignment: Alignment.center,
                  child: Container(
                    padding: const EdgeInsets.all(16),
                    decoration: BoxDecoration(
                      color: AppColors.indigo.withOpacity(0.15),
                      shape: BoxShape.circle,
                    ),
                    child: const Icon(Icons.face_retouching_natural, size: 44, color: AppColors.indigoSoft),
                  ),
                ),
                const SizedBox(height: 24),
                const Center(
                  child: Text('FaceID HRD',
                      style: TextStyle(fontSize: 26, fontWeight: FontWeight.w800, color: AppColors.text)),
                ),
                const SizedBox(height: 8),
                Center(
                  child: Text(t(context, 'login_subtitle'),
                      style: const TextStyle(color: AppColors.textMuted, fontSize: 14), textAlign: TextAlign.center),
                ),
                const SizedBox(height: 32),
                TextField(
                  controller: _phoneCtrl,
                  keyboardType: TextInputType.phone,
                  style: const TextStyle(color: AppColors.text),
                  decoration: InputDecoration(
                    labelText: t(context, 'phone_number'),
                    hintText: '+998 90 123 45 67',
                    prefixIcon: const Icon(Icons.phone, color: AppColors.textMuted),
                  ),
                ),
                const SizedBox(height: 14),
                TextField(
                  controller: _passCtrl,
                  obscureText: _obscure,
                  style: const TextStyle(color: AppColors.text),
                  decoration: InputDecoration(
                    labelText: t(context, 'password'),
                    prefixIcon: const Icon(Icons.lock_outline, color: AppColors.textMuted),
                    suffixIcon: IconButton(
                      icon: Icon(_obscure ? Icons.visibility_off : Icons.visibility, color: AppColors.textMuted),
                      onPressed: () => setState(() => _obscure = !_obscure),
                    ),
                  ),
                  onSubmitted: (_) => _submit(),
                ),
                const SizedBox(height: 8),
                Align(
                  alignment: Alignment.centerRight,
                  child: TextButton(
                    onPressed: () => Navigator.of(context).push(
                      MaterialPageRoute(builder: (_) => const ForgotPasswordScreen()),
                    ),
                    child: Text(t(context, 'forgot_password')),
                  ),
                ),
                const SizedBox(height: 8),
                PrimaryButton(label: t(context, 'login_btn'), onPressed: _submit, loading: _loading, icon: Icons.login),
                const SizedBox(height: 24),
                const Center(
                  child: Text(
                    '© Identify HRD',
                    style: TextStyle(color: AppColors.muted, fontSize: 12),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
