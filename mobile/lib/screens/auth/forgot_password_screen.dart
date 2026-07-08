import 'package:flutter/material.dart';
import '../../api/api_client.dart';
import '../../api/api_service.dart';
import '../../l10n/app_l10n.dart';
import '../../theme/app_theme.dart';
import '../../widgets/common.dart';
import 'reset_password_screen.dart';

class ForgotPasswordScreen extends StatefulWidget {
  const ForgotPasswordScreen({super.key});
  @override
  State<ForgotPasswordScreen> createState() => _ForgotPasswordScreenState();
}

class _ForgotPasswordScreenState extends State<ForgotPasswordScreen> {
  final _phoneCtrl = TextEditingController(text: '+998');
  bool _loading = false;

  Future<void> _submit() async {
    final phone = _phoneCtrl.text.trim();
    if (phone.isEmpty) {
      showSnack(context, 'Telefon raqamini kiriting', error: true);
      return;
    }
    setState(() => _loading = true);
    try {
      final r = await ApiService.forgotPassword(phone);
      if (!mounted) return;
      final delivery = (r['delivery'] ?? 'none') as String;
      final msg = r['message'] ?? 'Kod yuborildi';
      if (delivery == 'telegram') {
        showSnack(context, 'Kod Telegram orqali yuborildi');
        Navigator.of(context).push(MaterialPageRoute(
          builder: (_) => ResetPasswordScreen(phone: phone),
        ));
      } else {
        showSnack(context, msg, error: true);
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
      appBar: AppBar(title: Text(t(context, 'title_forgot_password'))),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: AppColors.info.withOpacity(0.1),
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: AppColors.info.withOpacity(0.3)),
                ),
                child: const Row(
                  children: [
                    Icon(Icons.info_outline, color: AppColors.info),
                    SizedBox(width: 12),
                    Expanded(
                      child: Text(
                        'Telefon raqamingizga Telegram orqali 6 xonali kod yuboramiz. Bot bilan oldindan ulanib bo\'lishingiz kerak.',
                        style: TextStyle(color: AppColors.info, fontSize: 13),
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 20),
              TextField(
                controller: _phoneCtrl,
                keyboardType: TextInputType.phone,
                style: const TextStyle(color: AppColors.text),
                decoration: const InputDecoration(
                  labelText: 'Telefon raqam',
                  prefixIcon: Icon(Icons.phone, color: AppColors.muted),
                ),
              ),
              const SizedBox(height: 20),
              PrimaryButton(label: 'Kod yuborish', onPressed: _submit, loading: _loading, icon: Icons.send),
            ],
          ),
        ),
      ),
    );
  }
}
