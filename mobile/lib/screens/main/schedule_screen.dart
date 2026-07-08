import 'package:flutter/material.dart';
import '../../api/api_service.dart';
import '../../models/models.dart';
import '../../l10n/app_l10n.dart';
import '../../theme/app_theme.dart';
import '../../widgets/common.dart';

class ScheduleScreen extends StatefulWidget {
  const ScheduleScreen({super.key});
  @override
  State<ScheduleScreen> createState() => _ScheduleScreenState();
}

class _ScheduleScreenState extends State<ScheduleScreen> {
  ScheduleInfo? _s;
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      _s = await ApiService.mySchedule();
    } catch (_) {}
    if (mounted) setState(() => _loading = false);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: Text(t(context, 'title_schedule'))),
      body: _loading
          ? const LoadingView()
          : (_s == null || _s!.startTime == null)
              ? const EmptyState(icon: Icons.schedule, message: 'Hali jadval belgilanmagan. Adminga murojaat qiling.')
              : Padding(
                  padding: const EdgeInsets.all(24),
                  child: Column(
                    children: [
                      SectionCard(
                        padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 24),
                        child: Column(
                          children: [
                            const Icon(Icons.schedule, size: 56, color: AppColors.indigoSoft),
                            const SizedBox(height: 12),
                            Text(_s!.name ?? 'Standart jadval',
                                style: const TextStyle(color: AppColors.text, fontSize: 18, fontWeight: FontWeight.w700)),
                            const SizedBox(height: 20),
                            Row(
                              mainAxisAlignment: MainAxisAlignment.spaceEvenly,
                              children: [
                                _timeBlock('Boshlanish', _s!.startTime!.substring(0, 5), AppColors.success),
                                Container(width: 1, height: 50, color: AppColors.border),
                                _timeBlock('Tugash', (_s!.endTime ?? '').substring(0, 5), AppColors.danger),
                              ],
                            ),
                          ],
                        ),
                      ),
                    ],
                  ),
                ),
    );
  }

  Widget _timeBlock(String label, String time, Color color) {
    return Column(
      children: [
        Text(label, style: const TextStyle(color: AppColors.muted, fontSize: 12)),
        const SizedBox(height: 6),
        Text(time, style: TextStyle(color: color, fontSize: 28, fontWeight: FontWeight.w800)),
      ],
    );
  }
}
