import 'dart:io';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'package:intl/intl.dart';
import 'package:provider/provider.dart';
import 'package:url_launcher/url_launcher.dart';
import '../../api/api_client.dart';
import '../../api/api_service.dart';
import '../../l10n/app_l10n.dart';
import '../../models/models.dart';
import '../../providers/auth_provider.dart';
import '../../theme/app_theme.dart';
import '../../theme/responsive.dart';
import '../../widgets/common.dart';
import '../auth/login_screen.dart';
import 'change_password_screen.dart';
import 'attendance_history_screen.dart';
import 'salary_screen.dart';
import 'notifications_screen.dart';
import 'help_screen.dart';
import 'language_screen.dart';
import 'face_change_request_screen.dart';

/// Maxfiylik siyosati sahifasi (identify.uz).
const kPrivacyPolicyUrl = 'https://identify.uz/privacy';

class ProfileScreen extends StatefulWidget {
  const ProfileScreen({super.key});
  @override
  State<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends State<ProfileScreen> {
  bool _uploading = false;
  SalarySummary? _salary;

  @override
  void initState() {
    super.initState();
    _loadSalary();
  }

  Future<void> _loadSalary() async {
    try {
      final s = await ApiService.mySalary();
      if (mounted) setState(() => _salary = s);
    } catch (_) {}
  }

  String _money(double n) => '${NumberFormat('#,###', 'en_US').format(n)} so\'m';

  Future<void> _pickAvatar() async {
    final picker = ImagePicker();
    final file = await picker.pickImage(source: ImageSource.gallery, imageQuality: 70, maxWidth: 1024);
    if (file == null) return;
    setState(() => _uploading = true);
    try {
      await ApiService.uploadAvatar(File(file.path));
      await context.read<AuthProvider>().refresh();
      if (!mounted) return;
      showSnack(context, t(context, 'success'));
    } catch (e) {
      if (!mounted) return;
      showSnack(context, ApiClient.I.errorMessage(e), error: true);
    } finally {
      if (mounted) setState(() => _uploading = false);
    }
  }

  Future<void> _requestFaceChange() async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (_) => AlertDialog(
        title: Text(t(context, 'request_face_change')),
        content: Text(t(context, 'request_face_change_hint')),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context, false), child: Text(t(context, 'cancel'))),
          TextButton(onPressed: () => Navigator.pop(context, true), child: Text(t(context, 'continue_btn'))),
        ],
      ),
    );
    if (ok != true || !mounted) return;
    // Yangi rasmni olish uchun kamera ekraniga o'tamiz; ariza shu yerda yuboriladi.
    final sent = await Navigator.of(context).push<bool>(
      MaterialPageRoute(builder: (_) => const FaceChangeRequestScreen()),
    );
    if (sent == true && mounted) {
      showSnack(context, t(context, 'face_request_sent'));
    }
  }

  Future<void> _openPrivacyPolicy() async {
    final uri = Uri.parse(kPrivacyPolicyUrl);
    final ok = await launchUrl(uri, mode: LaunchMode.externalApplication);
    if (!ok && mounted) showSnack(context, t(context, 'error'), error: true);
  }

  Future<void> _logout() async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (_) => AlertDialog(
        title: Text(t(context, 'confirm_logout')),
        content: Text(t(context, 'logout_question')),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context, false), child: Text(t(context, 'cancel'))),
          TextButton(onPressed: () => Navigator.pop(context, true), child: Text(t(context, 'logout'))),
        ],
      ),
    );
    if (ok != true) return;
    await context.read<AuthProvider>().logout();
    if (!mounted) return;
    Navigator.of(context).pushAndRemoveUntil(
      MaterialPageRoute(builder: (_) => const LoginScreen()),
      (r) => false,
    );
  }

  @override
  Widget build(BuildContext context) {
    final user = context.watch<AuthProvider>().user;
    if (user == null) return const Scaffold(body: LoadingView());

    final avatar = user.avatarUrl ?? user.photoUrl;
    final r = R.of(context);

    return Scaffold(
      backgroundColor: AppColors.bg,
      body: SafeArea(
        child: ResponsiveContent(
          child: ListView(
          padding: EdgeInsets.fromLTRB(r.hPad, 8, r.hPad, 24),
          children: [
            // Top bar
            Row(
              children: [
                Text(t(context, 'profile'),
                    style: const TextStyle(color: AppColors.text, fontSize: 22, fontWeight: FontWeight.w800)),
                const Spacer(),
                Container(
                  decoration: BoxDecoration(
                    color: Colors.white,
                    shape: BoxShape.circle,
                    border: Border.all(color: AppColors.border),
                  ),
                  child: IconButton(
                    icon: const Icon(Icons.notifications_outlined, color: AppColors.text, size: 22),
                    onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const NotificationsScreen())),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 16),

            // Big profile card
            Container(
              padding: const EdgeInsets.fromLTRB(16, 22, 16, 22),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(20),
                border: Border.all(color: AppColors.border),
                boxShadow: const [BoxShadow(color: Color(0x080F172A), blurRadius: 14, offset: Offset(0, 4))],
              ),
              child: Column(
                children: [
                  Stack(
                    children: [
                      Container(
                        width: 96,
                        height: 96,
                        decoration: BoxDecoration(
                          shape: BoxShape.circle,
                          color: AppColors.primaryTint,
                          border: Border.all(color: AppColors.primary, width: 3),
                        ),
                        child: ClipOval(
                          child: avatar != null
                              ? Image.network('$avatar?t=${DateTime.now().millisecondsSinceEpoch}',
                                  fit: BoxFit.cover, errorBuilder: (_, __, ___) => _avatarTxt(user.fullName, 38))
                              : _avatarTxt(user.fullName, 38),
                        ),
                      ),
                      if (user.faceEnrolled)
                        Positioned(
                          right: 0,
                          bottom: 4,
                          child: Container(
                            width: 28,
                            height: 28,
                            decoration: BoxDecoration(
                              color: AppColors.success,
                              shape: BoxShape.circle,
                              border: Border.all(color: Colors.white, width: 3),
                            ),
                            child: const Icon(Icons.check, color: Colors.white, size: 16),
                          ),
                        ),
                      Positioned(
                        right: -2,
                        top: -2,
                        child: GestureDetector(
                          onTap: _uploading ? null : _pickAvatar,
                          child: Container(
                            padding: const EdgeInsets.all(6),
                            decoration: BoxDecoration(
                              color: AppColors.primary,
                              shape: BoxShape.circle,
                              border: Border.all(color: Colors.white, width: 2),
                            ),
                            child: _uploading
                                ? const SizedBox(
                                    width: 12, height: 12,
                                    child: CircularProgressIndicator(color: Colors.white, strokeWidth: 2),
                                  )
                                : const Icon(Icons.camera_alt, color: Colors.white, size: 12),
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 14),
                  Text(user.fullName,
                      style: const TextStyle(color: AppColors.text, fontSize: 22, fontWeight: FontWeight.w800)),
                  const SizedBox(height: 4),
                  Text(user.phoneNumber,
                      style: const TextStyle(color: AppColors.textMuted, fontSize: 14)),
                  const SizedBox(height: 12),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 5),
                        decoration: BoxDecoration(
                          color: const Color(0xFFF1F5F9),
                          borderRadius: BorderRadius.circular(999),
                        ),
                        child: Text(t(context, 'not_on_shift'),
                            style: const TextStyle(color: AppColors.textMuted, fontSize: 12, fontWeight: FontWeight.w600)),
                      ),
                      const SizedBox(width: 8),
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 5),
                        decoration: BoxDecoration(
                          color: user.faceEnrolled ? AppColors.successSoft : AppColors.warningSoft,
                          borderRadius: BorderRadius.circular(999),
                        ),
                        child: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Icon(
                              user.faceEnrolled ? Icons.check_circle : Icons.warning_amber,
                              size: 12,
                              color: user.faceEnrolled ? AppColors.success : AppColors.warning,
                            ),
                            const SizedBox(width: 4),
                            Text(user.faceEnrolled ? t(context, 'face_short') : t(context, 'face_missing'),
                                style: TextStyle(
                                  color: user.faceEnrolled ? AppColors.success : AppColors.warning,
                                  fontSize: 12,
                                  fontWeight: FontWeight.w700,
                                )),
                          ],
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
            const SizedBox(height: 14),

            // Maosh banner
            InkWell(
              borderRadius: BorderRadius.circular(16),
              onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const SalaryScreen())),
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 16),
                decoration: BoxDecoration(
                  color: AppColors.primary,
                  borderRadius: BorderRadius.circular(16),
                  boxShadow: [BoxShadow(color: AppColors.primary.withOpacity(0.25), blurRadius: 14, offset: const Offset(0, 6))],
                ),
                child: Row(
                  children: [
                    Container(
                      padding: const EdgeInsets.all(8),
                      decoration: BoxDecoration(
                        color: Colors.white.withOpacity(0.18),
                        borderRadius: BorderRadius.circular(10),
                      ),
                      child: const Icon(Icons.receipt_long, color: Colors.white, size: 20),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Text(
                        '${t(context, 'salary_label')}: ${_money(_salary?.total ?? 0)}',
                        style: const TextStyle(color: Colors.white, fontSize: 16, fontWeight: FontWeight.w800),
                      ),
                    ),
                    const Icon(Icons.chevron_right, color: Colors.white),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 24),

            // Face ID — request from admin
            Text(t(context, 'face_id_settings'),
                style: const TextStyle(color: AppColors.text, fontSize: 17, fontWeight: FontWeight.w800)),
            const SizedBox(height: 10),
            InkWell(
              borderRadius: BorderRadius.circular(16),
              onTap: _requestFaceChange,
              child: Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(16),
                  border: Border.all(color: AppColors.border),
                ),
                child: Row(
                  children: [
                    Container(
                      padding: const EdgeInsets.all(10),
                      decoration: BoxDecoration(color: AppColors.primaryTint, borderRadius: BorderRadius.circular(12)),
                      child: const Icon(Icons.face_retouching_natural, color: AppColors.primary, size: 22),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(t(context, 'request_face_change'),
                              style: const TextStyle(color: AppColors.text, fontWeight: FontWeight.w700, fontSize: 15)),
                          const SizedBox(height: 2),
                          Text(t(context, 'request_face_change_hint'),
                              style: const TextStyle(color: AppColors.textMuted, fontSize: 12)),
                        ],
                      ),
                    ),
                    const Icon(Icons.chevron_right, color: AppColors.textSubtle),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 22),

            // Menu list
            Container(
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(16),
                border: Border.all(color: AppColors.border),
              ),
              child: Column(
                children: [
                  _menuRow(
                    icon: Icons.shield_outlined,
                    iconColor: AppColors.primary,
                    iconBg: AppColors.primaryTint,
                    title: t(context, 'security_pin'),
                    onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const ChangePasswordScreen())),
                  ),
                  const Divider(height: 1, color: AppColors.divider, indent: 60),
                  _menuRow(
                    icon: Icons.history,
                    iconColor: AppColors.info,
                    iconBg: AppColors.infoSoft,
                    title: t(context, 'attendance_history'),
                    onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const AttendanceHistoryScreen())),
                  ),
                  const Divider(height: 1, color: AppColors.divider, indent: 60),
                  _menuRow(
                    icon: Icons.language,
                    iconColor: AppColors.success,
                    iconBg: AppColors.successSoft,
                    title: t(context, 'language'),
                    trailing: _langTag(context),
                    onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const LanguageScreen())),
                  ),
                  const Divider(height: 1, color: AppColors.divider, indent: 60),
                  _menuRow(
                    icon: Icons.help_outline,
                    iconColor: AppColors.warning,
                    iconBg: AppColors.warningSoft,
                    title: t(context, 'help_support'),
                    onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const HelpScreen())),
                  ),
                  const Divider(height: 1, color: AppColors.divider, indent: 60),
                  _menuRow(
                    icon: Icons.privacy_tip_outlined,
                    iconColor: AppColors.info,
                    iconBg: AppColors.infoSoft,
                    title: t(context, 'privacy_policy'),
                    onTap: _openPrivacyPolicy,
                  ),
                  const Divider(height: 1, color: AppColors.divider, indent: 60),
                  _menuRow(
                    icon: Icons.logout,
                    iconColor: AppColors.danger,
                    iconBg: AppColors.dangerSoft,
                    title: t(context, 'logout'),
                    titleColor: AppColors.danger,
                    onTap: _logout,
                    showChevron: false,
                  ),
                ],
              ),
            ),
            const SizedBox(height: 24),
            const Center(
              child: Text('FaceID HRD • v1.2.0',
                  style: TextStyle(color: AppColors.textMuted, fontSize: 12)),
            ),
          ],
        ),
        ),
      ),
    );
  }

  Widget _avatarTxt(String name, double size) => Container(
        color: AppColors.primaryTint,
        alignment: Alignment.center,
        child: Text(
          name.isNotEmpty ? name[0].toUpperCase() : '?',
          style: TextStyle(color: AppColors.primary, fontSize: size, fontWeight: FontWeight.w800),
        ),
      );

  Widget _langTag(BuildContext context) {
    final code = Localizations.localeOf(context).languageCode;
    final label = code == 'ru' ? 'RU' : (code == 'en' ? 'EN' : 'UZ');
    return Padding(
      padding: const EdgeInsets.only(right: 6),
      child: Text(label,
          style: const TextStyle(color: AppColors.textMuted, fontSize: 12, fontWeight: FontWeight.w700)),
    );
  }

  Widget _menuRow({
    required IconData icon,
    required Color iconColor,
    required Color iconBg,
    required String title,
    Color? titleColor,
    Widget? trailing,
    required VoidCallback onTap,
    bool showChevron = true,
  }) {
    return InkWell(
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
        child: Row(
          children: [
            Container(
              padding: const EdgeInsets.all(8),
              decoration: BoxDecoration(color: iconBg, borderRadius: BorderRadius.circular(10)),
              child: Icon(icon, color: iconColor, size: 20),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Text(title,
                  style: TextStyle(color: titleColor ?? AppColors.text, fontWeight: FontWeight.w600, fontSize: 15)),
            ),
            if (trailing != null) trailing,
            if (showChevron) const Icon(Icons.chevron_right, color: AppColors.textSubtle),
          ],
        ),
      ),
    );
  }
}
