import 'package:flutter/material.dart';
import '../../api/api_service.dart';
import '../../models/models.dart';
import '../../l10n/app_l10n.dart';
import '../../theme/app_theme.dart';
import '../../widgets/common.dart';

class AdminAttendanceScreen extends StatefulWidget {
  const AdminAttendanceScreen({super.key});
  @override
  State<AdminAttendanceScreen> createState() => _AdminAttendanceScreenState();
}

class _AdminAttendanceScreenState extends State<AdminAttendanceScreen> {
  List<AttendanceEntry> _entries = [];
  Map<int, WorkerDetail> _workers = {};
  bool _loading = true;
  String _dateFrom = '';
  String _dateTo = '';

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final results = await Future.wait([
        ApiService.adminAttendance(dateFrom: _dateFrom.isNotEmpty ? _dateFrom : null, dateTo: _dateTo.isNotEmpty ? _dateTo : null),
        ApiService.adminWorkers(),
      ]);
      _entries = results[0] as List<AttendanceEntry>;
      final workerList = results[1] as List<WorkerDetail>;
      _workers = {for (var w in workerList) w.id: w};
    } catch (_) {
      _entries = [];
    }
    if (mounted) setState(() => _loading = false);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: Text(t(context, 'title_admin_attendance'))),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 0),
            child: Row(
              children: [
                Expanded(
                  child: TextField(
                    style: const TextStyle(color: AppColors.text, fontSize: 14),
                    decoration: const InputDecoration(
                      labelText: 'Dan (YYYY-MM-DD)',
                      isDense: true,
                    ),
                    onChanged: (v) => _dateFrom = v,
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: TextField(
                    style: const TextStyle(color: AppColors.text, fontSize: 14),
                    decoration: const InputDecoration(
                      labelText: 'Gacha (YYYY-MM-DD)',
                      isDense: true,
                    ),
                    onChanged: (v) => _dateTo = v,
                  ),
                ),
                IconButton(
                  icon: const Icon(Icons.refresh, color: AppColors.indigoSoft),
                  onPressed: _load,
                ),
              ],
            ),
          ),
          Expanded(
            child: RefreshIndicator(
              color: AppColors.indigo,
              onRefresh: _load,
              child: _loading
                  ? const LoadingView()
                  : _entries.isEmpty
                      ? const EmptyState(icon: Icons.history, message: 'Davomat yozuvlari yo\'q')
                      : ListView.separated(
                          padding: const EdgeInsets.all(16),
                          itemCount: _entries.length,
                          separatorBuilder: (_, __) => const SizedBox(height: 8),
                          itemBuilder: (_, i) => _entryCard(_entries[i]),
                        ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _entryCard(AttendanceEntry e) {
    final worker = _workers[e.userId];
    final isIn = e.type == 'in';
    final dt = e.time.toLocal();

    return SectionCard(
      padding: const EdgeInsets.all(12),
      child: Row(
        children: [
          Container(
            padding: const EdgeInsets.all(8),
            decoration: BoxDecoration(
              color: (isIn ? AppColors.success : AppColors.danger).withOpacity(0.15),
              borderRadius: BorderRadius.circular(8),
            ),
            child: Icon(
              isIn ? Icons.login : Icons.logout,
              color: isIn ? AppColors.success : AppColors.danger,
              size: 20,
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  worker?.fullName ?? 'Xodim #$e.userId',
                  style: const TextStyle(color: AppColors.text, fontWeight: FontWeight.w600),
                ),
                const SizedBox(height: 2),
                Text(
                  '${dt.day}.${dt.month.toString().padLeft(2, '0')}.${dt.year} ${dt.hour.toString().padLeft(2, '0')}:${dt.minute.toString().padLeft(2, '0')}',
                  style: const TextStyle(color: AppColors.muted, fontSize: 12),
                ),
              ],
            ),
          ),
          AppBadge(isIn ? 'Keldi' : 'Ketdi', color: isIn ? AppColors.success : AppColors.danger),
        ],
      ),
    );
  }
}