import 'package:flutter/material.dart';
import 'package:latlong2/latlong.dart';
import '../../api/api_service.dart';
import '../../api/api_client.dart';
import '../../models/models.dart';
import '../../l10n/app_l10n.dart';
import '../../theme/app_theme.dart';
import '../../widgets/common.dart';
import 'branches_map_screen.dart';
import 'location_picker_screen.dart';

class AdminBranchesScreen extends StatefulWidget {
  const AdminBranchesScreen({super.key});
  @override
  State<AdminBranchesScreen> createState() => _AdminBranchesScreenState();
}

class _AdminBranchesScreenState extends State<AdminBranchesScreen> {
  List<Branch> _branches = [];
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      _branches = await ApiService.adminBranches();
    } catch (_) {
      _branches = [];
    }
    if (mounted) setState(() => _loading = false);
  }

  LatLng? _pickedLocation;

  Future<void> _addBranch() async {
    final nameCtrl = TextEditingController();
    final addressCtrl = TextEditingController();
    final radiusCtrl = TextEditingController(text: '200');
    _pickedLocation = null;

    final result = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => StatefulBuilder(
        builder: (dialogContext, setDialogState) => AlertDialog(
          title: Text(t(context, 'title_new_branch')),
          content: SingleChildScrollView(
            child: Column(mainAxisSize: MainAxisSize.min, children: [
              TextField(controller: nameCtrl, decoration: const InputDecoration(labelText: 'Nomi')),
              const SizedBox(height: 12),
              TextField(controller: addressCtrl, decoration: const InputDecoration(labelText: 'Manzil')),
              const SizedBox(height: 12),
              InkWell(
                onTap: () async {
                  final picked = await Navigator.push<LatLng>(
                    dialogContext,
                    MaterialPageRoute(builder: (_) => LocationPickerScreen(radius: double.tryParse(radiusCtrl.text) ?? 200)),
                  );
                  if (picked != null) {
                    setDialogState(() => _pickedLocation = picked);
                  }
                },
                child: Container(
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    color: AppColors.cardDark,
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: _pickedLocation != null ? AppColors.success : AppColors.muted.withOpacity(0.3)),
                  ),
                  child: Row(children: [
                    Icon(_pickedLocation != null ? Icons.check_circle : Icons.map, color: _pickedLocation != null ? AppColors.success : AppColors.indigo),
                    const SizedBox(width: 10),
                    Expanded(child: Text(
                      _pickedLocation != null
                          ? '${_pickedLocation!.latitude.toStringAsFixed(6)}, ${_pickedLocation!.longitude.toStringAsFixed(6)}'
                          : 'Xaritadan joylashuvni tanlang',
                      style: TextStyle(color: _pickedLocation != null ? Colors.white : AppColors.muted, fontSize: 14),
                    )),
                    const Icon(Icons.chevron_right, color: AppColors.muted),
                  ]),
                ),
              ),
              const SizedBox(height: 12),
              TextField(controller: radiusCtrl, keyboardType: TextInputType.number, decoration: const InputDecoration(labelText: 'Radius (m)')),
            ]),
          ),
          actions: [
            TextButton(onPressed: () => Navigator.pop(dialogContext, false), child: const Text('Bekor')),
            ElevatedButton(
              onPressed: _pickedLocation == null
                  ? null
                  : () => Navigator.pop(dialogContext, true),
              child: const Text('Qo\'shish'),
            ),
          ],
        ),
      ),
    );
    if (result != true) return;
    try {
      await ApiService.adminCreateBranch(
        name: nameCtrl.text.trim(),
        lat: _pickedLocation!.latitude,
        lon: _pickedLocation!.longitude,
        address: addressCtrl.text.trim().isEmpty ? null : addressCtrl.text.trim(),
        radius: int.tryParse(radiusCtrl.text) ?? 200,
      );
      showSnack(context, 'Filial qo\'shildi');
      _load();
    } catch (e) {
      showSnack(context, ApiClient.I.errorMessage(e), error: true);
    }
  }

  Future<void> _deleteBranch(Branch b) async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (_) => AlertDialog(
        title: const Text('O\'chirish'),
        content: Text('${b.name} filialini o\'chirishni tasdiqlaysizmi?'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context, false), child: const Text('Bekor')),
          TextButton(onPressed: () => Navigator.pop(context, true), style: TextButton.styleFrom(foregroundColor: AppColors.danger), child: const Text('O\'chirish')),
        ],
      ),
    );
    if (ok != true) return;
    try {
      await ApiService.adminDeleteBranch(b.id);
      showSnack(context, 'Filial o\'chirildi');
      _load();
    } catch (e) {
      showSnack(context, 'Xatolik', error: true);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text(t(context, 'title_admin_branches')),
        actions: [
          IconButton(icon: const Icon(Icons.map), onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => const BranchesMapScreen(isAdmin: true)))),
          IconButton(icon: const Icon(Icons.refresh), onPressed: _load),
        ],
      ),
      floatingActionButton: FloatingActionButton(
        backgroundColor: AppColors.indigo,
        onPressed: _addBranch,
        child: const Icon(Icons.add, color: Colors.white),
      ),
      body: RefreshIndicator(
        color: AppColors.indigo,
        onRefresh: _load,
        child: _loading
            ? const LoadingView()
            : _branches.isEmpty
                ? const EmptyState(icon: Icons.business, message: 'Filiallar yo\'q')
                : ListView.separated(
                    padding: const EdgeInsets.all(16),
                    itemCount: _branches.length,
                    separatorBuilder: (_, __) => const SizedBox(height: 10),
                    itemBuilder: (_, i) {
                      final b = _branches[i];
                      return Dismissible(
                        key: ValueKey(b.id),
                        direction: DismissDirection.endToStart,
                        background: Container(
                          alignment: Alignment.centerRight,
                          padding: const EdgeInsets.only(right: 20),
                          decoration: BoxDecoration(color: AppColors.danger, borderRadius: BorderRadius.circular(14)),
                          child: const Icon(Icons.delete, color: Colors.white),
                        ),
                        confirmDismiss: (_) async {
                          final ok = await showDialog<bool>(
                            context: context,
                            builder: (_) => AlertDialog(
                              title: const Text('O\'chirish'),
                              content: Text('${b.name} filialini o\'chirishni tasqiqlaysizmi?'),
                              actions: [
                                TextButton(onPressed: () => Navigator.pop(context, false), child: const Text('Bekor')),
                                TextButton(onPressed: () => Navigator.pop(context, true), style: TextButton.styleFrom(foregroundColor: AppColors.danger), child: const Text('O\'chirish')),
                              ],
                            ),
                          );
                          if (ok == true) {
                            await ApiService.adminDeleteBranch(b.id);
                            return true;
                          }
                          return false;
                        },
                        child: SectionCard(
                          padding: const EdgeInsets.all(14),
                          child: Row(children: [
                            Container(
                              padding: const EdgeInsets.all(12),
                              decoration: BoxDecoration(color: AppColors.success.withOpacity(0.15), borderRadius: BorderRadius.circular(10)),
                              child: const Icon(Icons.location_on, color: AppColors.success),
                            ),
                            const SizedBox(width: 14),
                            Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                              Text(b.name, style: const TextStyle(color: AppColors.text, fontWeight: FontWeight.w700, fontSize: 15)),
                              const SizedBox(height: 3),
                              Text(b.address ?? '${b.lat.toStringAsFixed(4)}, ${b.lon.toStringAsFixed(4)}',
                                  style: const TextStyle(color: AppColors.muted, fontSize: 12)),
                            ])),
                            Container(
                              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                              decoration: BoxDecoration(color: AppColors.indigo.withOpacity(0.15), borderRadius: BorderRadius.circular(999)),
                              child: Text('${b.radius}m', style: const TextStyle(color: AppColors.indigoSoft, fontWeight: FontWeight.w700, fontSize: 12)),
                            ),
                          ]),
                        ),
                      );
                    },
                  ),
      ),
    );
  }
}