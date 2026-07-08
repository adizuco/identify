import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import '../../api/api_service.dart';
import '../../l10n/app_l10n.dart';
import '../../models/models.dart';
import '../../theme/app_theme.dart';
import '../../widgets/common.dart';

class NotificationsScreen extends StatefulWidget {
  const NotificationsScreen({super.key});

  @override
  State<NotificationsScreen> createState() => _NotificationsScreenState();
}

class _NotificationsScreenState extends State<NotificationsScreen> {
  List<_NotifItem> _items = [];
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    final items = <_NotifItem>[];
    try {
      // Synthesize notifications from recent attendance, requests, fines, payments
      final r = await Future.wait([
        ApiService.myAttendance(limit: 3),
        ApiService.myRequests(),
        ApiService.myFines(),
        ApiService.myPayments(),
      ]);
      final att = r[0] as List<AttendanceEntry>;
      final req = r[1] as List<ExtraWorkRequest>;
      final fines = r[2] as List<FineCharge>;
      final pays = r[3] as List<Payment>;

      for (final e in att) {
        items.add(_NotifItem(
          icon: e.type == 'in' ? Icons.login : Icons.logout,
          iconColor: e.type == 'in' ? AppColors.success : AppColors.info,
          iconBg: e.type == 'in' ? AppColors.successSoft : AppColors.infoSoft,
          title: t(context, e.type == 'in' ? 'check_in_face' : 'check_out'),
          time: e.time.toLocal(),
        ));
      }
      for (final p in pays) {
        final ts = DateTime.tryParse(p.paymentDate ?? '') ?? DateTime.now();
        items.add(_NotifItem(
          icon: Icons.verified,
          iconColor: AppColors.primary,
          iconBg: AppColors.primaryTint,
          title: '${NumberFormat('#,###', 'en_US').format(p.amount)} so\'m to\'lov',
          time: ts,
        ));
      }
      for (final f in fines) {
        final ts = DateTime.tryParse(f.chargedDate ?? '') ?? DateTime.now();
        items.add(_NotifItem(
          icon: Icons.block,
          iconColor: AppColors.danger,
          iconBg: AppColors.dangerSoft,
          title: 'Jarima: ${NumberFormat('#,###', 'en_US').format(f.amount)} so\'m',
          time: ts,
        ));
      }
      for (final rq in req) {
        items.add(_NotifItem(
          icon: rq.status == 'approved' ? Icons.check_circle : Icons.pending,
          iconColor: rq.status == 'approved' ? AppColors.success : AppColors.warning,
          iconBg: rq.status == 'approved' ? AppColors.successSoft : AppColors.warningSoft,
          title: rq.description.isNotEmpty ? rq.description : 'Ariza',
          time: rq.createdAt,
        ));
      }
      items.sort((a, b) => b.time.compareTo(a.time));
    } catch (_) {}
    if (mounted) {
      setState(() {
        _items = items;
        _loading = false;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.bg,
      appBar: AppBar(title: Text(t(context, 'notifications'))),
      body: RefreshIndicator(
        color: AppColors.primary,
        onRefresh: _load,
        child: _loading
            ? const LoadingView()
            : _items.isEmpty
                ? EmptyState(icon: Icons.notifications_none, message: t(context, 'no_notifications'))
                : ListView.builder(
                    padding: const EdgeInsets.all(16),
                    itemCount: _items.length,
                    itemBuilder: (_, i) => Padding(
                      padding: const EdgeInsets.only(bottom: 10),
                      child: _row(_items[i]),
                    ),
                  ),
      ),
    );
  }

  Widget _row(_NotifItem n) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: AppColors.border),
      ),
      child: Row(
        children: [
          Container(
            padding: const EdgeInsets.all(10),
            decoration: BoxDecoration(color: n.iconBg, borderRadius: BorderRadius.circular(12)),
            child: Icon(n.icon, color: n.iconColor, size: 22),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(n.title,
                    style: const TextStyle(color: AppColors.text, fontWeight: FontWeight.w700, fontSize: 14)),
                const SizedBox(height: 2),
                Text(
                  DateFormat('d MMM, HH:mm').format(n.time),
                  style: const TextStyle(color: AppColors.textMuted, fontSize: 12),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _NotifItem {
  final IconData icon;
  final Color iconColor;
  final Color iconBg;
  final String title;
  final DateTime time;
  _NotifItem({
    required this.icon,
    required this.iconColor,
    required this.iconBg,
    required this.title,
    required this.time,
  });
}
