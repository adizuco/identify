import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import 'package:provider/provider.dart';
import '../../api/api_service.dart';
import '../../models/models.dart';
import '../../providers/auth_provider.dart';
import '../../l10n/app_l10n.dart';
import '../../theme/app_theme.dart';
import '../../theme/responsive.dart';
import '../../widgets/common.dart';
import 'notifications_screen.dart';

class SalaryScreen extends StatefulWidget {
  const SalaryScreen({super.key});
  @override
  State<SalaryScreen> createState() => _SalaryScreenState();
}

class _SalaryScreenState extends State<SalaryScreen> {
  SalarySummary? _s;
  List<Payment> _payments = [];
  List<Bonus> _bonuses = [];
  List<FineCharge> _fines = [];
  bool _loading = true;
  int _tab = 0; // 0 = Maosh, 1 = To'lovlar, 2 = Jarimalar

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
        ApiService.myPayments(),
        ApiService.myBonuses(),
        ApiService.myFines(),
      ]);
      _s = r[0] as SalarySummary;
      _payments = r[1] as List<Payment>;
      _bonuses = r[2] as List<Bonus>;
      _fines = r[3] as List<FineCharge>;
    } catch (_) {}
    if (mounted) setState(() => _loading = false);
  }

  String _money(double n) => '${NumberFormat('#,###', 'en_US').format(n)} so\'m';

  @override
  Widget build(BuildContext context) {
    final user = context.watch<AuthProvider>().user;
    final firstName = user?.fullName.split(' ').first ?? '';
    final r = R.of(context);

    return Scaffold(
      backgroundColor: AppColors.bg,
      body: SafeArea(
        child: RefreshIndicator(
          color: AppColors.primary,
          onRefresh: _load,
          child: ResponsiveContent(
            child: _loading
              ? const LoadingView()
              : ListView(
                  padding: EdgeInsets.fromLTRB(r.hPad, 8, r.hPad, 24),
                  children: [
                    // Header
                    Row(
                      children: [
                        Container(
                          width: 40,
                          height: 40,
                          decoration: BoxDecoration(
                            color: AppColors.primaryTint,
                            borderRadius: BorderRadius.circular(12),
                          ),
                          child: const Icon(Icons.badge_outlined, color: AppColors.primary, size: 22),
                        ),
                        const SizedBox(width: 12),
                        Text(t(context, 'attendance_pro'),
                            style: const TextStyle(color: AppColors.text, fontSize: 20, fontWeight: FontWeight.w800)),
                        const Spacer(),
                        Container(
                          decoration: BoxDecoration(
                            color: Colors.white,
                            shape: BoxShape.circle,
                            border: Border.all(color: AppColors.border),
                          ),
                          child: IconButton(
                            icon: const Icon(Icons.notifications_outlined, color: AppColors.primary, size: 22),
                            onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const NotificationsScreen())),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 20),

                    // Profile mini header
                    Column(
                      children: [
                        Stack(
                          children: [
                            CircleAvatar(
                              radius: 38,
                              backgroundColor: AppColors.primaryTint,
                              child: Text(
                                firstName.isNotEmpty ? firstName[0].toUpperCase() : '?',
                                style: const TextStyle(color: AppColors.primary, fontSize: 30, fontWeight: FontWeight.w800),
                              ),
                            ),
                            if (user?.faceEnrolled ?? false)
                              Positioned(
                                bottom: -2,
                                left: 0,
                                right: 0,
                                child: Align(
                                  alignment: Alignment.bottomCenter,
                                  child: Container(
                                    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                                    decoration: BoxDecoration(
                                      color: AppColors.success,
                                      borderRadius: BorderRadius.circular(999),
                                      border: Border.all(color: Colors.white, width: 2),
                                    ),
                                    child: const Row(
                                      mainAxisSize: MainAxisSize.min,
                                      children: [
                                        Icon(Icons.verified, color: Colors.white, size: 11),
                                        SizedBox(width: 3),
                                        Text('Yuz',
                                            style: TextStyle(color: Colors.white, fontSize: 10, fontWeight: FontWeight.w800)),
                                      ],
                                    ),
                                  ),
                                ),
                              ),
                          ],
                        ),
                        const SizedBox(height: 12),
                        Text(user?.fullName ?? '',
                            style: const TextStyle(color: AppColors.text, fontSize: 20, fontWeight: FontWeight.w800)),
                        const SizedBox(height: 2),
                        Text(user?.phoneNumber ?? '',
                            style: const TextStyle(color: AppColors.textMuted, fontSize: 13)),
                        const SizedBox(height: 8),
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 5),
                          decoration: BoxDecoration(
                            color: const Color(0xFFF1F5F9),
                            borderRadius: BorderRadius.circular(999),
                          ),
                          child: Text(t(context, 'not_on_shift'),
                              style: const TextStyle(color: AppColors.textMuted, fontSize: 12, fontWeight: FontWeight.w600)),
                        ),
                      ],
                    ),
                    const SizedBox(height: 22),

                    // Tabs
                    _tabsBar(),
                    const SizedBox(height: 16),

                    // Tab content
                    if (_tab == 0) _maoshTab(),
                    if (_tab == 1) _toLovlarTab(),
                    if (_tab == 2) _jarimalarTab(),

                    const SizedBox(height: 18),

                    // Joriy davr
                    Container(
                      padding: const EdgeInsets.all(18),
                      decoration: BoxDecoration(
                        color: Colors.white,
                        borderRadius: BorderRadius.circular(18),
                        border: Border.all(color: AppColors.border),
                        boxShadow: const [BoxShadow(color: Color(0x080F172A), blurRadius: 12, offset: Offset(0, 3))],
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(t(context, 'current_period'),
                              style: const TextStyle(color: AppColors.text, fontSize: 17, fontWeight: FontWeight.w800)),
                          const SizedBox(height: 14),
                          _statBlock(t(context, 'work_days'), '22 / 24'),
                          const SizedBox(height: 8),
                          _statBlock(t(context, 'late_count'), '${_fines.length}', valueColor: AppColors.warning),
                        ],
                      ),
                    ),
                  ],
                ),
          ),
        ),
      ),
    );
  }

  Widget _tabsBar() {
    final tabs = [
      _TabSpec(t(context, 'tab_maosh'), Icons.receipt_long_outlined),
      _TabSpec(t(context, 'tab_payments'), Icons.payments_outlined),
      _TabSpec(t(context, 'tab_fines'), Icons.block_outlined),
    ];
    return Container(
      padding: const EdgeInsets.all(4),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: AppColors.border),
      ),
      child: Row(
        children: List.generate(tabs.length, (i) {
          final selected = i == _tab;
          return Expanded(
            child: GestureDetector(
              onTap: () => setState(() => _tab = i),
              child: Container(
                padding: const EdgeInsets.symmetric(vertical: 10),
                decoration: BoxDecoration(
                  color: selected ? AppColors.primary : Colors.transparent,
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Row(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Icon(tabs[i].icon, size: 16, color: selected ? Colors.white : AppColors.textMuted),
                    const SizedBox(width: 6),
                    Flexible(
                      child: Text(
                        tabs[i].label,
                        style: TextStyle(
                          color: selected ? Colors.white : AppColors.textMuted,
                          fontSize: 13,
                          fontWeight: FontWeight.w700,
                        ),
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                  ],
                ),
              ),
            ),
          );
        }),
      ),
    );
  }

  Widget _maoshTab() {
    final s = _s;
    final total = s?.total ?? 0;
    final base = s?.baseSalary ?? 0;
    final bonus = s?.bonuses ?? 0;
    final fines = s?.fines ?? 0;
    final paid = s?.paid ?? 0;
    final remaining = s?.remaining ?? 0;

    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        gradient: const LinearGradient(
          colors: [AppColors.primary, AppColors.primarySoft],
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
        ),
        borderRadius: BorderRadius.circular(20),
        boxShadow: [BoxShadow(color: AppColors.primary.withOpacity(0.3), blurRadius: 22, offset: const Offset(0, 10))],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(t(context, 'total_salary'),
              style: const TextStyle(color: Colors.white70, fontSize: 11, fontWeight: FontWeight.w700, letterSpacing: 1.4)),
          const SizedBox(height: 6),
          Text(_money(total),
              style: const TextStyle(color: Colors.white, fontSize: 32, fontWeight: FontWeight.w800)),
          const SizedBox(height: 18),
          _gradientRow(Icons.receipt_long, t(context, 'base'), _money(base)),
          const SizedBox(height: 10),
          _gradientRow(Icons.add_circle_outline, t(context, 'bonuses'), _money(bonus), valueColor: const Color(0xFFB8F0D0)),
          const SizedBox(height: 10),
          _gradientRow(Icons.remove_circle_outline, t(context, 'fines'), _money(fines)),
          const SizedBox(height: 10),
          _gradientRow(Icons.history, t(context, 'paid'), _money(paid), faded: true),
          const Padding(
            padding: EdgeInsets.symmetric(vertical: 12),
            child: Divider(color: Colors.white24, height: 1),
          ),
          Row(
            children: [
              Text(t(context, 'remaining'),
                  style: const TextStyle(color: Colors.white, fontSize: 20, fontWeight: FontWeight.w800)),
              const Spacer(),
              Text(_money(remaining),
                  style: const TextStyle(color: Colors.white, fontSize: 22, fontWeight: FontWeight.w800)),
            ],
          ),
        ],
      ),
    );
  }

  Widget _gradientRow(IconData icon, String label, String value, {Color? valueColor, bool faded = false}) {
    return Row(
      children: [
        Container(
          padding: const EdgeInsets.all(7),
          decoration: BoxDecoration(
            color: Colors.white.withOpacity(faded ? 0.10 : 0.18),
            borderRadius: BorderRadius.circular(9),
          ),
          child: Icon(icon, color: Colors.white, size: 16),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: Text(label,
              style: TextStyle(color: Colors.white.withOpacity(faded ? 0.6 : 0.9), fontSize: 14, fontWeight: FontWeight.w600)),
        ),
        Text(value,
            style: TextStyle(
              color: valueColor ?? Colors.white,
              fontSize: 14,
              fontWeight: FontWeight.w700,
            )),
      ],
    );
  }

  Widget _toLovlarTab() {
    if (_payments.isEmpty) {
      return Container(
        padding: const EdgeInsets.symmetric(vertical: 30, horizontal: 16),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: AppColors.border),
        ),
        child: const Center(
          child: Text("Hozircha to'lovlar yo'q", style: TextStyle(color: AppColors.textMuted)),
        ),
      );
    }
    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppColors.border),
      ),
      child: Column(
        children: [
          for (var i = 0; i < _payments.length; i++) ...[
            if (i > 0) const Divider(height: 1, color: AppColors.divider),
            ListTile(
              leading: Container(
                padding: const EdgeInsets.all(8),
                decoration: BoxDecoration(color: AppColors.infoSoft, borderRadius: BorderRadius.circular(10)),
                child: const Icon(Icons.verified, color: AppColors.info, size: 18),
              ),
              title: Text(_money(_payments[i].amount),
                  style: const TextStyle(color: AppColors.text, fontWeight: FontWeight.w700)),
              subtitle: Text('${_payments[i].month ?? ''} ${_payments[i].year ?? ''}'.trim(),
                  style: const TextStyle(color: AppColors.textMuted, fontSize: 12)),
              trailing: Text(_payments[i].paymentDate ?? '',
                  style: const TextStyle(color: AppColors.textMuted, fontSize: 12)),
            ),
          ],
        ],
      ),
    );
  }

  Widget _jarimalarTab() {
    if (_fines.isEmpty && _bonuses.isEmpty) {
      return Container(
        padding: const EdgeInsets.symmetric(vertical: 30, horizontal: 16),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: AppColors.border),
        ),
        child: const Center(
          child: Text("Hozircha jarimalar yo'q", style: TextStyle(color: AppColors.textMuted)),
        ),
      );
    }
    return Column(
      children: [
        if (_fines.isNotEmpty)
          Container(
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: AppColors.border),
            ),
            child: Column(
              children: [
                for (var i = 0; i < _fines.length; i++) ...[
                  if (i > 0) const Divider(height: 1, color: AppColors.divider),
                  ListTile(
                    leading: Container(
                      padding: const EdgeInsets.all(8),
                      decoration: BoxDecoration(color: AppColors.dangerSoft, borderRadius: BorderRadius.circular(10)),
                      child: const Icon(Icons.block, color: AppColors.danger, size: 18),
                    ),
                    title: Text(_money(_fines[i].amount),
                        style: const TextStyle(color: AppColors.danger, fontWeight: FontWeight.w700)),
                    subtitle: Text(_fines[i].reason ?? '—',
                        style: const TextStyle(color: AppColors.textMuted, fontSize: 12)),
                    trailing: Text(_fines[i].chargedDate ?? '',
                        style: const TextStyle(color: AppColors.textMuted, fontSize: 12)),
                  ),
                ],
              ],
            ),
          ),
        if (_bonuses.isNotEmpty) ...[
          const SizedBox(height: 12),
          Container(
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: AppColors.border),
            ),
            child: Column(
              children: [
                for (var i = 0; i < _bonuses.length; i++) ...[
                  if (i > 0) const Divider(height: 1, color: AppColors.divider),
                  ListTile(
                    leading: Container(
                      padding: const EdgeInsets.all(8),
                      decoration: BoxDecoration(color: AppColors.successSoft, borderRadius: BorderRadius.circular(10)),
                      child: const Icon(Icons.card_giftcard, color: AppColors.success, size: 18),
                    ),
                    title: Text('+${_money(_bonuses[i].amount)}',
                        style: const TextStyle(color: AppColors.success, fontWeight: FontWeight.w700)),
                    subtitle: Text(_bonuses[i].reason ?? '—',
                        style: const TextStyle(color: AppColors.textMuted, fontSize: 12)),
                    trailing: Text(_bonuses[i].bonusDate ?? '',
                        style: const TextStyle(color: AppColors.textMuted, fontSize: 12)),
                  ),
                ],
              ],
            ),
          ),
        ],
      ],
    );
  }

  Widget _statBlock(String label, String value, {Color? valueColor}) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
      decoration: BoxDecoration(
        color: AppColors.bg,
        borderRadius: BorderRadius.circular(12),
      ),
      child: Row(
        children: [
          Expanded(
            child: Text(label,
                style: const TextStyle(color: AppColors.textMuted, fontSize: 14, fontWeight: FontWeight.w500)),
          ),
          Text(value,
              style: TextStyle(
                color: valueColor ?? AppColors.text,
                fontSize: 16,
                fontWeight: FontWeight.w800,
              )),
        ],
      ),
    );
  }
}

class _TabSpec {
  final String label;
  final IconData icon;
  _TabSpec(this.label, this.icon);
}
