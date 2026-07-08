import 'dart:io';
import 'package:camera/camera.dart';
import 'package:flutter/material.dart';
import 'package:geolocator/geolocator.dart';
import 'package:intl/intl.dart';
import 'package:permission_handler/permission_handler.dart';
import '../../api/api_client.dart';
import '../../api/api_service.dart';
import '../../l10n/app_l10n.dart';
import '../../models/models.dart';
import '../../services/location_service.dart';
import '../../theme/app_theme.dart';
import '../../widgets/common.dart';

class AttendanceScreen extends StatefulWidget {
  const AttendanceScreen({super.key});
  @override
  State<AttendanceScreen> createState() => _AttendanceScreenState();
}

class _AttendanceScreenState extends State<AttendanceScreen> {
  CameraController? _camera;
  bool _initializing = true;
  bool _loadingStatus = true;
  bool _busy = false;
  String _attendanceType = 'in';
  String _statusKey = 'att_preparing_camera';
  AttendanceResult? _result;

  /// Last "in" event for today (if any).
  AttendanceEntry? _lastIn;

  /// Last "out" event after that "in" (if any).
  AttendanceEntry? _lastOut;

  bool get _isAtWork => _lastIn != null && _lastOut == null;

  @override
  void initState() {
    super.initState();
    _loadStatus();
    _initCamera();
  }

  Future<void> _loadStatus() async {
    try {
      final list = await ApiService.myAttendance(limit: 20);
      // Sort newest first (defensive — API already does this)
      list.sort((a, b) => b.time.compareTo(a.time));

      final today = DateTime.now();
      bool isToday(DateTime t) {
        final local = t.toLocal();
        return local.year == today.year &&
            local.month == today.month &&
            local.day == today.day;
      }

      AttendanceEntry? lastIn;
      AttendanceEntry? lastOut;
      for (final e in list) {
        if (!isToday(e.time)) continue;
        if (e.type == 'out' && lastOut == null) lastOut = e;
        if (e.type == 'in' && lastIn == null) lastIn = e;
        if (lastIn != null && lastOut != null) break;
      }
      // If lastOut is newer than lastIn, that means the latest action was "out"
      // → user has left → next default is "in".
      // If lastIn is newer than lastOut (or no out), user is at work → default "out".
      final bool isAtWork = lastIn != null && (lastOut == null || lastIn.time.isAfter(lastOut.time));

      if (mounted) {
        setState(() {
          _lastIn = lastIn;
          _lastOut = isAtWork ? null : lastOut;
          _attendanceType = isAtWork ? 'out' : 'in';
          _loadingStatus = false;
        });
      }
    } catch (_) {
      if (mounted) setState(() => _loadingStatus = false);
    }
  }

  Future<void> _initCamera() async {
    try {
      final cameraGranted = await Permission.camera.request();
      final locationGranted = await Permission.location.request();
      if (!cameraGranted.isGranted) {
        setState(() {
          _initializing = false;
          _statusKey = 'att_camera_denied';
        });
        return;
      }
      if (!locationGranted.isGranted) {
        setState(() {
          _initializing = false;
          _statusKey = 'att_location_denied';
        });
        return;
      }

      final cameras = await availableCameras();
      final front = cameras.firstWhere(
        (c) => c.lensDirection == CameraLensDirection.front,
        orElse: () => cameras.first,
      );
      _camera = CameraController(front, ResolutionPreset.medium, enableAudio: false);
      await _camera!.initialize();
      if (!mounted) return;
      setState(() {
        _initializing = false;
        _statusKey = 'att_ready';
      });
    } catch (e) {
      setState(() {
        _initializing = false;
        _statusKey = 'att_camera_error';
      });
    }
  }

  @override
  void dispose() {
    _camera?.dispose();
    super.dispose();
  }

