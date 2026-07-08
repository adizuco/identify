import 'package:flutter/material.dart';
import '../../api/api_service.dart';
import '../../models/models.dart';
import '../../l10n/app_l10n.dart';
import '../../theme/app_theme.dart';
import '../../widgets/common.dart';

class AdminFinesScreen extends StatefulWidget {
  const AdminFinesScreen({super.key});
  @override
  State<AdminFinesScreen> createState() => _AdminFinesScreenState();
}

class _AdminFinesScreenState extends State<AdminFinesScreen> {
  List<FineCharge> _fines = [];
  List<Bonus> _bonuses = [];
  Map<int, WorkerDetail> _workers = {};
  bool _loading = true;
  int _tab = 0;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final results = await Future.wait([
        ApiService.adminFines(),
        ApiService.adminBonuses(),
        ApiService.adminWorkers(),
      ]);
      _fines = results[0] as List<FineCharge>;
      _bonuses = results[1] as List<Bonus>;
      final workerList = results[2] as List<WorkerDetail>;
      _workers = {for (var w in workerList) w.id: w};
    } catch (_) {}
    if (mounted) setState(() => _loading = false);
  }

  String _money(double n) => '${n.toInt()} so\'m';

  Future<void> _addFine() async {
    final result = await showDialog<Map<String, dynamic>>(
      context: context,
      builder: (_) => const _FineDialog(),
    );
    if (result == null) return;
    try {
      await ApiService.adminCreateFine(
        userId: result['user_id'],
        amount: result['amount'],
        reason: result['reason'],
        fineType: result['fine_type'],
      );
      if (mounted) showSnack(context, 'Jarima qo\'shildi');
      _load();
    } catch (e) {
      if (mounted) showSnack(context, 'Xatolik', error: true);
    }
  }

  Future<void> _addBonus() async {
    final result = await showDialog<Map<String, dynamic>>(
      context: context,
      builder: (_) => const _BonusDialog(),
    );
    if (result == null) return;
    try {
      await ApiService.adminCreateBonus(
        userId: result['user_id'],
        amount: result['amount'],
        reason: result['reason'],
      );
      if (mounted) showSnack(context, 'Bonus qo\'shildi');
      _load();
    } catch (e) {
      if (mounted) showSnack(context, 'Xatolik', error: true);
    }
  }

  @override
  Widget build(BuildContext context) {
    final totalFines = _fines.fold<double>(0, (a, f) => a + f.amount);
    final totalBonuses = _bonuses.fold<double>(0, (a, b) => a + b.amount);

    return Scaffold(
      appBar: AppBar(title: Text(t(context, 'title_fines_bonuses'))),
      floatingActionButton: FloatingActionButton(
        backgroundColor: AppColors.indigo,
        onPressed: _tab == 0 ? _addFine : _addBonus,
        child: const Icon(Icons.add),
      ),
      body: Column(
        children: [
          Container(
            margin: const EdgeInsets.fromLTRB(16, 8, 16, 0),
            padding: const EdgeInsets.all(4),
            decoration: BoxDecoration(
              color: AppColors.surfaceDark,
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: AppColors.border),
            ),
            child: Row(
              children: [
                Expanded(child: _segment(0, 'Jarimalar', Icons.block)),
                Expanded(child: _segment(1, 'Bonuslar', Icons.card_giftcard)),
              ],
            ),
          ),
          if (_tab == 0)
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 8, 16, 0),
              child: Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: AppColors.danger.withOpacity(0.12),
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Row(
                  children: [
                    const Icon(Icons.block, color: AppColors.danger),
                    const SizedBox(width: 10),
                    const Text('JAMI:', style: TextStyle(color: AppColors.danger, fontWeight: FontWeight.w600, fontSize: 12)),
                    const Spacer(),
                    Text(_money(totalFines), style: const TextStyle(color: AppColors.danger, fontWeight: FontWeight.w800, fontSize: 16)),
                  ],
                ),
              ),
            )
          else
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 8, 16, 0),
              child: Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: AppColors.success.withOpacity(0.12),
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Row(
                  children: [
                    const Icon(Icons.card_giftcard, color: AppColors.success),
                    const SizedBox(width: 10),
                    const Text('JAMI:', style: TextStyle(color: AppColors.success, fontWeight: FontWeight.w600, fontSize: 12)),
                    const Spacer(),
                    Text(_money(totalBonuses), style: const TextStyle(color: AppColors.success, fontWeight: FontWeight.w800, fontSize: 16)),
                  ],
                ),
              ),
            ),
          Expanded(
            child: RefreshIndicator(
              color: AppColors.indigo,
              onRefresh: _load,
              child: _loading
                  ? const LoadingView()
                  : _tab == 0 ? _finesList() : _bonusesList(),
            ),
          ),
        ],
      ),
    );
  }

  Widget _segment(int idx, String label, IconData icon) {
    final active = _tab == idx;
    return GestureDetector(
      onTap: () => setState(() => _tab = idx),
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 180),
        padding: const EdgeInsets.symmetric(vertical: 10),
        decoration: BoxDecoration(
          color: active ? AppColors.indigo : Colors.transparent,
          borderRadius: BorderRadius.circular(10),
        ),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(icon, size: 16, color: active ? Colors.white : AppColors.muted),
            const SizedBox(width: 6),
            Text(label, style: TextStyle(color: active ? Colors.white : AppColors.muted, fontWeight: FontWeight.w600)),
          ],
        ),
      ),
    );
  }

  Widget _finesList() {
    if (_fines.isEmpty) return const EmptyState(icon: Icons.block, message: 'Jarimalar yo\'q');
    return ListView.separated(
      padding: const EdgeInsets.all(16),
      itemCount: _fines.length,
      separatorBuilder: (_, __) => const SizedBox(height: 8),
      itemBuilder: (_, i) {
        final f = _fines[i];
        final worker = _workers[f.id];
        return SectionCard(
          padding: const EdgeInsets.all(12),
          child: Row(
            children: [
              Container(
                padding: const EdgeInsets.all(8),
                decoration: BoxDecoration(color: AppColors.danger.withOpacity(0.15), borderRadius: BorderRadius.circular(8)),
                child: const Icon(Icons.block, color: AppColors.danger, size: 18),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(worker?.fullName ?? 'Xodim', style: const TextStyle(color: AppColors.text, fontWeight: FontWeight.w600)),
                    if (f.reason != null && f.reason!.isNotEmpty)
                      Text(f.reason!, style: const TextStyle(color: AppColors.muted, fontSize: 12)),
                    if (f.chargedDate != null)
                      Text(f.chargedDate.toString(), style: const TextStyle(color: AppColors.muted, fontSize: 11)),
                  ],
                ),
              ),
              Text('-${_money(f.amount)}', style: const TextStyle(color: AppColors.danger, fontWeight: FontWeight.w800)),
            ],
          ),
        );
      },
    );
  }

  Widget _bonusesList() {
    if (_bonuses.isEmpty) return const EmptyState(icon: Icons.card_giftcard, message: 'Bonuslar yo\'q');
    return ListView.separated(
      padding: const EdgeInsets.all(16),
      itemCount: _bonuses.length,
      separatorBuilder: (_, __) => const SizedBox(height: 8),
      itemBuilder: (_, i) {
        final b = _bonuses[i];
        final worker = _workers[b.id];
        return SectionCard(
          padding: const EdgeInsets.all(12),
          child: Row(
            children: [
              Container(
                padding: const EdgeInsets.all(8),
                decoration: BoxDecoration(color: AppColors.success.withOpacity(0.15), borderRadius: BorderRadius.circular(8)),
                child: const Icon(Icons.card_giftcard, color: AppColors.success, size: 18),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(worker?.fullName ?? 'Xodim', style: const TextStyle(color: AppColors.text, fontWeight: FontWeight.w600)),
                    if (b.reason != null && b.reason!.isNotEmpty)
                      Text(b.reason!, style: const TextStyle(color: AppColors.muted, fontSize: 12)),
                    if (b.bonusDate != null)
                      Text(b.bonusDate.toString(), style: const TextStyle(color: AppColors.muted, fontSize: 11)),
                  ],
                ),
              ),
              Text('+${_money(b.amount)}', style: const TextStyle(color: AppColors.success, fontWeight: FontWeight.w800)),
            ],
          ),
        );
      },
    );
  }
}

