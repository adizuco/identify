import 'package:flutter/material.dart';
import '../../api/api_client.dart';
import '../../api/api_service.dart';
import '../../l10n/app_l10n.dart';
import '../../theme/app_theme.dart';
import '../../widgets/common.dart';

class ChangePasswordScreen extends StatefulWidget {
  const ChangePasswordScreen({super.key});
  @override
  State<ChangePasswordScreen> createState() => _ChangePasswordScreenState();
}

class _ChangePasswordScreenState extends State<ChangePasswordScreen> {
  final _currentCtrl = TextEditingController();
  final _newCtrl = TextEditingController();
  final _new2Ctrl = TextEditingController();
  bool _loading = false;

  Future<void> _submit() async {
    if (_currentCtrl.text.isEmpty || _newCtrl.text.isEmpty) {
      showSnack(context, 'Barcha maydonlarni to\'ldiring', error: true);
      return;
    }
    if (_newCtrl.text.length < 4) {
      showSnack(context, 'Yangi parol kamida 4 belgi bo\'lsin', error: true);
      return;
    }
    if (_newCtrl.text != _new2Ctrl.text) {
      showSnack(context, 'Parollar mos kelmadi', error: true);
      return;
    }
    setState(() => _loading = true);
    try {
      await ApiService.changePassword(_currentCtrl.text, _newCtrl.text);
      if (!mounted) return;
      showSnack(context, 'Parol o\'zgartirildi');
      Navigator.pop(context);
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
      appBar: AppBar(title: Text(t(context, 'title_change_password'))),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              TextField(
                controller: _currentCtrl,
                obscureText: true,
                style: const TextStyle(color: AppColors.text),
                decoration: const InputDecoration(labelText: 'Joriy parol', prefixIcon: Icon(Icons.lock_outline, color: AppColors.muted)),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: _newCtrl,
                obscureText: true,
                style: const TextStyle(color: AppColors.text),
                decoration: const InputDecoration(labelText: 'Yangi parol', prefixIcon: Icon(Icons.lock_reset, color: AppColors.muted)),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: _new2Ctrl,
                obscureText: true,
                style: const TextStyle(color: AppColors.text),
                decoration: const InputDecoration(labelText: 'Yangi parolni tasdiqlang', prefixIcon: Icon(Icons.lock_reset, color: AppColors.muted)),
              ),
              const SizedBox(height: 24),
              PrimaryButton(label: 'Saqlash', icon: Icons.check, onPressed: _submit, loading: _loading),
            ],
          ),
        ),
      ),
    );
  }
}
