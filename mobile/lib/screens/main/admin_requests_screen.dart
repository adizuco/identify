import 'package:flutter/material.dart';
import '../../api/api_service.dart';
import '../../l10n/app_l10n.dart';
import '../../models/models.dart';
import '../../theme/app_theme.dart';
import '../../theme/responsive.dart';
import '../../widgets/common.dart';

class AdminRequestsScreen extends StatefulWidget {
  const AdminRequestsScreen({super.key});
  @override
  State<AdminRequestsScreen> createState() => _AdminRequestsScreenState();
}

class _AdminRequestsScreenState extends State<AdminRequestsScreen> with SingleTickerProviderStateMixin {
  late final TabController _tabCtrl;
  List<ExtraWorkRequest> _all = [];
  Map<int, WorkerDetail> _workers = {};
  bool _loading = true;

  static const _tabs = ['pending', 'approved', 'rejected'];

  @override
  void initState() {
    super.initState();
    _tabCtrl = TabController(length: 3, vsync: this);
    _load();
  }

  @override
  void dispose() {
    _tabCtrl.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      final results = await Future.wait([
        ApiService.adminRequests(),
        ApiService.adminWorkers(),
      ]);
      _all = results[0] as List<ExtraWorkRequest>;
      // Newest first
      _all.sort((a, b) => b.createdAt.compareTo(a.createdAt));
      final workerList = results[1] as List<WorkerDetail>;
      _workers = {for (var w in workerList) w.id: w};
    } catch (_) {
      _all = [];
    }
    if (mounted) setState(() => _loading = false);
  }

  Future<void> _updateStatus(int requestId, String status) async {
    try {
      await ApiService.adminUpdateRequest(requestId, status);
      if (!mounted) return;
      showSnack(context, status == 'approved' ? t(context, 'request_approved') : t(context, 'request_rejected'));
      // Switch to the tab where the request now lives
      final idx = _tabs.indexOf(status);
      if (idx >= 0) _tabCtrl.animateTo(idx);
      _load();
    } catch (e) {
      if (mounted) showSnack(context, t(context, 'error'), error: true);
    }
  }

  Color _statusColor(String s) {
    switch (s) {
      case 'approved':
        return AppColors.success;
      case 'rejected':
        return AppColors.danger;
      default:
        return AppColors.warning;
    }
  }

  String _statusLabel(BuildContext context, String s) {
    switch (s) {
      case 'approved':
        return t(context, 'request_status_approved');
      case 'rejected':
        return t(context, 'request_status_rejected');
      default:
        return t(context, 'request_status_pending');
    }
  }

  @override
  Widget build(BuildContext context) {
    final r = R.of(context);
    final pending = _all.where((x) => x.status == 'pending').toList();
    final approved = _all.where((x) => x.status == 'approved').toList();
    final rejected = _all.where((x) => x.status == 'rejected').toList();

    return Scaffold(
      backgroundColor: AppColors.bg,
      appBar: AppBar(
        title: Text(t(context, 'tab_requests_admin')),
        bottom: PreferredSize(
          preferredSize: const Size.fromHeight(56),
          child: Padding(
            padding: EdgeInsets.fromLTRB(r.hPad, 0, r.hPad, 12),
            child: Container(
              padding: const EdgeInsets.all(4),
              decoration: BoxDecoration(
                color: Colors.white,
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: AppColors.border),
              ),
              child: TabBar(
                controller: _tabCtrl,
                indicator: BoxDecoration(
                  color: AppColors.primary,
                  borderRadius: BorderRadius.circular(10),
                ),
                indicatorSize: TabBarIndicatorSize.tab,
                dividerColor: Colors.transparent,
                labelColor: Colors.white,
                unselectedLabelColor: AppColors.textMuted,
                labelStyle: const TextStyle(fontWeight: FontWeight.w700, fontSize: 13),
                unselectedLabelStyle: const TextStyle(fontWeight: FontWeight.w600, fontSize: 13),
                tabs: [
                  Tab(text: '${t(context, 'request_status_pending')} (${pending.length})'),
                  Tab(text: '${t(context, 'request_status_approved')} (${approved.length})'),
                  Tab(text: '${t(context, 'request_status_rejected')} (${rejected.length})'),
                ],
              ),
            ),
          ),
        ),
      ),
      body: _loading
          ? const LoadingView()
          : RefreshIndicator(
              color: AppColors.primary,
              onRefresh: _load,
              child: TabBarView(
                controller: _tabCtrl,
                children: [
                  _list(pending),
                  _list(approved),
                  _list(rejected),
                ],
              ),
            ),
    );
  }

  Widget _list(List<ExtraWorkRequest> items) {
    final r = R.of(context);
    if (items.isEmpty) {
      return ListView(
        children: [
          SizedBox(height: r.screenH * 0.2),
          EmptyState(icon: Icons.assignment_outlined, message: t(context, 'no_requests')),
        ],
      );
    }
    return ResponsiveContent(
      child: ListView.separated(
        padding: EdgeInsets.fromLTRB(r.hPad, 12, r.hPad, 24),
        itemCount: items.length,
        separatorBuilder: (_, __) => SizedBox(height: r.gap),
        itemBuilder: (_, i) => _card(items[i]),
      ),
    );
  }

  Widget _card(ExtraWorkRequest req) {
    final worker = _workers[req.userId];
    final color = _statusColor(req.status);

    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppColors.border),
        boxShadow: const [BoxShadow(color: Color(0x080F172A), blurRadius: 10, offset: Offset(0, 3))],
      ),
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                CircleAvatar(
                  radius: 20,
                  backgroundColor: AppColors.primaryTint,
                  child: Text(
                    (worker?.fullName.isNotEmpty ?? false) ? worker!.fullName[0].toUpperCase() : '?',
                    style: const TextStyle(color: AppColors.primary, fontWeight: FontWeight.w700),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        worker?.fullName ?? 'ID #${req.userId}',
                        style: const TextStyle(color: AppColors.text, fontWeight: FontWeight.w700, fontSize: 15),
                        overflow: TextOverflow.ellipsis,
                      ),
                      const SizedBox(height: 2),
                      Text(
                        req.requestDate,
                        style: const TextStyle(color: AppColors.textMuted, fontSize: 12),
                      ),
                    ],
                  ),
                ),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                  decoration: BoxDecoration(
                    color: color.withOpacity(0.12),
                    borderRadius: BorderRadius.circular(999),
                  ),
                  child: Text(
                    _statusLabel(context, req.status),
                    style: TextStyle(color: color, fontSize: 11, fontWeight: FontWeight.w700),
                  ),
                ),
              ],
            ),
            if (req.isFaceChange) ...[
              const SizedBox(height: 12),
              _faceChangeBlock(req),
            ] else if (req.description.isNotEmpty) ...[
              const SizedBox(height: 10),
              Text(req.description,
                  style: const TextStyle(color: AppColors.text, fontSize: 13, height: 1.4)),
            ],
            if (req.startTime != null && req.endTime != null) ...[
              const SizedBox(height: 8),
              Row(
                children: [
                  const Icon(Icons.access_time, color: AppColors.textMuted, size: 14),
                  const SizedBox(width: 4),
                  Text(
                    '${req.startTime!.substring(0, 5)} — ${req.endTime!.substring(0, 5)}',
                    style: const TextStyle(color: AppColors.textMuted, fontSize: 12),
                  ),
                ],
              ),
            ],
            if (req.status == 'pending') ...[
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                    child: OutlinedButton.icon(
                      icon: const Icon(Icons.check, size: 16),
                      style: OutlinedButton.styleFrom(
                        foregroundColor: AppColors.success,
                        side: const BorderSide(color: AppColors.success),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                        padding: const EdgeInsets.symmetric(vertical: 10),
                      ),
                      onPressed: () => _updateStatus(req.id, 'approved'),
                      label: Text(t(context, 'request_approve')),
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: OutlinedButton.icon(
                      icon: const Icon(Icons.close, size: 16),
                      style: OutlinedButton.styleFrom(
                        foregroundColor: AppColors.danger,
                        side: const BorderSide(color: AppColors.danger),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
                        padding: const EdgeInsets.symmetric(vertical: 10),
                      ),
                      onPressed: () => _updateStatus(req.id, 'rejected'),
                      label: Text(t(context, 'request_reject')),
                    ),
                  ),
                ],
              ),
            ] else ...[
              const SizedBox(height: 10),
              Row(
                mainAxisAlignment: MainAxisAlignment.end,
                children: [
                  TextButton.icon(
                    icon: Icon(Icons.history, size: 14, color: AppColors.textMuted),
                    onPressed: () => _confirmRevert(req),
                    label: Text(
                      t(context, 'revert_to_pending'),
                      style: const TextStyle(color: AppColors.textMuted, fontSize: 12),
                    ),
                  ),
                ],
              ),
            ],
          ],
        ),
      ),
    );
  }

  // Yuz almashtirish arizasi: eski va so'ralgan rasmni yonma-yon ko'rsatish (xavfsizlik uchun).
  Widget _faceChangeBlock(ExtraWorkRequest req) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            const Icon(Icons.face_retouching_natural, size: 16, color: AppColors.primary),
            const SizedBox(width: 6),
            Text(
              t(context, 'face_change_request_title'),
              style: const TextStyle(color: AppColors.text, fontSize: 13, fontWeight: FontWeight.w700),
            ),
          ],
        ),
        const SizedBox(height: 10),
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Expanded(child: _facePhoto(t(context, 'face_change_before'), req.beforeFaceUrl)),
            const SizedBox(width: 12),
            Expanded(child: _facePhoto(t(context, 'face_change_new'), req.newFaceUrl)),
          ],
        ),
      ],
    );
  }

  Widget _facePhoto(String label, String? url) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(label, style: const TextStyle(color: AppColors.textMuted, fontSize: 11, fontWeight: FontWeight.w600)),
        const SizedBox(height: 6),
        GestureDetector(
          onTap: url == null ? null : () => _viewPhoto(url, label),
          child: AspectRatio(
            aspectRatio: 3 / 4,
            child: ClipRRect(
              borderRadius: BorderRadius.circular(12),
              child: url == null
                  ? Container(
                      color: const Color(0xFFF1F5F9),
                      alignment: Alignment.center,
                      child: const Icon(Icons.person_off_outlined, color: AppColors.textMuted, size: 28),
                    )
                  : Image.network(
                      url,
                      fit: BoxFit.cover,
                      loadingBuilder: (_, child, progress) =>
                          progress == null ? child : Container(color: const Color(0xFFF1F5F9), child: const LoadingView()),
                      errorBuilder: (_, __, ___) => Container(
                        color: const Color(0xFFF1F5F9),
                        alignment: Alignment.center,
                        child: const Icon(Icons.broken_image_outlined, color: AppColors.textMuted, size: 28),
                      ),
                    ),
            ),
          ),
        ),
      ],
    );
  }

  void _viewPhoto(String url, String label) {
    showDialog(
      context: context,
      barrierColor: Colors.black87,
      builder: (_) => Dialog(
        backgroundColor: Colors.transparent,
        insetPadding: const EdgeInsets.all(16),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Text(label, style: const TextStyle(color: Colors.white, fontSize: 15, fontWeight: FontWeight.w700)),
            const SizedBox(height: 10),
            Flexible(
              child: ClipRRect(
                borderRadius: BorderRadius.circular(16),
                child: InteractiveViewer(
                  child: Image.network(url, fit: BoxFit.contain),
                ),
              ),
            ),
            const SizedBox(height: 10),
            TextButton.icon(
              onPressed: () => Navigator.pop(context),
              icon: const Icon(Icons.close, color: Colors.white),
              label: Text(t(context, 'close'), style: const TextStyle(color: Colors.white)),
            ),
          ],
        ),
      ),
    );
  }

  Future<void> _confirmRevert(ExtraWorkRequest req) async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (_) => AlertDialog(
        title: Text(t(context, 'revert_to_pending')),
        content: Text(t(context, 'revert_confirm')),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context, false), child: Text(t(context, 'cancel'))),
          TextButton(onPressed: () => Navigator.pop(context, true), child: Text(t(context, 'confirm'))),
        ],
      ),
    );
    if (ok == true) _updateStatus(req.id, 'pending');
  }
}