class _FineDialog extends StatefulWidget {
  const _FineDialog();
  @override
  State<_FineDialog> createState() => _FineDialogState();
}

class _FineDialogState extends State<_FineDialog> {
  int? _selectedWorker;
  double _amount = 0;
  String _reason = '';
  String _fineType = 'custom';
  bool _loading = false;
  List<WorkerDetail> _workers = [];

  @override
  void initState() {
    super.initState();
    _loadWorkers();
  }

  Future<void> _loadWorkers() async {
    try {
      _workers = await ApiService.adminWorkers();
      if (mounted) setState(() {});
    } catch (_) {}
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: const Text('Jarima qo\'shish'),
      content: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            DropdownButtonFormField<int>(
              value: _selectedWorker,
              decoration: const InputDecoration(labelText: 'Xodim'),
              items: _workers.map((w) => DropdownMenuItem(value: w.id, child: Text(w.fullName))).toList(),
              onChanged: (v) => setState(() => _selectedWorker = v),
            ),
            const SizedBox(height: 12),
            TextField(
              keyboardType: TextInputType.number,
              decoration: const InputDecoration(labelText: 'Summa'),
              onChanged: (v) => _amount = double.tryParse(v) ?? 0,
            ),
            const SizedBox(height: 12),
            DropdownButtonFormField<String>(
              value: _fineType,
              decoration: const InputDecoration(labelText: 'Turi'),
              items: const [
                DropdownMenuItem(value: 'late_arrival', child: Text('Kech kelish')),
                DropdownMenuItem(value: 'no_show', child: Text('Chiqish yo\'q')),
                DropdownMenuItem(value: 'missing_day', child: Text('Kelmagan kun')),
                DropdownMenuItem(value: 'early_leave', child: Text('Erta ketish')),
                DropdownMenuItem(value: 'custom', child: Text('Boshqa')),
              ],
              onChanged: (v) => setState(() => _fineType = v!),
            ),
            const SizedBox(height: 12),
            TextField(
              decoration: const InputDecoration(labelText: 'Sabab'),
              onChanged: (v) => _reason = v,
            ),
          ],
        ),
      ),
      actions: [
        TextButton(onPressed: () => Navigator.pop(context), child: const Text('Bekor')),
        ElevatedButton(
          onPressed: _loading || _selectedWorker == null || _amount <= 0 ? null : () => Navigator.pop(context, {
            'user_id': _selectedWorker,
            'amount': _amount,
            'reason': _reason.isEmpty ? null : _reason,
            'fine_type': _fineType,
          }),
          child: const Text('Qo\'shish'),
        ),
      ],
    );
  }
}

