import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import '../../api/api_service.dart';
import '../../models/models.dart';
import '../../l10n/app_l10n.dart';
import '../../theme/app_theme.dart';
import '../../widgets/common.dart';

class FinesScreen extends StatefulWidget {
  const FinesScreen({super.key});
  @override
  State<FinesScreen> createState() => _FinesScreenState();
}

class _FinesScreenState extends State<FinesScreen> {
  List<FineCharge> _items = [];
  bool _loading = true;

  static const _typeColor = {
    'late_arrival': AppColors.danger,
    'no_show': AppColors.warning,
    'missing_day': AppColors.indigoSoft,
    'early_leave': AppColors.warning,
  };

  static const _typeLabel = {
    'late_arrival': 'Kech kelish',
    'no_show': 'Chiqish yo\'q',
    'missing_day': 'Kelmagan kun',
    'early_leave': 'Erta ketish',
  };

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      _items = await ApiService.myFines();
    } catch (_) {
      _items = [];
    }
    if (mounted) setState(() => _loading = false);
  }

  String _money(double n) => '${NumberFormat('#,###', 'en_US').format(n)} so\'m';

  @override
  Widget build(BuildContext context) {
    final total = _items.fold<double>(0, (acc, x) => acc + x.amount);
    return Scaffold(
      appBar: AppBar(title: Text(t(context, 'my_fines'))),
      body: RefreshIndicator(
        color: AppColors.indigo,
        onRefresh: _load,
        child: _loading
            ? const LoadingView()
            : ListView(
                padding: const EdgeInsets.all(16),
                children: [
                  Container(
                    padding: const EdgeInsets.all(16),
                    decoration: BoxDecoration(
                      color: AppColors.danger.withOpacity(0.12),
                      borderRadius: BorderRadius.circular(14),
                      border: Border.all(color: AppColors.danger.withOpacity(0.3)),
                    ),
                    child: Row(
                      children: [
                        const Icon(Icons.block, color: AppColors.danger, size: 28),
                        const SizedBox(width: 14),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              const Text('JAMI JARIMA', style: TextStyle(color: AppColors.danger, fontSize: 11, fontWeight: FontWeight.w700, letterSpacing: 1.2)),
                              const SizedBox(height: 4),
                              Text(_money(total),
                                  style: const TextStyle(color: AppColors.danger, fontSize: 22, fontWeight: FontWeight.w800)),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 16),
                  if (_items.isEmpty)
                    const EmptyState(icon: Icons.celebration, message: 'Sizda hech qanday jarima yo\'q 🎉')
                  else
                    ..._items.map((c) {
                      final color = _typeColor[c.fineType] ?? AppColors.muted;
                      final label = _typeLabel[c.fineType] ?? c.fineType ?? '—';
                      return Padding(
                        padding: const EdgeInsets.only(bottom: 10),
                        child: SectionCard(
                          padding: const EdgeInsets.all(14),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Row(
                                children: [
                                  AppBadge(label, color: color),
                                  const Spacer(),
                                  Text('−${_money(c.amount)}',
                                      style: const TextStyle(color: AppColors.danger, fontWeight: FontWeight.w800, fontSize: 15)),
                                ],
                              ),
                              if (c.reason != null && c.reason!.isNotEmpty) ...[
                                const SizedBox(height: 8),
                                Text(c.reason!, style: const TextStyle(color: AppColors.text, fontSize: 14)),
                              ],
                              const SizedBox(height: 4),
                              Text(c.chargedDate ?? '', style: const TextStyle(color: AppColors.muted, fontSize: 12)),
                            ],
                          ),
                        ),
                      );
                    }),
                ],
              ),
      ),
    );
  }
}
