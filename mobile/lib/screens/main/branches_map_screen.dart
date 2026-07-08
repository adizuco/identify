import 'dart:math';
import 'package:flutter/material.dart';
import 'package:geolocator/geolocator.dart';
import 'package:latlong2/latlong.dart';
import 'package:flutter_map/flutter_map.dart';
import '../../api/api_service.dart';
import '../../models/models.dart';
import '../../l10n/app_l10n.dart';
import '../../theme/app_theme.dart';
import '../../widgets/common.dart';

class BranchesMapScreen extends StatefulWidget {
  final bool isAdmin;
  const BranchesMapScreen({super.key, this.isAdmin = false});

  @override
  State<BranchesMapScreen> createState() => _BranchesMapScreenState();
}

class _BranchesMapScreenState extends State<BranchesMapScreen> {
  List<Branch> _branches = [];
  LatLng? _currentPosition;
  bool _loading = true;
  MapController _mapController = MapController();

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() => _loading = true);
    try {
      _branches = widget.isAdmin ? await ApiService.adminBranches() : await ApiService.myBranches();
      await _getCurrentLocation();
    } catch (_) {
      _branches = [];
    }
    if (mounted) setState(() => _loading = false);
  }

  Future<void> _getCurrentLocation() async {
    try {
      final permission = await Geolocator.requestPermission();
      if (permission == LocationPermission.denied || permission == LocationPermission.deniedForever) return;
      final pos = await Geolocator.getCurrentPosition(desiredAccuracy: LocationAccuracy.high, timeLimit: const Duration(seconds: 10));
      _currentPosition = LatLng(pos.latitude, pos.longitude);
    } catch (_) {}
  }

  double _distance(LatLng from, LatLng to) {
    const earthRadius = 6371000.0;
    final dLat = _toRad(to.latitude - from.latitude);
    final dLon = _toRad(to.longitude - from.longitude);
    final a = sin(dLat / 2) * sin(dLat / 2) +
        cos(_toRad(from.latitude)) * cos(_toRad(to.latitude)) * sin(dLon / 2) * sin(dLon / 2);
    final c = 2 * atan2(sqrt(a), sqrt(1 - a));
    return earthRadius * c;
  }

  double _toRad(double deg) => deg * pi / 180.0;

  @override
  Widget build(BuildContext context) {
    LatLng center = _branches.isNotEmpty
        ? LatLng(_branches.first.lat, _branches.first.lon)
        : const LatLng(41.3111, 69.2406);

    if (_currentPosition != null) {
      center = _currentPosition!;
    }

    return Scaffold(
      appBar: AppBar(title: Text(t(context, 'title_branches_map'))),
      body: _loading
          ? const LoadingView()
          : Column(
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
                                width: 44,
                                height: 44,
                                child: GestureDetector(
                                  onTap: () => _showBranchInfo(b),
                                  child: Container(
                                    decoration: BoxDecoration(
                                      color: AppColors.indigo,
                                      shape: BoxShape.circle,
                                      border: Border.all(color: Colors.white, width: 2),
                                      boxShadow: [BoxShadow(color: Colors.black.withOpacity(0.3), blurRadius: 6)],
                                    ),
                                    child: const Icon(Icons.business, color: Colors.white, size: 20),
                                  ),
                                ),
                              )),
                          if (_currentPosition != null)
                            Marker(
                              point: _currentPosition!,
                              width: 20,
                              height: 20,
                              child: Container(
                                decoration: BoxDecoration(
                                  color: AppColors.success,
                                  shape: BoxShape.circle,
                                  border: Border.all(color: Colors.white, width: 3),
                                  boxShadow: [BoxShadow(color: Colors.black.withOpacity(0.3), blurRadius: 4)],
                                ),
                              ),
                            ),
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
                      Container(width: 12, height: 12, decoration: const BoxDecoration(color: AppColors.success, shape: BoxShape.circle)),
                      const SizedBox(width: 6),
                      const Text('Siz', style: TextStyle(color: AppColors.text, fontSize: 12)),
                      const SizedBox(width: 16),
                      Container(width: 12, height: 12, decoration: const BoxDecoration(color: AppColors.indigo, shape: BoxShape.circle)),
                      const SizedBox(width: 6),
                      const Text('Filial', style: TextStyle(color: AppColors.text, fontSize: 12)),
                      const Spacer(),
                      Text('${_branches.length} filial', style: const TextStyle(color: AppColors.muted, fontSize: 12)),
                    ],
                  ),
                ),
              ],
            ),
      floatingActionButton: _currentPosition != null
          ? FloatingActionButton(
              mini: true,
              backgroundColor: AppColors.indigo,
              child: const Icon(Icons.my_location, color: Colors.white),
              onPressed: () {
                _mapController.move(_currentPosition!, 15);
              },
            )
          : null,
    );
  }

  void _showBranchInfo(Branch b) {
    showDialog(
      context: context,
      builder: (_) => AlertDialog(
        title: Text(b.name),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            if (b.address != null && b.address!.isNotEmpty)
              Padding(
                padding: const EdgeInsets.only(bottom: 8),
                child: Row(children: [
                  const Icon(Icons.location_on, size: 16, color: AppColors.muted),
                  const SizedBox(width: 6),
                  Flexible(child: Text(b.address!, style: const TextStyle(color: AppColors.muted))),
                ]),
              ),
            Row(children: [
              const Icon(Icons.straighten, size: 16, color: AppColors.muted),
              const SizedBox(width: 6),
              Text('Radius: ${b.radius}m', style: const TextStyle(color: AppColors.muted)),
            ]),
            if (_currentPosition != null) ...[
              const SizedBox(height: 8),
              Row(children: [
                const Icon(Icons.directions_walk, size: 16, color: AppColors.success),
                const SizedBox(width: 6),
                Text(
                  'Masofa: ${_distance(_currentPosition!, LatLng(b.lat, b.lon)).round()}m',
                  style: const TextStyle(color: AppColors.success, fontWeight: FontWeight.w600),
                ),
              ]),
            ],
          ],
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context), child: const Text('Yopish')),
        ],
      ),
    );
  }
}