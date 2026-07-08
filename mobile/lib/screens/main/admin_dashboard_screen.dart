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
import 'admin_attendance_screen.dart';
import 'admin_workers_screen.dart';
import 'admin_live_map_screen.dart';
import 'admin_payments_screen.dart';
import 'admin_branches_screen.dart';
import 'admin_requests_screen.dart';
import 'attendance_history_screen.dart';
import 'notifications_screen.dart';

class AdminDashboardScreen extends StatefulWidget {
  const AdminDashboardScreen({super.key});
  @override
  State<AdminDashboardScreen> createState() => _AdminDashboardScreenState();
}

class _AdminDashboardScreenState extends State<AdminDashboardScreen> {
  DashboardStats? _stats;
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
        ApiService.adminDashboard(),
        ApiService.myAttendance(limit: 5),
      ]);
      _stats = r[0] as DashboardStats;
      _recent = r[1] as List<AttendanceEntry>;
    } catch (_) {}
    if (mounted) setState(() => _loading = false);
  }

  String _money(double n) => '${NumberFormat('#,###', 'en_US').format(n)} so\'m';

  @override
  Widget build(BuildContext context) {
    final user = context.watch<AuthProvider>().user;
    final roleLabel = user?.role == 'super_admin' ? 'Super Admin' : 'Admin';
    final firstName = user?.fullName.split(' ').first ?? '';
    final avatar = user?.avatarUrl ?? user?.photoUrl;
    final totalWorkers = _stats?.totalWorkers ?? 0;
    final present = _stats?.presentToday ?? 0;
    final absent = _stats?.absentToday ?? 0;
    final onShift = _stats?.onShiftNow ?? 0;
    final late = (totalWorkers - present - absent).clamp(0, 9999);
    final onTimePct = totalWorkers > 0 ? ((present / totalWorkers) * 100).round() : 0;

    final r = R.of(context);
    return Scaffold(
      backgroundColor: AppColors.bg,
      body: RefreshIndicator(
        color: AppColors.primary,
        onRefresh: _load,
        child: ResponsiveContent(
          child: ListView(
          padding: EdgeInsets.fromLTRB(r.hPad, r.vPad, r.hPad, 24),
          children: [
            // Header: avatar + greeting + bell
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
                        firstName.isNotEmpty ? '$firstName, $roleLabel' : roleLabel,
                        style: const TextStyle(color: AppColors.text, fontSize: 18, fontWeight: FontWeight.w800),
                        overflow: TextOverflow.ellipsis,
                      ),
                    ],
                  ),
                ),
                _bellButton(),
              ],
            ),
            const SizedBox(height: 28),

            Text(t(context, 'todays_overview'),
                style: const TextStyle(color: AppColors.textMuted, fontSize: 11, fontWeight: FontWeight.w700, letterSpacing: 1.2)),
            const SizedBox(height: 14),

            if (_loading)
              const Padding(padding: EdgeInsets.symmetric(vertical: 40), child: LoadingView())
            else ...[
              Row(
                children: [
                  Expanded(
                    child: StatTile(
                      label: t(context, 'total_staff'),
                      value: '$totalWorkers',
                      icon: Icons.people_alt_outlined,
                      color: AppColors.primary,
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: StatTile(
                      label: t(context, 'present'),
                      value: '$present',
                      icon: Icons.check_circle_outline,
                      color: AppColors.success,
                      badge: totalWorkers > 0 ? '$onTimePct%' : null,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                    child: StatTile(
                      label: t(context, 'late_today'),
                      value: '$late',
                      icon: Icons.access_time,
                      color: AppColors.warning,
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: StatTile(
                      label: t(context, 'absent'),
                      value: '$absent',
                      icon: Icons.person_off_outlined,
                      color: AppColors.danger,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 28),

              Text(t(context, 'quick_actions'),
                  style: const TextStyle(color: AppColors.textMuted, fontSize: 11, fontWeight: FontWeight.w700, letterSpacing: 1.2)),
              const SizedBox(height: 14),
              SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                child: Row(
                  children: [
                    _primaryAction(
                      icon: Icons.add,
                      label: t(context, 'new_request'),
                      onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const AdminRequestsScreen())),
                    ),
                    const SizedBox(width: 10),
                    _outlineAction(
                      icon: Icons.calendar_today_outlined,
                      label: t(context, 'schedule'),
                      onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const AdminAttendanceScreen())),
                    ),
                    const SizedBox(width: 10),
                    _outlineAction(
                      icon: Icons.bar_chart_outlined,
                      label: t(context, 'reports'),
                      onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const AdminPaymentsScreen())),
                    ),
                    const SizedBox(width: 10),
                    _outlineAction(
                      icon: Icons.map_outlined,
                      label: t(context, 'live_map'),
                      onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const AdminLiveMapScreen())),
                    ),
                    const SizedBox(width: 10),
                    _outlineAction(
                      icon: Icons.business_outlined,
                      label: t(context, 'branches'),
                      onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const AdminBranchesScreen())),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 28),

              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text(t(context, 'recent_activity'),
                      style: const TextStyle(color: AppColors.textMuted, fontSize: 11, fontWeight: FontWeight.w700, letterSpacing: 1.2)),
                  TextButton(
                    onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const AttendanceHistoryScreen())),
                    child: Text(t(context, 'view_all')),
                  ),
                ],
              ),
              const SizedBox(height: 8),
              if (_recent.isEmpty)
                SectionCard(
                  child: Center(
                    child: Padding(
                      padding: const EdgeInsets.symmetric(vertical: 14),
                      child: Text('Hozircha faollik yo\'q',
                          style: const TextStyle(color: AppColors.textMuted)),
                    ),
                  ),
                )
              else
                SectionCard(
                  padding: EdgeInsets.zero,
                  child: Column(
                    children: [
                      for (var i = 0; i < _recent.length; i++) ...[
                        if (i > 0) const Divider(height: 1, color: AppColors.divider, indent: 70),
                        _recentItem(_recent[i], user?.fullName ?? 'Foydalanuvchi'),
                      ],
                    ],
                  ),
                ),

              if (_stats != null && (_stats!.totalFinesMonth > 0 || _stats!.totalBonusesMonth > 0)) ...[
                const SizedBox(height: 24),
                const Text('OYLIK XULOSA',
                    style: TextStyle(color: AppColors.textMuted, fontSize: 11, fontWeight: FontWeight.w700, letterSpacing: 1.2)),
                const SizedBox(height: 14),
                Row(
                  children: [
                    Expanded(child: StatTile(label: 'Jarimalar', value: _money(_stats!.totalFinesMonth), icon: Icons.block, color: AppColors.danger)),
                    const SizedBox(width: 12),
                    Expanded(child: StatTile(label: 'Bonuslar', value: _money(_stats!.totalBonusesMonth), icon: Icons.card_giftcard_outlined, color: AppColors.success)),
                  ],
                ),
              ],

              if (_stats != null && _stats!.pendingRequests > 0) ...[
                const SizedBox(height: 16),
                InkWell(
                  borderRadius: BorderRadius.circular(16),
                  onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const AdminRequestsScreen())),
                  child: Container(
                    padding: const EdgeInsets.all(14),
                    decoration: BoxDecoration(
                      color: AppColors.warningSoft,
                      borderRadius: BorderRadius.circular(16),
                      border: Border.all(color: AppColors.warning.withOpacity(0.3)),
                    ),
                    child: Row(
                      children: [
                        const Icon(Icons.pending_actions, color: AppColors.warning),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Text(
                            '${_stats!.pendingRequests} ta yangi ariza kutmoqda',
                            style: const TextStyle(color: AppColors.text, fontWeight: FontWeight.w600),
                          ),
                        ),
                        const Icon(Icons.chevron_right, color: AppColors.textMuted),
                      ],
                    ),
                  ),
                ),
              ],
            ],
          ],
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

  Widget _bellButton() {
    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        shape: BoxShape.circle,
        border: Border.all(color: AppColors.border),
      ),
      child: IconButton(
        icon: const Icon(Icons.notifications_outlined, color: AppColors.text, size: 22),
        onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const NotificationsScreen())),
      ),
    );
  }

  Widget _primaryAction({required IconData icon, required String label, required VoidCallback onTap}) {
    return InkWell(
      borderRadius: BorderRadius.circular(14),
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 14),
        decoration: BoxDecoration(
          color: AppColors.primary,
          borderRadius: BorderRadius.circular(14),
          boxShadow: [BoxShadow(color: AppColors.primary.withOpacity(0.25), blurRadius: 14, offset: const Offset(0, 6))],
        ),
        child: Row(
          children: [
            Icon(icon, color: Colors.white, size: 18),
            const SizedBox(width: 8),
            Text(label, style: const TextStyle(color: Colors.white, fontWeight: FontWeight.w700, fontSize: 14)),
          ],
        ),
      ),
    );
  }

  Widget _outlineAction({required IconData icon, required String label, required VoidCallback onTap}) {
    return InkWell(
      borderRadius: BorderRadius.circular(14),
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 14),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: AppColors.border),
        ),
        child: Row(
          children: [
            Icon(icon, color: AppColors.primary, size: 18),
            const SizedBox(width: 8),
            Text(label, style: const TextStyle(color: AppColors.primary, fontWeight: FontWeight.w700, fontSize: 14)),
          ],
        ),
      ),
    );
  }

  Widget _recentItem(AttendanceEntry e, String name) {
    final dt = e.time.toLocal();
    final time = DateFormat('HH:mm').format(dt);
    final isIn = e.type == 'in';
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
      child: Row(
        children: [
          Stack(
            children: [
              CircleAvatar(
                radius: 22,
                backgroundColor: AppColors.primaryTint,
                child: Text(
                  name.isNotEmpty ? name[0].toUpperCase() : '?',
                  style: const TextStyle(color: AppColors.primary, fontWeight: FontWeight.w700),
                ),
              ),
              Positioned(
                right: 0,
                bottom: 0,
                child: Container(
                  width: 12,
                  height: 12,
                  decoration: BoxDecoration(
                    color: isIn ? AppColors.success : AppColors.warning,
                    shape: BoxShape.circle,
                    border: Border.all(color: Colors.white, width: 2),
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(name, style: const TextStyle(color: AppColors.text, fontWeight: FontWeight.w600, fontSize: 14)),
                const SizedBox(height: 2),
                Text(isIn ? t(context, 'check_in_face') : t(context, 'check_out'),
                    style: const TextStyle(color: AppColors.textMuted, fontSize: 12)),
              ],
            ),
          ),
          Column(
            crossAxisAlignment: CrossAxisAlignment.end,
            children: [
              Text(time, style: const TextStyle(color: AppColors.text, fontWeight: FontWeight.w700)),
              const SizedBox(height: 2),
              Text(
                isIn ? t(context, 'on_time') : t(context, 'check_out'),
                style: TextStyle(
                  color: isIn ? AppColors.success : AppColors.textMuted,
                  fontSize: 11,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