  Future<void> _capture() async {
    if (_camera == null || _busy) return;

    // Guard: cannot check out without check in
    if (_attendanceType == 'out' && !_isAtWork) {
      showSnack(context, t(context, 'att_must_in_first'), error: true);
      return;
    }
    if (_attendanceType == 'in' && _isAtWork) {
      showSnack(context, t(context, 'att_already_in'), error: true);
      return;
    }

    setState(() {
      _busy = true;
      _statusKey = 'att_capturing';
    });

    File? snap;
    try {
      final shot = await _camera!.takePicture();
      snap = File(shot.path);
      setState(() => _statusKey = 'att_locating');

      final pos = await Geolocator.getCurrentPosition(
        desiredAccuracy: LocationAccuracy.high,
        timeLimit: const Duration(seconds: 15),
      );

      setState(() => _statusKey = 'att_verifying');
      final res = await ApiService.verifyAttendance(
        photo: snap,
        latitude: pos.latitude,
        longitude: pos.longitude,
        attendanceType: _attendanceType,
      );

      if (!mounted) return;
      setState(() {
        _result = res;
      });

      if (res.success) {
        if (_attendanceType == 'in') {
          await LocationService.startShift();
        } else {
          await LocationService.stopShift();
        }
        // Refresh local status
        await _loadStatus();
      }
    } catch (e) {
      if (!mounted) return;
      showSnack(context, ApiClient.I.errorMessage(e), error: true);
      setState(() => _statusKey = 'att_camera_error');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  void _reset() {
    setState(() {
      _result = null;
      _statusKey = 'att_ready';
    });
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.bg,
      appBar: AppBar(title: Text(t(context, 'title_attendance'))),
      body: SafeArea(
        child: _result != null ? _resultView(_result!) : _captureView(),
      ),
    );
  }

  Widget _statusBanner() {
    final atWork = _isAtWork;
    final time = atWork
        ? (_lastIn != null ? DateFormat('HH:mm').format(_lastIn!.time.toLocal()) : '')
        : (_lastOut != null ? DateFormat('HH:mm').format(_lastOut!.time.toLocal()) : '');
    return Container(
      margin: const EdgeInsets.fromLTRB(16, 12, 16, 0),
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
      decoration: BoxDecoration(
        color: atWork ? AppColors.successSoft : AppColors.warningSoft,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: (atWork ? AppColors.success : AppColors.warning).withOpacity(0.3)),
      ),
      child: Row(
        children: [
          Container(
            padding: const EdgeInsets.all(7),
            decoration: BoxDecoration(
              color: atWork ? AppColors.success : AppColors.warning,
              borderRadius: BorderRadius.circular(10),
            ),
            child: Icon(atWork ? Icons.work_outline : Icons.work_off_outlined, color: Colors.white, size: 16),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  atWork ? t(context, 'att_status_at_work') : t(context, 'att_status_not_in'),
                  style: TextStyle(
                    color: atWork ? AppColors.success : AppColors.warning,
                    fontWeight: FontWeight.w800,
                    fontSize: 13,
                  ),
                ),
                if (time.isNotEmpty)
                  Padding(
                    padding: const EdgeInsets.only(top: 2),
                    child: Text(
                      '${atWork ? t(context, 'att_status_in_at') : t(context, 'att_status_out_at')}$time',
                      style: const TextStyle(color: AppColors.textMuted, fontSize: 12),
                    ),
                  ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _captureView() {
    final atWork = _isAtWork;
    // Buttons enabled-disabled state
    final canCheckIn = !atWork;
    final canCheckOut = atWork;

    return Column(
      children: [
        if (!_loadingStatus) _statusBanner(),
        Padding(
          padding: const EdgeInsets.all(16),
          child: Container(
            padding: const EdgeInsets.all(4),
            decoration: BoxDecoration(
              color: Colors.white,
              borderRadius: BorderRadius.circular(14),
              border: Border.all(color: AppColors.border),
            ),
            child: Row(
              children: [
                Expanded(child: _segment('in', t(context, 'came'), Icons.login, canCheckIn)),
                Expanded(child: _segment('out', t(context, 'left'), Icons.logout, canCheckOut)),
              ],
            ),
          ),
        ),
        Expanded(
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16),
            child: AspectRatio(
              aspectRatio: 3 / 4,
              child: ClipRRect(
                borderRadius: BorderRadius.circular(20),
                child: _initializing
                    ? Container(color: AppColors.primaryTint, child: const LoadingView())
                    : (_camera != null && _camera!.value.isInitialized
                        ? Stack(
                            fit: StackFit.expand,
                            children: [
                              CameraPreview(_camera!),
                              Center(
                                child: Container(
                                  width: 220,
                                  height: 280,
                                  decoration: BoxDecoration(
                                    border: Border.all(color: Colors.white.withOpacity(0.7), width: 2),
                                    borderRadius: BorderRadius.circular(140),
                                  ),
                                ),
                              ),
                            ],
                          )
                        : Container(
                            color: AppColors.primaryTint,
                            alignment: Alignment.center,
                            child: Text(t(context, _statusKey),
                                style: const TextStyle(color: AppColors.textMuted)),
                          )),
              ),
            ),
          ),
        ),
        Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            children: [
              Text(t(context, _statusKey), style: const TextStyle(color: AppColors.textMuted)),
              const SizedBox(height: 12),
              PrimaryButton(
                label: _attendanceType == 'in' ? t(context, 'att_mark_in') : t(context, 'att_mark_out'),
                icon: Icons.camera_alt,
                onPressed: (_initializing || _busy ||
                        (_attendanceType == 'in' && !canCheckIn) ||
                        (_attendanceType == 'out' && !canCheckOut))
                    ? null
                    : _capture,
                loading: _busy,
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _segment(String value, String label, IconData icon, bool enabled) {
    final active = _attendanceType == value;
    return GestureDetector(
      onTap: enabled ? () => setState(() => _attendanceType = value) : null,
      child: Opacity(
        opacity: enabled ? 1 : 0.4,
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 180),
          padding: const EdgeInsets.symmetric(vertical: 10),
          decoration: BoxDecoration(
            color: active ? AppColors.primary : Colors.transparent,
            borderRadius: BorderRadius.circular(10),
          ),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(icon, size: 16, color: active ? Colors.white : AppColors.textMuted),
              const SizedBox(width: 6),
              Text(label,
                  style: TextStyle(color: active ? Colors.white : AppColors.textMuted, fontWeight: FontWeight.w700)),
              if (!enabled) ...[
                const SizedBox(width: 6),
                const Icon(Icons.lock_outline, size: 13, color: AppColors.textMuted),
              ],
            ],
          ),
        ),
      ),
    );
  }

  Widget _resultView(AttendanceResult res) {
    final ok = res.success;
    return Padding(
      padding: const EdgeInsets.all(24),
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Container(
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(
              color: (ok ? AppColors.success : AppColors.danger).withOpacity(0.15),
              shape: BoxShape.circle,
            ),
            margin: const EdgeInsets.symmetric(horizontal: 80),
            child: Icon(ok ? Icons.check_circle : Icons.error,
                size: 80, color: ok ? AppColors.success : AppColors.danger),
          ),
          const SizedBox(height: 24),
          Text(
            ok
                ? (res.attendanceType == 'in' ? t(context, 'att_in_done') : t(context, 'att_out_done'))
                : res.message,
            style: const TextStyle(color: AppColors.text, fontSize: 22, fontWeight: FontWeight.w800),
            textAlign: TextAlign.center,
          ),
          if (ok) ...[
            const SizedBox(height: 16),
            if (res.timestamp != null)
              Text('${t(context, 'att_time')}: ${res.timestamp}',
                  style: const TextStyle(color: AppColors.textMuted, fontSize: 14), textAlign: TextAlign.center),
            if (res.locationName != null)
              Text('${t(context, 'att_place')}: ${res.locationName}',
                  style: const TextStyle(color: AppColors.textMuted, fontSize: 14), textAlign: TextAlign.center),
            if (res.distance != null)
              Text('${t(context, 'att_distance')}: ${res.distance} m',
                  style: const TextStyle(color: AppColors.textMuted, fontSize: 14), textAlign: TextAlign.center),
          ] else
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 12),
              child: Text(res.message,
                  style: const TextStyle(color: AppColors.textMuted, fontSize: 14), textAlign: TextAlign.center),
            ),
          const SizedBox(height: 24),
          PrimaryButton(
            label: ok ? t(context, 'close') : t(context, 'att_retry'),
            icon: ok ? Icons.check : Icons.refresh,
            onPressed: () => ok ? Navigator.pop(context) : _reset(),
          ),
        ],
      ),
    );
  }
}
