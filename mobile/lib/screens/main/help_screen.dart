import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';
import '../../api/api_service.dart';
import '../../l10n/app_l10n.dart';
import '../../providers/auth_provider.dart';
import '../../theme/app_theme.dart';
import '../../widgets/common.dart';
import 'profile_screen.dart' show kPrivacyPolicyUrl;

class HelpScreen extends StatefulWidget {
  const HelpScreen({super.key});
  @override
  State<HelpScreen> createState() => _HelpScreenState();
}

class _HelpScreenState extends State<HelpScreen> {
  final _msgCtrl = TextEditingController();
  bool _sending = false;
  bool _deleting = false;

  Future<void> _sendToAdmin() async {
    final text = _msgCtrl.text.trim();
    if (text.isEmpty) return;
    setState(() => _sending = true);
    try {
      await ApiService.createRequest(
        description: text,
        requestDate: DateTime.now().toIso8601String().substring(0, 10),
      );
      if (!mounted) return;
      _msgCtrl.clear();
      showSnack(context, t(context, 'face_request_sent'));
    } catch (_) {
      if (!mounted) return;
      showSnack(context, t(context, 'error'), error: true);
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  Future<void> _requestAccountDeletion() async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (_) => AlertDialog(
        title: Text(t(context, 'account_deletion_title')),
        content: Text(t(context, 'account_deletion_confirm')),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context, false), child: Text(t(context, 'cancel'))),
          TextButton(onPressed: () => Navigator.pop(context, true), child: Text(t(context, 'send'))),
        ],
      ),
    );
    if (ok != true) return;
    setState(() => _deleting = true);
    try {
      await ApiService.createRequest(
        description: '[ACCOUNT DELETION REQUEST] ${t(context, 'account_deletion_title')}',
        requestDate: DateTime.now().toIso8601String().substring(0, 10),
      );
      if (!mounted) return;
      showSnack(context, t(context, 'account_deletion_sent'));
    } catch (_) {
      if (!mounted) return;
      showSnack(context, t(context, 'error'), error: true);
    } finally {
      if (mounted) setState(() => _deleting = false);
    }
  }

  Future<void> _openPrivacy() async {
    final ok = await launchUrl(Uri.parse(kPrivacyPolicyUrl), mode: LaunchMode.externalApplication);
    if (!ok && mounted) showSnack(context, t(context, 'error'), error: true);
  }

  @override
  Widget build(BuildContext context) {
    final user = context.watch<AuthProvider>().user;

    return Scaffold(
      backgroundColor: AppColors.bg,
      appBar: AppBar(title: Text(t(context, 'help_title'))),
      body: ListView(
        padding: const EdgeInsets.all(20),
        children: [
          // Contact admin card
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: AppColors.border),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Container(
                      padding: const EdgeInsets.all(10),
                      decoration: BoxDecoration(
                        color: AppColors.primaryTint,
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: const Icon(Icons.support_agent, color: AppColors.primary),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(t(context, 'help_contact_admin'),
                              style: const TextStyle(color: AppColors.text, fontSize: 16, fontWeight: FontWeight.w700)),
                          const SizedBox(height: 2),
                          Text(t(context, 'help_contact_admin_sub'),
                              style: const TextStyle(color: AppColors.textMuted, fontSize: 12)),
                        ],
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 14),
                TextField(
                  controller: _msgCtrl,
                  maxLines: 4,
                  decoration: InputDecoration(
                    hintText: user?.companyName != null
                        ? 'Savol yoki muammoni yozing...'
                        : 'Savol yoki muammoni yozing...',
                  ),
                ),
                const SizedBox(height: 14),
                PrimaryButton(
                  label: t(context, 'send'),
                  icon: Icons.send,
                  onPressed: _sendToAdmin,
                  loading: _sending,
                ),
              ],
            ),
          ),
          const SizedBox(height: 22),

          // FAQ
          Text(t(context, 'help_faq'),
              style: const TextStyle(color: AppColors.text, fontSize: 16, fontWeight: FontWeight.w800)),
          const SizedBox(height: 10),
          _faqTile(t(context, 'help_q1'), t(context, 'help_a1')),
          const SizedBox(height: 8),
          _faqTile(t(context, 'help_q2'), t(context, 'help_a2')),
          const SizedBox(height: 8),
          _faqTile(t(context, 'help_q3'), t(context, 'help_a3')),
          const SizedBox(height: 8),
          _faqTile(t(context, 'account_deletion_q'), t(context, 'account_deletion_a')),
          const SizedBox(height: 22),

          // Akkauntni o'chirish — admin'ga so'rov yuborish
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: AppColors.dangerSoft,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: AppColors.danger.withOpacity(0.25)),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    const Icon(Icons.delete_outline, color: AppColors.danger, size: 20),
                    const SizedBox(width: 8),
                    Expanded(
                      child: Text(t(context, 'account_deletion_title'),
                          style: const TextStyle(color: AppColors.text, fontSize: 15, fontWeight: FontWeight.w700)),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                Text(t(context, 'account_deletion_a'),
                    style: const TextStyle(color: AppColors.textMuted, fontSize: 13, height: 1.4)),
                const SizedBox(height: 12),
                SizedBox(
                  width: double.infinity,
                  child: OutlinedButton.icon(
                    style: OutlinedButton.styleFrom(
                      foregroundColor: AppColors.danger,
                      side: const BorderSide(color: AppColors.danger),
                      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                      padding: const EdgeInsets.symmetric(vertical: 12),
                    ),
                    icon: _deleting
                        ? const SizedBox(width: 16, height: 16, child: CircularProgressIndicator(strokeWidth: 2, color: AppColors.danger))
                        : const Icon(Icons.send, size: 16),
                    onPressed: _deleting ? null : _requestAccountDeletion,
                    label: Text(t(context, 'request_account_deletion')),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),

          // Maxfiylik siyosati
          InkWell(
            borderRadius: BorderRadius.circular(14),
            onTap: _openPrivacy,
            child: Container(
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: AppColors.border),
              ),
              child: Row(
                children: [
                  const Icon(Icons.privacy_tip_outlined, color: AppColors.info, size: 20),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Text(t(context, 'privacy_policy'),
                        style: const TextStyle(color: AppColors.text, fontSize: 14, fontWeight: FontWeight.w600)),
                  ),
                  const Icon(Icons.open_in_new, color: AppColors.textMuted, size: 18),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _faqTile(String q, String a) {
    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: AppColors.border),
      ),
      child: Theme(
        data: Theme.of(context).copyWith(dividerColor: Colors.transparent),
        child: ExpansionTile(
          tilePadding: const EdgeInsets.symmetric(horizontal: 16),
          childrenPadding: const EdgeInsets.fromLTRB(16, 0, 16, 14),
          shape: const RoundedRectangleBorder(side: BorderSide(color: Colors.transparent)),
          collapsedShape: const RoundedRectangleBorder(side: BorderSide(color: Colors.transparent)),
          iconColor: AppColors.primary,
          collapsedIconColor: AppColors.textMuted,
          title: Text(q,
              style: const TextStyle(color: AppColors.text, fontSize: 14, fontWeight: FontWeight.w700)),
          children: [
            Align(
              alignment: Alignment.centerLeft,
              child: Text(a,
                  style: const TextStyle(color: AppColors.textMuted, fontSize: 13, height: 1.4)),
            ),
          ],
        ),
      ),
    );
  }
}
