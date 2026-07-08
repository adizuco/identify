import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:provider/provider.dart';
import '../../api/api_service.dart';
import '../../models/models.dart';
import '../../providers/auth_provider.dart';
import '../../theme/app_theme.dart';
import '../../theme/responsive.dart';
import '../../widgets/common.dart';
import '../../l10n/app_l10n.dart';
import 'attendance_screen.dart';
import 'attendance_history_screen.dart';
import 'branches_screen.dart';
import 'fines_screen.dart';
import 'schedule_screen.dart';
import 'notifications_screen.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});
  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  SalarySummary? _salary;
  ScheduleInfo? _schedule;
  List<AttendanceEntry> _recent = [];
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final r = await Future.wait([
        ApiService.mySalary(),
        ApiService.mySchedule(),
        ApiService.myAttendance(limit: 5),
      ]);
      _salary = r[0] as SalarySummary;
      _schedule = r[1] as ScheduleInfo?;
      _recent = r[2] as List<AttendanceEntry>;
    } catch (_) {
      // Ignore — empty UI handles it
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  String _money(double n) => '${NumberFormat('#,###', 'en_US').format(n)} so\'m';

  @override
  Widget build(BuildContext context) {
    final user = context.watch<AuthProvider>().user;
    final firstName = user?.fullName.split(' ').first ?? '...';
    final localeCode = Localizations.localeOf(context).languageCode;
    final today = DateFormat('d MMMM yyyy', localeCode).format(DateTime.now());
    final avatar = user?.avatarUrl ?? user?.photoUrl;

    final r = R.of(context);
    return Scaffold(
      backgroundColor: AppColors.bg,
      body: SafeArea(
        child: RefreshIndicator(
          color: AppColors.primary,
          onRefresh: _load,
          child: ResponsiveContent(
            child: ListView(
            padding: EdgeInsets.fromLTRB(r.hPad, 12, r.hPad, 24),
            children: [
              // Header
              Row(
                children: [
                  Container(
                    width: 48,
                    height: 48,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      color: AppColors.primaryTint,
                      border: Border.all(color: AppColors.primary.withOpacity(0.4), width: 2),
                    ),
                    child: ClipOval(
                      child: avatar != null
                          ? Image.network(avatar, fit: BoxFit.cover, errorBuilder: (_, __, ___) => _avatarFallback(firstName))
                          : _avatarFallback(firstName),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(t(context, 'welcome_back'),
                            style: const TextStyle(color: AppColors.textMuted, fontSize: 12, fontWeight: FontWeight.w500)),
                        const SizedBox(height: 2),
                        Text(
                          'Salom, $firstName',
                          style: const TextStyle(color: AppColors.text, fontSize: 18, fontWeight: FontWeight.w800),
                          overflow: TextOverflow.ellipsis,
                        ),
                      ],
                    ),
                  ),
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
              const SizedBox(height: 6),
              Padding(
                padding: const EdgeInsets.only(left: 60),
                child: Text(today, style: const TextStyle(color: AppColors.textMuted, fontSize: 13)),
              ),
              const SizedBox(height: 20),

              // Big check-in card
              _checkinCard(),
              const SizedBox(height: 20),

              if (_loading)
                const Padding(padding: EdgeInsets.symmetric(vertical: 24), child: LoadingView())
              else if (_salary != null) ...[
                Text(t(context, 'todays_overview'),
                    style: const TextStyle(color: AppColors.textMuted, fontSize: 11, fontWeight: FontWeight.w700, letterSpacing: 1.2)),
                const SizedBox(height: 14),
                Row(
                  children: [
                    Expanded(child: StatTile(label: 'Asosiy ish haqi', value: _money(_salary!.baseSalary), icon: Icons.payments_outlined, color: AppColors.primary)),
                    const SizedBox(width: 12),
                    Expanded(child: StatTile(label: 'Qolgan', value: _money(_salary!.remaining), icon: Icons.account_balance_wallet_outlined, color: AppColors.warning)),
                  ],
                ),
                const SizedBox(height: 12),
                Row(
                  children: [
                    Expanded(child: StatTile(label: 'Bonuslar', value: _money(_salary!.bonuses), icon: Icons.card_giftcard_outlined, color: AppColors.success)),
                    const SizedBox(width: 12),
                    Expanded(child: StatTile(label: 'Jarimalar', value: _money(_salary!.fines), icon: Icons.block_outlined, color: AppColors.danger)),
                  ],
                ),
                const SizedBox(height: 20),
              ],

              if (_schedule != null && (_schedule!.startTime != null)) ...[
                SectionCard(
                  child: Row(
                    children: [
                      Container(
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(
                          color: AppColors.successSoft,
                          borderRadius: BorderRadius.circular(12),
                        ),
                        child: const Icon(Icons.schedule, color: AppColors.success),
                      ),
                      const SizedBox(width: 14),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Text('Bugungi jadval', style: TextStyle(color: AppColors.textMuted, fontSize: 12)),
                            const SizedBox(height: 4),
                            Text(
                              '${(_schedule!.startTime ?? '').substring(0, 5)} — ${(_schedule!.endTime ?? '').substring(0, 5)}',
                              style: const TextStyle(color: AppColors.text, fontSize: 18, fontWeight: FontWeight.w700),
                            ),
                          ],
                        ),
                      ),
                      TextButton(
                        onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const ScheduleScreen())),
                        child: const Text('Batafsil →'),
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 18),
              ],

              Text(t(context, 'quick_actions'),
                  style: const TextStyle(color: AppColors.textMuted, fontSize: 11, fontWeight: FontWeight.w700, letterSpacing: 1.2)),
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(child: _quickLink(Icons.history, 'Tarix', () => Navigator.push(context, MaterialPageRoute(builder: (_) => const AttendanceHistoryScreen())))),
                  const SizedBox(width: 10),
                  Expanded(child: _quickLink(Icons.block, 'Jarimalarim', () => Navigator.push(context, MaterialPageRoute(builder: (_) => const FinesScreen())))),
                  const SizedBox(width: 10),
                  Expanded(child: _quickLink(Icons.business, 'Filiallar', () => Navigator.push(context, MaterialPageRoute(builder: (_) => const BranchesScreen())))),
                ],
              ),
              const SizedBox(height: 24),

              if (_recent.isNotEmpty) ...[
                Text(t(context, 'recent_activity'),
                    style: const TextStyle(color: AppColors.textMuted, fontSize: 11, fontWeight: FontWeight.w700, letterSpacing: 1.2)),
                const SizedBox(height: 8),
                SectionCard(
                  padding: EdgeInsets.zero,
                  child: Column(
                    children: [
                      for (var i = 0; i < _recent.length; i++) ...[
                        if (i > 0) const Divider(height: 1, color: AppColors.divider, indent: 56),
                        Builder(builder: (_) {
                          final e = _recent[i];
                          final dt = e.time.toLocal();
                          final time = DateFormat('d MMM, HH:mm').format(dt);
                          final isIn = e.type == 'in';
                          return ListTile(
                            leading: Container(
                              padding: const EdgeInsets.all(8),
                              decoration: BoxDecoration(
                                color: (isIn ? AppColors.successSoft : AppColors.dangerSoft),
                                borderRadius: BorderRadius.circular(10),
                              ),
                              child: Icon(
                                isIn ? Icons.arrow_downward : Icons.arrow_upward,
                                color: isIn ? AppColors.success : AppColors.danger,
                                size: 18,
                              ),
                            ),
                            title: Text(isIn ? 'Keldi' : 'Ketdi',
                                style: const TextStyle(color: AppColors.text, fontWeight: FontWeight.w700)),
                            subtitle: Text(time,
                                style: const TextStyle(color: AppColors.textMuted, fontSize: 12)),
                          );
                        }),
                      ],
                    ],
                  ),
                ),
              ],
            ],
          ),
          ),
        ),
      ),
    );
  }

  Widget _avatarFallback(String name) => Container(
        color: AppColors.primaryTint,
        alignment: Alignment.center,
        child: Text(
          name.isNotEmpty ? name[0].toUpperCase() : '?',
          style: const TextStyle(color: AppColors.primary, fontSize: 20, fontWeight: FontWeight.w700),
        ),
      );

  Widget _checkinCard() {
    return InkWell(
      borderRadius: BorderRadius.circular(20),
      onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const AttendanceScreen())),
      child: Container(
        decoration: BoxDecoration(
          gradient: const LinearGradient(
            colors: [AppColors.primary, AppColors.primarySoft],
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
          ),
          borderRadius: BorderRadius.circular(20),
          boxShadow: [BoxShadow(color: AppColors.primary.withOpacity(0.3), blurRadius: 22, offset: const Offset(0, 10))],
        ),
        padding: const EdgeInsets.all(18),
        child: Row(
          children: [
            Container(
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(color: Colors.white.withOpacity(0.18), borderRadius: BorderRadius.circular(14)),
              child: const Icon(Icons.face_retouching_natural, size: 30, color: Colors.white),
            ),
            const SizedBox(width: 14),
            const Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('Davomatni belgilash', style: TextStyle(color: Colors.white, fontSize: 17, fontWeight: FontWeight.w800)),
                  SizedBox(height: 3),
                  Text('Yuz va joylashuv orqali', style: TextStyle(color: Colors.white70, fontSize: 12)),
                ],
              ),
            ),
            const Icon(Icons.chevron_right, color: Colors.white),
          ],
        ),
      ),
    );
  }

  Widget _quickLink(IconData icon, String label, VoidCallback onTap) {
    return Material(
      color: Colors.white,
      borderRadius: BorderRadius.circular(14),
      child: InkWell(
        borderRadius: BorderRadius.circular(14),
        onTap: onTap,
        child: Container(
          padding: const EdgeInsets.symmetric(vertical: 16, horizontal: 10),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(14),
            border: Border.all(color: AppColors.border),
          ),
          child: Column(
            children: [
              Icon(icon, color: AppColors.primary, size: 24),
              const SizedBox(height: 6),
              Text(label, style: const TextStyle(color: AppColors.text, fontSize: 12, fontWeight: FontWeight.w700), textAlign: TextAlign.center),
            ],
          ),
        ),
      ),
    );
  }
}
