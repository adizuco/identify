import 'package:flutter/material.dart';
import '../../api/api_client.dart';
import '../../api/api_service.dart';
import '../../l10n/app_l10n.dart';
import '../../theme/app_theme.dart';
import '../../widgets/common.dart';
import 'login_screen.dart';

class ResetPasswordScreen extends StatefulWidget {
  final String phone;
  const ResetPasswordScreen({super.key, required this.phone});

  @override
  State<ResetPasswordScreen> createState() => _ResetPasswordScreenState();
}

class _ResetPasswordScreenState extends State<ResetPasswordScreen> {
  final _codeCtrl = TextEditingController();
  final _passCtrl = TextEditingController();
  final _pass2Ctrl = TextEditingController();
  bool _loading = false;

  Future<void> _submit() async {
    if (_codeCtrl.text.trim().length < 4) {
      showSnack(context, 'Kodni to\'liq kiriting', error: true);
      return;
    }
    if (_passCtrl.text.length < 4) {
      showSnack(context, 'Parol kamida 4 belgi bo\'lsin', error: true);
      return;
    }
    if (_passCtrl.text != _pass2Ctrl.text) {
      showSnack(context, 'Parollar mos kelmadi', error: true);
      return;
    }
    setState(() => _loading = true);
    try {
      await ApiService.resetPassword(widget.phone, _codeCtrl.text.trim(), _passCtrl.text);
      if (!mounted) return;
      showSnack(context, 'Parol tiklandi. Endi kiring.');
      Navigator.of(context).pushAndRemoveUntil(
        MaterialPageRoute(builder: (_) => const LoginScreen()),
        (r) => false,
      );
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
      appBar: AppBar(title: Text(t(context, 'title_reset_password'))),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text('${widget.phone} raqamiga yuborilgan kodni kiriting',
                  style: const TextStyle(color: AppColors.muted)),
              const SizedBox(height: 20),
              TextField(
                controller: _codeCtrl,
                keyboardType: TextInputType.number,
                maxLength: 6,
                textAlign: TextAlign.center,
                style: const TextStyle(color: AppColors.text, fontSize: 22, letterSpacing: 8, fontWeight: FontWeight.w700),
                decoration: const InputDecoration(
                  counterText: '',
                  hintText: '••••••',
                  hintStyle: TextStyle(letterSpacing: 8, fontSize: 22),
                ),
              ),
              const SizedBox(height: 14),
              TextField(
                controller: _passCtrl,
                obscureText: true,
                style: const TextStyle(color: AppColors.text),
                decoration: const InputDecoration(
                  labelText: 'Yangi parol',
                  prefixIcon: Icon(Icons.lock_outline, color: AppColors.muted),
                ),
              ),
              const SizedBox(height: 14),
              TextField(
                controller: _pass2Ctrl,
                obscureText: true,
                style: const TextStyle(color: AppColors.text),
                decoration: const InputDecoration(
                  labelText: 'Parolni tasdiqlang',
                  prefixIcon: Icon(Icons.lock_outline, color: AppColors.muted),
                ),
              ),
              const SizedBox(height: 24),
              PrimaryButton(label: 'Parolni o\'zgartirish', onPressed: _submit, loading: _loading, icon: Icons.check),
            ],
          ),
        ),
      ),
    );
  }
}
