import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import '../../api/api_client.dart';
import '../../api/api_service.dart';
import '../../models/models.dart';
import '../../l10n/app_l10n.dart';
import '../../theme/app_theme.dart';
import '../../widgets/common.dart';

class RequestsScreen extends StatefulWidget {
  const RequestsScreen({super.key});
  @override
  State<RequestsScreen> createState() => _RequestsScreenState();
}

class _RequestsScreenState extends State<RequestsScreen> {
  List<ExtraWorkRequest> _items = [];
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      _items = await ApiService.myRequests();
    } catch (_) {}
    if (mounted) setState(() => _loading = false);
  }

  static const _statusColor = {
    'pending': AppColors.warning,
    'approved': AppColors.success,
    'rejected': AppColors.danger,
  };
  String _label(BuildContext context, String s) {
    switch (s) {
      case 'approved':
        return t(context, 'request_status_approved');
      case 'rejected':
        return t(context, 'request_status_rejected');
      default:
        return t(context, 'request_status_pending');
    }
  }

  Future<void> _openCreate() async {
    final created = await Navigator.of(context).push<bool>(
      MaterialPageRoute(builder: (_) => const _CreateRequestScreen()),
    );
    if (created == true) _load();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text(t(context, 'my_requests')),
        actions: [
          IconButton(icon: const Icon(Icons.add), onPressed: _openCreate),
        ],
      ),
      floatingActionButton: FloatingActionButton.extended(
        backgroundColor: AppColors.primary,
        icon: const Icon(Icons.add),
        label: Text(t(context, 'new_btn')),
        onPressed: _openCreate,
      ),
      body: RefreshIndicator(
        color: AppColors.indigo,
        onRefresh: _load,
        child: _loading
            ? const LoadingView()
            : _items.isEmpty
                ? EmptyState(icon: Icons.assignment_outlined, message: t(context, 'my_requests_empty'))
                : ListView.separated(
                    padding: const EdgeInsets.all(16),
                    itemCount: _items.length,
                    separatorBuilder: (_, __) => const SizedBox(height: 10),
                    itemBuilder: (_, i) {
                      final r = _items[i];
                      final color = _statusColor[r.status] ?? AppColors.muted;
                      final label = _label(context, r.status);
                      return SectionCard(
                        padding: const EdgeInsets.all(14),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                Expanded(
                                  child: Text(r.requestDate,
                                      style: const TextStyle(color: AppColors.text, fontWeight: FontWeight.w700)),
                                ),
                                AppBadge(label, color: color),
                              ],
                            ),
                            const SizedBox(height: 8),
                            Text(r.description, style: const TextStyle(color: AppColors.muted, fontSize: 13)),
                            if (r.startTime != null && r.endTime != null) ...[
                              const SizedBox(height: 8),
                              Row(
                                children: [
                                  const Icon(Icons.access_time, color: AppColors.muted, size: 14),
                                  const SizedBox(width: 6),
                                  Text(
                                    '${r.startTime!.substring(0, 5)} — ${r.endTime!.substring(0, 5)}',
                                    style: const TextStyle(color: AppColors.muted, fontSize: 12),
                                  ),
                                ],
                              ),
                            ],
                          ],
                        ),
                      );
                    },
                  ),
      ),
    );
  }
}

class _CreateRequestScreen extends StatefulWidget {
  const _CreateRequestScreen();
  @override
  State<_CreateRequestScreen> createState() => _CreateRequestScreenState();
}

class _CreateRequestScreenState extends State<_CreateRequestScreen> {
  final _descCtrl = TextEditingController();
  DateTime _date = DateTime.now();
  TimeOfDay _start = const TimeOfDay(hour: 9, minute: 0);
  TimeOfDay _end = const TimeOfDay(hour: 18, minute: 0);
  bool _loading = false;

  String _fmtDate(DateTime d) => DateFormat('yyyy-MM-dd').format(d);
  String _fmtTime(TimeOfDay t) => '${t.hour.toString().padLeft(2, '0')}:${t.minute.toString().padLeft(2, '0')}:00';

  Future<void> _submit() async {
    if (_descCtrl.text.trim().isEmpty) {
      showSnack(context, t(context, 'description_required'), error: true);
      return;
    }
    setState(() => _loading = true);
    try {
      await ApiService.createRequest(
        description: _descCtrl.text.trim(),
        requestDate: _fmtDate(_date),
        startTime: _fmtTime(_start),
        endTime: _fmtTime(_end),
      );
      if (!mounted) return;
      showSnack(context, t(context, 'request_sent'));
      Navigator.pop(context, true);
    } catch (e) {
      if (!mounted) return;
      showSnack(context, ApiClient.I.errorMessage(e), error: true);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _pickDate() async {
    final d = await showDatePicker(
      context: context,
      initialDate: _date,
      firstDate: DateTime.now().subtract(const Duration(days: 7)),
      lastDate: DateTime.now().add(const Duration(days: 90)),
    );
    if (d != null) setState(() => _date = d);
  }

  Future<void> _pickTime(bool start) async {
    final t = await showTimePicker(context: context, initialTime: start ? _start : _end);
    if (t != null) setState(() => start ? _start = t : _end = t);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: Text(t(context, 'title_new_request'))),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              TextField(
                controller: _descCtrl,
                maxLines: 4,
                style: const TextStyle(color: AppColors.text),
                decoration: InputDecoration(
                  labelText: t(context, 'description'),
                  alignLabelWithHint: true,
                ),
              ),
              const SizedBox(height: 14),
              _picker(label: t(context, 'date'), value: _fmtDate(_date), icon: Icons.calendar_today, onTap: _pickDate),
              const SizedBox(height: 10),
              Row(
                children: [
                  Expanded(child: _picker(label: t(context, 'start'), value: '${_start.hour.toString().padLeft(2, '0')}:${_start.minute.toString().padLeft(2, '0')}', icon: Icons.schedule, onTap: () => _pickTime(true))),
                  const SizedBox(width: 10),
                  Expanded(child: _picker(label: t(context, 'end'), value: '${_end.hour.toString().padLeft(2, '0')}:${_end.minute.toString().padLeft(2, '0')}', icon: Icons.schedule, onTap: () => _pickTime(false))),
                ],
              ),
              const SizedBox(height: 24),
              PrimaryButton(label: t(context, 'send'), icon: Icons.send, onPressed: _submit, loading: _loading),
            ],
          ),
        ),
      ),
    );
  }

  Widget _picker({required String label, required String value, required IconData icon, required VoidCallback onTap}) {
    return Material(
      color: AppColors.surfaceDark,
      borderRadius: BorderRadius.circular(10),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(10),
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(10),
            border: Border.all(color: AppColors.border),
          ),
          child: Row(
            children: [
              Icon(icon, color: AppColors.muted, size: 18),
              const SizedBox(width: 10),
              Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(label, style: const TextStyle(color: AppColors.muted, fontSize: 12)),
                  const SizedBox(height: 2),
                  Text(value, style: const TextStyle(color: AppColors.text, fontWeight: FontWeight.w600)),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}
