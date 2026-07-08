import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:intl/intl.dart';
import '../../api/api_service.dart';
import '../../models/models.dart';
import '../../theme/app_theme.dart';
import '../../theme/responsive.dart';
import '../../widgets/common.dart';
import '../../l10n/app_l10n.dart';
import 'admin_worker_detail_screen.dart';
import 'notifications_screen.dart';

class AdminWorkersScreen extends StatefulWidget {
  const AdminWorkersScreen({super.key});
  @override
  State<AdminWorkersScreen> createState() => _AdminWorkersScreenState();
}

class _AdminWorkersScreenState extends State<AdminWorkersScreen> {
  List<WorkerDetail> _workers = [];
  List<DepartmentPublic> _departments = [];
  List<PositionPublic> _positions = [];
  bool _loading = true;
  String _search = '';

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final results = await Future.wait([
        ApiService.adminWorkers(search: _search.isNotEmpty ? _search : null),
        ApiService.adminDepartments(),
        ApiService.adminPositions(),
      ]);
      _workers = results[0] as List<WorkerDetail>;
      _departments = results[1] as List<DepartmentPublic>;
      _positions = results[2] as List<PositionPublic>;
    } catch (_) {
      _workers = [];
    }
    if (mounted) setState(() => _loading = false);
  }

  String _money(double n) {
    if (n == 0) return '-';
    return '${NumberFormat('#,###', 'en_US').format(n)} so\'m';
  }

  Future<void> _addWorker() async {
    final result = await Navigator.of(context).push<bool>(
      MaterialPageRoute(builder: (_) => _CreateWorkerScreen(departments: _departments, positions: _positions)),
    );
    if (result == true) _load();
  }

  @override
  Widget build(BuildContext context) {
    final total = _workers.length;
    final onDuty = _workers.where((w) => w.isOnShift).length;
    final r = R.of(context);

    return Scaffold(
      backgroundColor: AppColors.bg,
      floatingActionButton: FloatingActionButton(
        backgroundColor: AppColors.primary,
        onPressed: _addWorker,
        child: const Icon(Icons.person_add, color: Colors.white),
      ),
      body: SafeArea(
        child: RefreshIndicator(
          color: AppColors.primary,
          onRefresh: _load,
          child: ResponsiveContent(
            child: ListView(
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

              // Search
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 2),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: AppColors.border),
                ),
                child: Row(
                  children: [
                    const Icon(Icons.search, color: AppColors.textSubtle, size: 22),
                    const SizedBox(width: 8),
                    Expanded(
                      child: TextField(
                        style: const TextStyle(color: AppColors.text),
                        decoration: InputDecoration(
                          hintText: t(context, 'search_employees'),
                          hintStyle: const TextStyle(color: AppColors.textSubtle, fontSize: 14),
                          border: InputBorder.none,
                          enabledBorder: InputBorder.none,
                          focusedBorder: InputBorder.none,
                          filled: false,
                          contentPadding: const EdgeInsets.symmetric(vertical: 14),
                        ),
                        onChanged: (v) {
                          _search = v;
                          _load();
                        },
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 18),

              // Stats: total + on duty
              Row(
                children: [
                  Expanded(child: _topStat(label: t(context, 'total_staff').toUpperCase(), value: '$total', dark: true, icon: Icons.people_alt_outlined)),
                  const SizedBox(width: 12),
                  Expanded(child: _topStat(label: t(context, 'on_duty'), value: '$onDuty', dark: false, icon: Icons.check_circle_outline)),
                ],
              ),
              const SizedBox(height: 24),

              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text(t(context, 'employees'),
                      style: const TextStyle(color: AppColors.text, fontSize: 18, fontWeight: FontWeight.w800)),
                  TextButton.icon(
                    onPressed: () {},
                    icon: const Icon(Icons.filter_list, size: 16),
                    label: Text(t(context, 'filter')),
                  ),
                ],
              ),
              const SizedBox(height: 8),

              if (_loading)
                const Padding(padding: EdgeInsets.symmetric(vertical: 40), child: LoadingView())
              else if (_workers.isEmpty)
                EmptyState(icon: Icons.people_outline, message: t(context, 'employees_not_found'))
              else
                ..._workers.map((w) => Padding(
                      padding: const EdgeInsets.only(bottom: 10),
                      child: _workerCard(w),
                    )),
            ],
          ),
          ),
        ),
      ),
    );
  }

  Widget _topStat({required String label, required String value, required bool dark, required IconData icon}) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: dark ? AppColors.primary : Colors.white,
        borderRadius: BorderRadius.circular(18),
        border: dark ? null : Border.all(color: AppColors.border),
        boxShadow: dark
            ? [BoxShadow(color: AppColors.primary.withOpacity(0.25), blurRadius: 16, offset: const Offset(0, 6))]
            : const [BoxShadow(color: Color(0x0A0F172A), blurRadius: 14, offset: Offset(0, 4))],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                padding: const EdgeInsets.all(7),
                decoration: BoxDecoration(
                  color: dark ? Colors.white.withOpacity(0.18) : AppColors.successSoft,
                  borderRadius: BorderRadius.circular(10),
                ),
                child: Icon(icon, size: 16, color: dark ? Colors.white : AppColors.success),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  label,
                  style: TextStyle(
                    color: dark ? Colors.white70 : AppColors.textMuted,
                    fontSize: 11,
                    fontWeight: FontWeight.w700,
                    letterSpacing: 1.1,
                  ),
                  overflow: TextOverflow.ellipsis,
                ),
              ),
            ],
          ),
          const SizedBox(height: 14),
          Text(
            value,
            style: TextStyle(
              color: dark ? Colors.white : AppColors.primary,
              fontSize: 30,
              fontWeight: FontWeight.w800,
              height: 1.0,
            ),
          ),
        ],
      ),
    );
  }

  Widget _workerCard(WorkerDetail w) {
    final isActive = w.isOnShift;
    final badgeText = !w.faceEnrolled
        ? t(context, 'offline').toUpperCase()
        : (isActive ? t(context, 'active').toUpperCase() : t(context, 'late').toUpperCase());
    final badgeColor = !w.faceEnrolled
        ? AppColors.textMuted
        : (isActive ? AppColors.success : AppColors.warning);

    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppColors.border),
        boxShadow: const [BoxShadow(color: Color(0x080F172A), blurRadius: 10, offset: Offset(0, 3))],
      ),
      child: Material(
        color: Colors.transparent,
        child: InkWell(
          borderRadius: BorderRadius.circular(16),
          onTap: () async {
            final refresh = await Navigator.push(context, MaterialPageRoute(builder: (_) => AdminWorkerDetailScreen(worker: w)));
            if (refresh == true) _load();
          },
          child: Padding(
            padding: const EdgeInsets.all(14),
            child: Row(
              children: [
                Stack(
                  children: [
                    CircleAvatar(
                      radius: 26,
                      backgroundColor: AppColors.primaryTint,
                      child: Text(
                        w.fullName.isNotEmpty ? w.fullName[0].toUpperCase() : '?',
                        style: const TextStyle(color: AppColors.primary, fontSize: 20, fontWeight: FontWeight.w700),
                      ),
                    ),
                    Positioned(
                      right: 0,
                      bottom: 0,
                      child: Container(
                        width: 14,
                        height: 14,
                        decoration: BoxDecoration(
                          color: badgeColor,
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
                      Text(w.fullName,
                          style: const TextStyle(color: AppColors.text, fontWeight: FontWeight.w700, fontSize: 15),
                          overflow: TextOverflow.ellipsis),
                      const SizedBox(height: 3),
                      Text(
                        w.positionName ?? w.departmentName ?? w.phoneNumber ?? '—',
                        style: const TextStyle(color: AppColors.textMuted, fontSize: 12),
                        overflow: TextOverflow.ellipsis,
                      ),
                      if (w.baseSalary > 0) ...[
                        const SizedBox(height: 4),
                        Text(_money(w.baseSalary),
                            style: const TextStyle(color: AppColors.success, fontSize: 11, fontWeight: FontWeight.w700)),
                      ],
                    ],
                  ),
                ),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                  decoration: BoxDecoration(
                    color: badgeColor.withOpacity(0.12),
                    borderRadius: BorderRadius.circular(999),
                  ),
                  child: Text(badgeText,
                      style: TextStyle(color: badgeColor, fontSize: 10, fontWeight: FontWeight.w800, letterSpacing: 0.5)),
                ),
                const SizedBox(width: 4),
                const Icon(Icons.chevron_right, color: AppColors.textSubtle, size: 20),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _CreateWorkerScreen extends StatefulWidget {
  final List<DepartmentPublic> departments;
  final List<PositionPublic> positions;
  const _CreateWorkerScreen({required this.departments, required this.positions});
  @override
  State<_CreateWorkerScreen> createState() => _CreateWorkerScreenState();
}

class _CreateWorkerScreenState extends State<_CreateWorkerScreen> {
  final _nameCtrl = TextEditingController();
  final _phoneCtrl = TextEditingController(text: '+998');
  final _salaryCtrl = TextEditingController();
  final _passwordCtrl = TextEditingController(text: '1234');
  int? _departmentId;
  int? _positionId;
  bool _loading = false;
  bool _obscurePass = false;

  Future<void> _submit() async {
    if (_nameCtrl.text.trim().isEmpty || _phoneCtrl.text.trim().isEmpty) {
      showSnack(context, t(context, 'name_phone_required'), error: true);
      return;
    }
    final phone = _phoneCtrl.text.trim();
    final password = _passwordCtrl.text.trim().isEmpty ? '1234' : _passwordCtrl.text.trim();
    setState(() => _loading = true);
    try {
      await ApiService.adminCreateWorker(
        fullName: _nameCtrl.text.trim(),
        phoneNumber: phone,
        password: password,
        departmentId: _departmentId,
        positionId: _positionId,
        baseSalary: double.tryParse(_salaryCtrl.text) ?? 0,
      );
      if (!mounted) return;
      await _showCredentialsDialog(phone, password);
      if (!mounted) return;
      Navigator.pop(context, true);
    } catch (e) {
      if (!mounted) return;
      showSnack(context, t(context, 'error'), error: true);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _showCredentialsDialog(String phone, String password) async {
    await showDialog<void>(
      context: context,
      barrierDismissible: false,
      builder: (dialogCtx) => AlertDialog(
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
        title: Row(
          children: [
            Container(
              padding: const EdgeInsets.all(8),
              decoration: BoxDecoration(
                color: AppColors.successSoft,
                borderRadius: BorderRadius.circular(10),
              ),
              child: const Icon(Icons.check_circle, color: AppColors.success),
            ),
            const SizedBox(width: 10),
            Expanded(child: Text(t(context, 'worker_credentials_title'))),
          ],
        ),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(t(context, 'worker_credentials_msg'),
                style: const TextStyle(color: AppColors.textMuted, fontSize: 13)),
            const SizedBox(height: 14),
            _credRow(Icons.phone, t(context, 'phone'), phone),
            const SizedBox(height: 10),
            _credRow(Icons.lock_outline, t(context, 'password_label'), password),
          ],
        ),
        actions: [
          TextButton.icon(
            onPressed: () async {
              await Clipboard.setData(ClipboardData(text: '$phone / $password'));
              if (!mounted) return;
              showSnack(context, t(context, 'copied'));
            },
            icon: const Icon(Icons.copy, size: 16),
            label: Text(t(context, 'copy')),
          ),
          ElevatedButton(
            onPressed: () => Navigator.pop(dialogCtx),
            child: Text(t(context, 'done')),
          ),
        ],
      ),
    );
  }

  Widget _credRow(IconData icon, String label, String value) {
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: AppColors.bg,
        borderRadius: BorderRadius.circular(12),
      ),
      child: Row(
        children: [
          Icon(icon, size: 18, color: AppColors.primary),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(label,
                    style: const TextStyle(color: AppColors.textMuted, fontSize: 11, fontWeight: FontWeight.w600)),
                const SizedBox(height: 2),
                Text(value,
                    style: const TextStyle(color: AppColors.text, fontSize: 15, fontWeight: FontWeight.w700)),
              ],
            ),
          ),
          IconButton(
            icon: const Icon(Icons.copy, size: 16, color: AppColors.textMuted),
            onPressed: () async {
              await Clipboard.setData(ClipboardData(text: value));
              if (!mounted) return;
              showSnack(context, t(context, 'copied'));
            },
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.bg,
      appBar: AppBar(title: Text(t(context, 'new_employee'))),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            TextField(
              controller: _nameCtrl,
              decoration: InputDecoration(labelText: t(context, 'full_name'), hintText: 'Ali Valiyev'),
            ),
            const SizedBox(height: 14),
            TextField(
              controller: _phoneCtrl,
              keyboardType: TextInputType.phone,
              decoration: InputDecoration(labelText: t(context, 'phone'), hintText: '+998901234567'),
            ),
            const SizedBox(height: 14),
            if (widget.departments.isNotEmpty)
              DropdownButtonFormField<int>(
                initialValue: _departmentId,
                decoration: InputDecoration(labelText: t(context, 'department')),
                items: widget.departments.map((d) => DropdownMenuItem(value: d.id, child: Text(d.name))).toList(),
                onChanged: (v) => setState(() => _departmentId = v),
              ),
            if (widget.positions.isNotEmpty) ...[
              const SizedBox(height: 14),
              DropdownButtonFormField<int>(
                initialValue: _positionId,
                decoration: InputDecoration(labelText: t(context, 'position')),
                items: widget.positions.map((p) => DropdownMenuItem(value: p.id, child: Text(p.name))).toList(),
                onChanged: (v) => setState(() => _positionId = v),
              ),
            ],
            const SizedBox(height: 14),
            TextField(
              controller: _salaryCtrl,
              keyboardType: TextInputType.number,
              decoration: InputDecoration(labelText: t(context, 'base_salary'), hintText: '0'),
            ),
            const SizedBox(height: 14),
            TextField(
              controller: _passwordCtrl,
              obscureText: _obscurePass,
              decoration: InputDecoration(
                labelText: t(context, 'password_label'),
                hintText: '1234',
                helperText: t(context, 'default_password_hint'),
                helperMaxLines: 2,
                prefixIcon: const Icon(Icons.lock_outline, color: AppColors.textMuted),
                suffixIcon: IconButton(
                  icon: Icon(_obscurePass ? Icons.visibility_off : Icons.visibility, color: AppColors.textMuted),
                  onPressed: () => setState(() => _obscurePass = !_obscurePass),
                ),
              ),
            ),
            const SizedBox(height: 24),
            PrimaryButton(label: t(context, 'add'), icon: Icons.person_add, onPressed: _submit, loading: _loading),
          ],
        ),
      ),
    );
  }
}
