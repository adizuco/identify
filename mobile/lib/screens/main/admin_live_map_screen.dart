import 'package:flutter/material.dart';
import 'package:latlong2/latlong.dart';
import 'package:flutter_map/flutter_map.dart';
import '../../api/api_service.dart';
import '../../models/models.dart';
import '../../l10n/app_l10n.dart';
import '../../theme/app_theme.dart';
import '../../widgets/common.dart';

class AdminLiveMapScreen extends StatefulWidget {
  const AdminLiveMapScreen({super.key});
  @override
  State<AdminLiveMapScreen> createState() => _AdminLiveMapScreenState();
}

class _AdminLiveMapScreenState extends State<AdminLiveMapScreen> {
  List<WorkerLive> _workers = [];
  List<Branch> _branches = [];
  bool _loading = true;
  bool _showList = false;
  MapController _mapController = MapController();

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      _workers = await ApiService.adminWorkersLive();
      _branches = await ApiService.adminBranches();
    } catch (_) {
      _workers = [];
      _branches = [];
    }
    if (mounted) setState(() => _loading = false);
  }

  @override
  Widget build(BuildContext context) {
    LatLng center = const LatLng(41.3111, 69.2406);
    if (_workers.isNotEmpty) {
      center = LatLng(_workers.first.latitude, _workers.first.longitude);
    } else if (_branches.isNotEmpty) {
      center = LatLng(_branches.first.lat, _branches.first.lon);
    }

    return Scaffold(
      appBar: AppBar(
        title: Text(t(context, 'title_live_map')),
        actions: [
          IconButton(
            icon: Icon(_showList ? Icons.map : Icons.list),
            onPressed: () => setState(() => _showList = !_showList),
          ),
          IconButton(icon: const Icon(Icons.refresh), onPressed: _load),
        ],
      ),
      body: _loading
          ? const LoadingView()
          : _showList
              ? _buildList()
              : _buildMap(center),
    );
  }

  Widget _buildMap(LatLng center) {
    return Column(
      children: [
        Expanded(
          child: FlutterMap(
            mapController: _mapController,
            options: MapOptions(
              initialCenter: center,
              initialZoom: 13,
            ),
            children: [
              TileLayer(
                urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
                userAgentPackageName: 'uz.faceid.hrd',
              ),
              MarkerLayer(
                markers: [
                  ..._branches.map((b) => Marker(
                        point: LatLng(b.lat, b.lon),
                        width: 36,
                        height: 36,
                        child: Container(
                          decoration: BoxDecoration(
                            color: AppColors.indigo.withOpacity(0.3),
                            shape: BoxShape.circle,
                            border: Border.all(color: AppColors.indigo, width: 2),
                          ),
                          child: const Icon(Icons.business, color: AppColors.indigo, size: 16),
                        ),
                      )),
                  ..._workers.map((w) => Marker(
                        point: LatLng(w.latitude, w.longitude),
                        width: 40,
                        height: 40,
                        child: GestureDetector(
                          onTap: () => _showWorkerInfo(w),
                          child: Container(
                            decoration: BoxDecoration(
                              color: w.isWithinOffice ? AppColors.success : AppColors.warning,
                              shape: BoxShape.circle,
                              border: Border.all(color: Colors.white, width: 2),
                              boxShadow: [BoxShadow(color: Colors.black.withOpacity(0.3), blurRadius: 4)],
                            ),
                            child: Center(
                              child: Text(
                                w.fullName.isNotEmpty ? w.fullName[0].toUpperCase() : '?',
                                style: const TextStyle(color: AppColors.text, fontWeight: FontWeight.w700, fontSize: 14),
                              ),
                            ),
                          ),
                        ),
                      )),
                ],
              ),
            ],
          ),
        ),
        Container(
          padding: const EdgeInsets.all(12),
          color: AppColors.surfaceDark,
          child: Row(
            children: [
              Container(width: 10, height: 10, decoration: const BoxDecoration(color: AppColors.success, shape: BoxShape.circle)),
              const SizedBox(width: 4), const Text('Ofisda', style: TextStyle(color: AppColors.text, fontSize: 11)),
              const SizedBox(width: 12),
              Container(width: 10, height: 10, decoration: const BoxDecoration(color: AppColors.warning, shape: BoxShape.circle)),
              const SizedBox(width: 4), const Text('Tashqarida', style: TextStyle(color: AppColors.text, fontSize: 11)),
              const SizedBox(width: 12),
              Container(width: 10, height: 10, decoration: BoxDecoration(color: AppColors.indigo.withOpacity(0.3), shape: BoxShape.circle)),
              const SizedBox(width: 4), const Text('Filial', style: TextStyle(color: AppColors.text, fontSize: 11)),
              const Spacer(),
              Text('${_workers.length} xodim', style: const TextStyle(color: AppColors.muted, fontSize: 11)),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildList() {
    if (_workers.isEmpty) {
      return const EmptyState(icon: Icons.map, message: "Hozircha ishlayotgan xodim yo'q");
    }
    return Column(
      children: [
        Container(
          padding: const EdgeInsets.all(16),
          decoration: BoxDecoration(
            gradient: const LinearGradient(colors: [AppColors.indigo, AppColors.indigoSoft]),
            borderRadius: const BorderRadius.only(bottomLeft: Radius.circular(20), bottomRight: Radius.circular(20)),
          ),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              const Icon(Icons.people, color: Colors.white, size: 20),
              const SizedBox(width: 8),
              Text('${_workers.length} xodim smenada',
                  style: const TextStyle(color: AppColors.text, fontSize: 16, fontWeight: FontWeight.w700)),
            ],
          ),
        ),
        Expanded(
          child: ListView.separated(
            padding: const EdgeInsets.all(16),
            itemCount: _workers.length,
            separatorBuilder: (_, __) => const SizedBox(height: 10),
            itemBuilder: (_, i) => _workerCard(_workers[i]),
          ),
        ),
      ],
    );
  }

  Widget _workerCard(WorkerLive w) {
    final color = w.isWithinOffice ? AppColors.success : AppColors.warning;
    final statusText = w.isWithinOffice ? 'Ofisda' : 'Ofisdan tashqari';

    return SectionCard(
      padding: const EdgeInsets.all(14),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(children: [
            CircleAvatar(
              radius: 20,
              backgroundColor: AppColors.cardDark,
              child: Text(w.fullName.isNotEmpty ? w.fullName[0].toUpperCase() : '?',
                  style: const TextStyle(color: AppColors.indigoSoft, fontSize: 16, fontWeight: FontWeight.w700)),
            ),
            const SizedBox(width: 12),
            Expanded(child: Text(w.fullName, style: const TextStyle(color: AppColors.text, fontWeight: FontWeight.w700, fontSize: 15))),
            AppBadge(statusText, color: color),
          ]),
          const SizedBox(height: 10),
          Row(children: [
            Icon(Icons.location_on, size: 14, color: color),
            const SizedBox(width: 4),
            Text('${w.latitude.toStringAsFixed(5)}, ${w.longitude.toStringAsFixed(5)}',
                style: const TextStyle(color: AppColors.muted, fontSize: 12)),
            const Spacer(),
            Icon(Icons.access_time, size: 14, color: AppColors.muted),
            const SizedBox(width: 4),
            Text('${w.minutesAgo} daqiqa oldin', style: const TextStyle(color: AppColors.muted, fontSize: 12)),
          ]),
          if (w.officeName != null) ...[
            const SizedBox(height: 4),
            Row(children: [
              const Icon(Icons.business, size: 14, color: AppColors.muted),
              const SizedBox(width: 4),
              Text(w.officeName!, style: const TextStyle(color: AppColors.muted, fontSize: 12)),
            ]),
          ],
          if (w.distanceToOffice != null) ...[
            const SizedBox(height: 4),
            Row(children: [
              const Icon(Icons.straighten, size: 14, color: AppColors.muted),
              const SizedBox(width: 4),
              Text('${w.distanceToOffice!.toInt()} m', style: const TextStyle(color: AppColors.muted, fontSize: 12)),
            ]),
          ],
        ],
      ),
    );
  }

  void _showWorkerInfo(WorkerLive w) {
    final color = w.isWithinOffice ? AppColors.success : AppColors.warning;
    final statusText = w.isWithinOffice ? 'Ofisda' : 'Ofisdan tashqari';
    showDialog(
      context: context,
      builder: (_) => AlertDialog(
        title: Text(w.fullName),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(children: [
              Icon(Icons.circle, size: 12, color: color),
              const SizedBox(width: 8),
              Text(statusText, style: TextStyle(color: color, fontWeight: FontWeight.w600)),
            ]),
            const SizedBox(height: 8),
            Row(children: [
              const Icon(Icons.access_time, size: 16, color: AppColors.muted),
              const SizedBox(width: 6),
              Text('${w.minutesAgo} daqiqa oldin', style: const TextStyle(color: AppColors.muted)),
            ]),
            if (w.officeName != null) ...[
              const SizedBox(height: 4),
              Row(children: [
                const Icon(Icons.business, size: 16, color: AppColors.muted),
                const SizedBox(width: 6),
                Text(w.officeName!, style: const TextStyle(color: AppColors.muted)),
              ]),
            ],
            if (w.distanceToOffice != null) ...[
              const SizedBox(height: 4),
              Row(children: [
                const Icon(Icons.straighten, size: 16, color: AppColors.muted),
                const SizedBox(width: 6),
                Text('${w.distanceToOffice!.toInt()} m', style: const TextStyle(color: AppColors.muted)),
              ]),
            ],
            if (w.batteryLevel != null) ...[
              const SizedBox(height: 4),
              Row(children: [
                Icon(Icons.battery_std, size: 16, color: w.batteryLevel! < 20 ? AppColors.danger : AppColors.muted),
                const SizedBox(width: 6),
                Text('%${w.batteryLevel}', style: TextStyle(color: w.batteryLevel! < 20 ? AppColors.danger : AppColors.muted)),
              ]),
            ],
          ],
        ),
        actions: [
          TextButton(
            onPressed: () {
              Navigator.pop(context);
              _mapController.move(LatLng(w.latitude, w.longitude), 16);
              setState(() => _showList = false);
            },
            child: const Text('Xaritada ko\'rish'),
          ),
          TextButton(onPressed: () => Navigator.pop(context), child: const Text('Yopish')),
        ],
      ),
    );
  }
}