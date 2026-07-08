import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import '../../api/api_service.dart';
import '../../api/api_client.dart';
import '../../models/models.dart';
import '../../l10n/app_l10n.dart';
import '../../theme/app_theme.dart';
import '../../widgets/common.dart';
import 'admin_worker_detail_screen.dart';

class AdminPaymentsScreen extends StatefulWidget {
  const AdminPaymentsScreen({super.key});
  @override
  State<AdminPaymentsScreen> createState() => _AdminPaymentsScreenState();
}

class _AdminPaymentsScreenState extends State<AdminPaymentsScreen> {
  List<WorkerDetail> _workers = [];
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      _workers = await ApiService.adminWorkers();
    } catch (_) {
      _workers = [];
    }
    if (mounted) setState(() => _loading = false);
  }

  String _money(double n) => '${NumberFormat('#,###', 'en_US').format(n)} so\'m';

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: Text(t(context, 'title_admin_payments'))),
      body: _loading
          ? const LoadingView()
          : _workers.isEmpty
              ? const EmptyState(icon: Icons.people, message: 'Xodimlar yo\'q')
              : ListView.separated(
                  padding: const EdgeInsets.all(16),
                  itemCount: _workers.length,
                  separatorBuilder: (_, __) => const SizedBox(height: 10),
                  itemBuilder: (_, i) => _workerSalaryCard(_workers[i]),
                ),
    );
  }

  Widget _workerSalaryCard(WorkerDetail w) {
    return SectionCard(
      padding: const EdgeInsets.all(14),
      child: InkWell(
        borderRadius: BorderRadius.circular(14),
        onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => AdminWorkerDetailScreen(worker: w))),
        child: Row(children: [
          CircleAvatar(
            radius: 22,
            backgroundColor: AppColors.cardDark,
            child: Text(w.fullName.isNotEmpty ? w.fullName[0].toUpperCase() : '?',
                style: const TextStyle(color: AppColors.indigoSoft, fontSize: 18, fontWeight: FontWeight.w700)),
          ),
          const SizedBox(width: 12),
          Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(w.fullName, style: const TextStyle(color: AppColors.text, fontWeight: FontWeight.w700)),
            if (w.positionName != null) Text(w.positionName!, style: const TextStyle(color: AppColors.muted, fontSize: 12)),
          ])),
          Text(_money(w.baseSalary), style: const TextStyle(color: AppColors.success, fontWeight: FontWeight.w700)),
        ]),
      ),
    );
  }
}