class _BonusDialog extends StatefulWidget {
  const _BonusDialog();
  @override
  State<_BonusDialog> createState() => _BonusDialogState();
}

class _BonusDialogState extends State<_BonusDialog> {
  int? _selectedWorker;
  double _amount = 0;
  String _reason = '';
  List<WorkerDetail> _workers = [];

  @override
  void initState() {
    super.initState();
    _loadWorkers();
  }

  Future<void> _loadWorkers() async {
    try {
      _workers = await ApiService.adminWorkers();
      if (mounted) setState(() {});
    } catch (_) {}
  }

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: const Text('Bonus qo\'shish'),
      content: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            DropdownButtonFormField<int>(
              value: _selectedWorker,
              decoration: const InputDecoration(labelText: 'Xodim'),
              items: _workers.map((w) => DropdownMenuItem(value: w.id, child: Text(w.fullName))).toList(),
              onChanged: (v) => setState(() => _selectedWorker = v),
            ),
            const SizedBox(height: 12),
            TextField(
              keyboardType: TextInputType.number,
              decoration: const InputDecoration(labelText: 'Summa'),
              onChanged: (v) => _amount = double.tryParse(v) ?? 0,
            ),
            const SizedBox(height: 12),
            TextField(
              decoration: const InputDecoration(labelText: 'Sabab'),
              onChanged: (v) => _reason = v,
            ),
          ],
        ),
      ),
      actions: [
        TextButton(onPressed: () => Navigator.pop(context), child: const Text('Bekor')),
        ElevatedButton(
          onPressed: _selectedWorker == null || _amount <= 0 ? null : () => Navigator.pop(context, {
            'user_id': _selectedWorker,
            'amount': _amount,
            'reason': _reason.isEmpty ? null : _reason,
          }),
          child: const Text('Qo\'shish'),
        ),
      ],
    );
  }
}