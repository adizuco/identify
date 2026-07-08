import 'dart:io';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'package:intl/intl.dart';
import '../../api/api_client.dart';
import '../../api/api_service.dart';
import '../../models/models.dart';
import '../../l10n/app_l10n.dart';
import '../../theme/app_theme.dart';
import '../../widgets/common.dart';

class AdminWorkerDetailScreen extends StatefulWidget {
  final WorkerDetail worker;
  const AdminWorkerDetailScreen({super.key, required this.worker});

  @override
  State<AdminWorkerDetailScreen> createState() => _AdminWorkerDetailScreenState();
}

class _AdminWorkerDetailScreenState extends State<AdminWorkerDetailScreen> {
  late WorkerDetail _worker;
  SalarySummary? _salary;
  List<Payment> _payments = [];
  List<FineCharge> _fines = [];
  List<Bonus> _bonuses = [];
  bool _loading = true;
  int _tab = 0;

  @override
  void initState() {
    super.initState();
    _worker = widget.worker;
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final results = await Future.wait([
        ApiService.adminWorkerSalary(_worker.id),
        ApiService.adminPayments(workerId: _worker.id),
        ApiService.adminFines(workerId: _worker.id),
        ApiService.adminBonuses(workerId: _worker.id),
      ]);
      _salary = results[0] as SalarySummary;
      _payments = results[1] as List<Payment>;
      _fines = results[2] as List<FineCharge>;
      _bonuses = results[3] as List<Bonus>;
    } catch (_) {}
    if (mounted) setState(() => _loading = false);
  }

  String _money(double n) => '${NumberFormat('#,###', 'en_US').format(n)} so\'m';

  Future<void> _editSalary() async {
    final ctrl = TextEditingController(text: _worker.baseSalary.toStringAsFixed(0));
    final result = await showDialog<double>(
      context: context,
      builder: (_) => AlertDialog(
        title: const Text('Asosiy ish haqi'),
        content: TextField(
          controller: ctrl,
          keyboardType: TextInputType.number,
          decoration: const InputDecoration(labelText: 'Summa'),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context), child: const Text('Bekor')),
          ElevatedButton(onPressed: () => Navigator.pop(context, double.tryParse(ctrl.text)), child: const Text('Saqlash')),
        ],
      ),
    );
    if (result == null) return;
    try {
      await ApiService.adminUpdateBaseSalary(_worker.id, result);
      showSnack(context, 'Yangilandi');
      _load();
    } catch (e) {
      showSnack(context, 'Xatolik', error: true);
    }
  }

  Future<void> _addPayment() async {
    final amountCtrl = TextEditingController();
    final noteCtrl = TextEditingController();
    final now = DateTime.now();
    final result = await showDialog<bool>(
      context: context,
      builder: (_) => AlertDialog(
        title: const Text('To\'lov qo\'shish'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(controller: amountCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Summa')),
            const SizedBox(height: 12),
            TextField(controller: noteCtrl, decoration: const InputDecoration(labelText: 'Izoh')),
          ],
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context), child: const Text('Bekor')),
          ElevatedButton(onPressed: () => Navigator.pop(context, true), child: const Text('Qo\'shish')),
        ],
      ),
    );
    if (result != true) return;
    try {
      await ApiService.adminCreatePayment(
        userId: _worker.id,
        amount: double.tryParse(amountCtrl.text) ?? 0,
        note: noteCtrl.text.isEmpty ? null : noteCtrl.text,
      );
      showSnack(context, 'To\'lov qo\'shildi');
      _load();
    } catch (e) {
      showSnack(context, 'Xatolik', error: true);
    }
  }

  Future<void> _deleteWorker() async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (_) => AlertDialog(
        title: const Text('O\'chirishni tasdiqlang'),
        content: Text('${_worker.fullName} o\'chirilsinmi? Barcha ma\'lumotlar o\'chib ketadi.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context, false), child: const Text('Bekor')),
          TextButton(onPressed: () => Navigator.pop(context, true), style: TextButton.styleFrom(foregroundColor: AppColors.danger), child: const Text('O\'chirish')),
        ],
      ),
    );
    if (ok != true) return;
    try {
      await ApiService.adminDeleteWorker(_worker.id);
      showSnack(context, 'Xodim o\'chirildi');
      Navigator.pop(context, true);
    } catch (e) {
      showSnack(context, 'Xatolik', error: true);
    }
  }

  Future<void> _enrollFace() async {
    final picker = ImagePicker();
    final file = await picker.pickImage(source: ImageSource.camera, imageQuality: 80, maxWidth: 1024);
    if (file == null) return;
    setState(() => _loading = true);
    try {
      final result = await ApiService.adminEnrollFace(workerId: _worker.id, photo: File(file.path));
      showSnack(context, result['message'] ?? 'Yuz muvaffaqiyatli qo\'shildi');
      await _load();
    } catch (e) {
      showSnack(context, ApiClient.I.errorMessage(e), error: true);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _resetFace() async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (_) => AlertDialog(
        title: const Text('Yuzni almashtirish'),
        content: const Text('Avval eski yuz ma\'lumoti o\'chiriladi. Davom etasizmi?'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context, false), child: const Text('Bekor')),
          ElevatedButton(onPressed: () => Navigator.pop(context, true), child: const Text('Davom etish')),
        ],
      ),
    );
    if (ok != true) return;
    try {
      await ApiService.adminDeleteFace(_worker.id);
      final picker = ImagePicker();
      final file = await picker.pickImage(source: ImageSource.camera, imageQuality: 80, maxWidth: 1024);
      if (file == null) {
        showSnack(context, 'Yuz o\'chirildi, yangi rasm tanlanmadi');
        await _load();
        return;
      }
      setState(() => _loading = true);
      final result = await ApiService.adminEnrollFace(workerId: _worker.id, photo: File(file.path));
      showSnack(context, result['message'] ?? 'Yuz muvaffaqiyatli yangilandi');
      await _load();
    } catch (e) {
      showSnack(context, ApiClient.I.errorMessage(e), error: true);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: Text(_worker.fullName)),
      body: _loading
          ? const LoadingView()
          : RefreshIndicator(
              color: AppColors.indigo,
              onRefresh: _load,
              child: ListView(
                padding: const EdgeInsets.all(16),
                children: [
                  _profileCard(),
                  const SizedBox(height: 16),
                  _tabBar(),
                  const SizedBox(height: 16),
                  if (_tab == 0) _salaryTab(),
                  if (_tab == 1) _paymentsTab(),
                  if (_tab == 2) _finesTab(),
                ],
              ),
            ),
    );
  }

  Widget _profileCard() {
    return SectionCard(
      padding: const EdgeInsets.all(16),
      child: Column(
        children: [
          CircleAvatar(
            radius: 36,
            backgroundColor: AppColors.cardDark,
            child: Text(
              _worker.fullName.isNotEmpty ? _worker.fullName[0].toUpperCase() : '?',
              style: const TextStyle(color: AppColors.indigoSoft, fontSize: 28, fontWeight: FontWeight.w700),
            ),
          ),
          const SizedBox(height: 10),
          Text(_worker.fullName, style: const TextStyle(color: AppColors.text, fontSize: 20, fontWeight: FontWeight.w700)),
          if (_worker.phoneNumber != null)
            Text(_worker.phoneNumber!, style: const TextStyle(color: AppColors.muted)),
          const SizedBox(height: 8),
          Wrap(
            spacing: 6,
            runSpacing: 4,
            alignment: WrapAlignment.center,
            children: [
              if (_worker.isOnShift) AppBadge('Smenada', color: AppColors.success),
              if (!_worker.isOnShift) AppBadge('Smenada emas', color: AppColors.muted),
              if (_worker.faceEnrolled) AppBadge('Yuz \u2713', color: AppColors.success) else AppBadge('Yuz \u2717', color: AppColors.warning),
              if (_worker.positionName != null) AppBadge(_worker.positionName!, color: AppColors.indigoSoft),
              if (_worker.departmentName != null) AppBadge(_worker.departmentName!, color: AppColors.info),
            ],
          ),
          const SizedBox(height: 16),
          Row(
            children: [
              Expanded(
                child: OutlinedButton.icon(
                  onPressed: _editSalary,
                  icon: const Icon(Icons.payments, size: 16),
                  label: Text('Maosh: ${_money(_worker.baseSalary)}', overflow: TextOverflow.ellipsis),
                  style: OutlinedButton.styleFrom(foregroundColor: AppColors.success, side: const BorderSide(color: AppColors.success)),
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              Expanded(
                child: OutlinedButton.icon(
                  onPressed: _worker.faceEnrolled ? _resetFace : _enrollFace,
                  icon: Icon(_worker.faceEnrolled ? Icons.face_retouching_natural : Icons.face, size: 16),
                  label: Text(_worker.faceEnrolled ? 'Yuzni almashtirish' : 'Yuz qo\'shish'),
                  style: OutlinedButton.styleFrom(foregroundColor: AppColors.indigoSoft, side: const BorderSide(color: AppColors.indigoSoft)),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: OutlinedButton.icon(
                  onPressed: _deleteWorker,
                  icon: const Icon(Icons.delete, size: 16),
                  label: const Text('O\'chirish'),
                  style: OutlinedButton.styleFrom(foregroundColor: AppColors.danger, side: const BorderSide(color: AppColors.danger)),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  Widget _tabBar() {
    return Container(
      padding: const EdgeInsets.all(4),
      decoration: BoxDecoration(color: AppColors.surfaceDark, borderRadius: BorderRadius.circular(12), border: Border.all(color: AppColors.border)),
      child: Row(
        children: [
          Expanded(child: _seg(0, 'Maosh', Icons.account_balance_wallet)),
          Expanded(child: _seg(1, 'To\'lovlar', Icons.payment)),
          Expanded(child: _seg(2, 'Jarimalar', Icons.block)),
        ],
      ),
    );
  }

  Widget _seg(int idx, String label, IconData icon) {
    final active = _tab == idx;
    return GestureDetector(
      onTap: () => setState(() => _tab = idx),
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 180),
        padding: const EdgeInsets.symmetric(vertical: 10),
        decoration: BoxDecoration(color: active ? AppColors.indigo : Colors.transparent, borderRadius: BorderRadius.circular(10)),
        child: Row(mainAxisAlignment: MainAxisAlignment.center, children: [
          Icon(icon, size: 16, color: active ? Colors.white : AppColors.muted),
          const SizedBox(width: 6),
          Flexible(child: Text(label, style: TextStyle(color: active ? Colors.white : AppColors.muted, fontWeight: FontWeight.w600, fontSize: 12), overflow: TextOverflow.ellipsis)),
        ]),
      ),
    );
  }

  Widget _salaryTab() {
    if (_salary == null) return const EmptyState(icon: Icons.account_balance_wallet, message: 'Maosh ma\'lumotlari yo\'q');
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Container(
          padding: const EdgeInsets.all(20),
          decoration: BoxDecoration(gradient: const LinearGradient(colors: [AppColors.indigo, AppColors.indigoSoft]), borderRadius: BorderRadius.circular(18)),
          child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            const Text('JAMI ISH HAQI', style: TextStyle(color: Colors.white70, fontSize: 12, fontWeight: FontWeight.w600)),
            const SizedBox(height: 4),
            Text(_money(_salary!.total), style: const TextStyle(color: AppColors.text, fontSize: 24, fontWeight: FontWeight.w800)),
            const SizedBox(height: 8),
            _infoRow('Asosiy', _money(_salary!.baseSalary)),
            _infoRow('Bonuslar', _money(_salary!.bonuses), color: AppColors.success),
            _infoRow('Jarimalar', _money(_salary!.fines), color: AppColors.danger),
            _infoRow('To\'langan', _money(_salary!.paid), color: AppColors.info),
            const Divider(color: Colors.white24),
            _infoRow('Qolgan', _money(_salary!.remaining), bold: true),
          ]),
        ),
      ],
    );
  }

  Widget _infoRow(String label, String value, {Color color = Colors.white70, bool bold = false}) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 2),
      child: Row(mainAxisAlignment: MainAxisAlignment.spaceBetween, children: [
        Text(label, style: TextStyle(color: color, fontSize: 13)),
        Text(value, style: TextStyle(color: color, fontSize: 13, fontWeight: bold ? FontWeight.w700 : FontWeight.w400)),
      ]),
    );
  }

  Widget _paymentsTab() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        ElevatedButton.icon(
          onPressed: _addPayment,
          icon: const Icon(Icons.add, size: 18),
          label: const Text('To\'lov qo\'shish'),
          style: ElevatedButton.styleFrom(backgroundColor: AppColors.indigo),
        ),
        const SizedBox(height: 12),
        if (_payments.isEmpty)
          const EmptyState(icon: Icons.payment, message: 'To\'lovlar yo\'q')
        else
          ..._payments.map((p) => Padding(
            padding: const EdgeInsets.only(bottom: 8),
            child: SectionCard(
              padding: const EdgeInsets.all(12),
              child: Row(children: [
                Container(padding: const EdgeInsets.all(8), decoration: BoxDecoration(color: AppColors.info.withOpacity(0.15), borderRadius: BorderRadius.circular(8)),
                  child: const Icon(Icons.payment, color: AppColors.info, size: 18)),
                const SizedBox(width: 12),
                Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                  Text(_money(p.amount), style: const TextStyle(color: AppColors.text, fontWeight: FontWeight.w700)),
                  Text('${p.month ?? ''} ${p.year ?? ''}'.trim(), style: const TextStyle(color: AppColors.muted, fontSize: 12)),
                ])),
                Text(p.paymentDate?.toString().substring(0, 10) ?? '', style: const TextStyle(color: AppColors.muted, fontSize: 12)),
              ]),
            ),
          )),
      ],
    );
  }

  Widget _finesTab() {
    if (_fines.isEmpty && _bonuses.isEmpty) return const EmptyState(icon: Icons.block, message: 'Jarimalar yo\'q');
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        ..._fines.map((f) => Padding(
          padding: const EdgeInsets.only(bottom: 8),
          child: SectionCard(
            padding: const EdgeInsets.all(12),
            child: Row(children: [
              Container(padding: const EdgeInsets.all(8), decoration: BoxDecoration(color: AppColors.danger.withOpacity(0.15), borderRadius: BorderRadius.circular(8)),
                child: const Icon(Icons.block, color: AppColors.danger, size: 18)),
              const SizedBox(width: 12),
              Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                Text(f.reason ?? f.fineType ?? 'Jarima', style: const TextStyle(color: AppColors.text, fontWeight: FontWeight.w600)),
                Text(f.chargedDate?.toString().substring(0, 10) ?? '', style: const TextStyle(color: AppColors.muted, fontSize: 12)),
              ])),
              Text('-${_money(f.amount)}', style: const TextStyle(color: AppColors.danger, fontWeight: FontWeight.w800)),
            ]),
          ),
        )),
      ],
    );
  }
}