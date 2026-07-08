import 'package:flutter/material.dart';
import 'package:latlong2/latlong.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:geolocator/geolocator.dart';
import '../../l10n/app_l10n.dart';
import '../../theme/app_theme.dart';

class LocationPickerScreen extends StatefulWidget {
  final LatLng? initialPosition;
  final double radius;

  const LocationPickerScreen({super.key, this.initialPosition, this.radius = 200});

  @override
  State<LocationPickerScreen> createState() => _LocationPickerScreenState();
}

class _LocationPickerScreenState extends State<LocationPickerScreen> {
  LatLng? _selectedPosition;
  MapController _mapController = MapController();
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _initPosition();
  }

  Future<void> _initPosition() async {
    if (widget.initialPosition != null) {
      _selectedPosition = widget.initialPosition;
      setState(() => _loading = false);
      return;
    }
    try {
      final permission = await Geolocator.requestPermission();
      if (permission != LocationPermission.denied && permission != LocationPermission.deniedForever) {
        final pos = await Geolocator.getCurrentPosition(desiredAccuracy: LocationAccuracy.high, timeLimit: const Duration(seconds: 10));
        _selectedPosition = LatLng(pos.latitude, pos.longitude);
      } else {
        _selectedPosition = const LatLng(41.3111, 69.2406);
      }
    } catch (_) {
      _selectedPosition = const LatLng(41.3111, 69.2406);
    }
    setState(() => _loading = false);
  }

  @override
  Widget build(BuildContext context) {
    final center = _selectedPosition ?? const LatLng(41.3111, 69.2406);
    return Scaffold(
      appBar: AppBar(title: Text(t(context, 'title_location_picker'))),
      body: _loading
          ? const Center(child: CircularProgressIndicator(color: AppColors.indigo))
          : Stack(
              children: [
                FlutterMap(
                  mapController: _mapController,
                  options: MapOptions(
                    initialCenter: center,
                    initialZoom: 15,
                    onTap: (tapPosition, point) {
                      setState(() => _selectedPosition = point);
                    },
                  ),
                  children: [
                    TileLayer(
                      urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
                      userAgentPackageName: 'uz.faceid.hrd',
                    ),
                    MarkerLayer(
                      markers: [
                        if (_selectedPosition != null)
                          Marker(
                            point: _selectedPosition!,
                            width: 200,
                            height: 200,
                            child: Stack(
                              alignment: Alignment.center,
                              children: [
                                Container(
                                  width: widget.radius * 0.5,
                                  height: widget.radius * 0.5,
                                  decoration: BoxDecoration(
                                    color: AppColors.indigo.withOpacity(0.12),
                                    shape: BoxShape.circle,
                                    border: Border.all(color: AppColors.indigo.withOpacity(0.4), width: 2),
                                  ),
                                ),
                                Container(
                                  width: 28,
                                  height: 28,
                                  decoration: BoxDecoration(
                                    color: AppColors.indigo,
                                    shape: BoxShape.circle,
                                    border: Border.all(color: Colors.white, width: 3),
                                    boxShadow: [BoxShadow(color: Colors.black.withOpacity(0.3), blurRadius: 6)],
                                  ),
                                  child: const Icon(Icons.business, color: Colors.white, size: 14),
                                ),
                              ],
                            ),
                          ),
                      ],
                    ),
                  ],
                ),
                Positioned(
                  bottom: 100,
                  right: 16,
                  child: FloatingActionButton(
                    mini: true,
                    backgroundColor: AppColors.surfaceDark,
                    child: const Icon(Icons.my_location, color: AppColors.indigo),
                    onPressed: () async {
                      try {
                        final pos = await Geolocator.getCurrentPosition(desiredAccuracy: LocationAccuracy.high, timeLimit: const Duration(seconds: 10));
                        final me = LatLng(pos.latitude, pos.longitude);
                        setState(() => _selectedPosition = me);
                        _mapController.move(me, 16);
                      } catch (_) {}
                    },
                  ),
                ),
                Positioned(
                  bottom: 16,
                  left: 16,
                  right: 16,
                  child: Container(
                    padding: const EdgeInsets.all(16),
                    decoration: BoxDecoration(
                      color: AppColors.surfaceDark,
                      borderRadius: BorderRadius.circular(16),
                      boxShadow: [BoxShadow(color: Colors.black.withOpacity(0.4), blurRadius: 10)],
                    ),
                    child: Column(mainAxisSize: MainAxisSize.min, children: [
                      if (_selectedPosition != null) ...[
                        Text('Kenglik: ${_selectedPosition!.latitude.toStringAsFixed(6)}',
                            style: const TextStyle(color: AppColors.text, fontWeight: FontWeight.w600)),
                        const SizedBox(height: 2),
                        Text('Uzunlik: ${_selectedPosition!.longitude.toStringAsFixed(6)}',
                            style: const TextStyle(color: AppColors.muted, fontSize: 13)),
                      ] else
                        const Text('Xaritada joy tanlang', style: TextStyle(color: AppColors.muted)),
                      const SizedBox(height: 12),
                      SizedBox(
                        width: double.infinity,
                        child: ElevatedButton(
                          style: ElevatedButton.styleFrom(backgroundColor: AppColors.indigo),
                          onPressed: _selectedPosition == null
                              ? null
                              : () => Navigator.pop(context, _selectedPosition),
                          child: const Text('Tanlash', style: TextStyle(color: AppColors.text, fontWeight: FontWeight.w700)),
                        ),
                      ),
                    ]),
                  ),
                ),
              ],
            ),
    );
  }
}