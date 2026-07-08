import 'dart:io';
import 'package:camera/camera.dart';
import 'package:flutter/material.dart';
import 'package:permission_handler/permission_handler.dart';
import 'package:provider/provider.dart';
import '../../api/api_client.dart';
import '../../api/api_service.dart';
import '../../providers/auth_provider.dart';
import '../../l10n/app_l10n.dart';
import '../../theme/app_theme.dart';
import '../../widgets/common.dart';
import 'app_shell.dart';

class FaceEnrollmentScreen extends StatefulWidget {
  final bool firstTime;
  const FaceEnrollmentScreen({super.key, this.firstTime = false});

  @override
  State<FaceEnrollmentScreen> createState() => _FaceEnrollmentScreenState();
}

class _FaceEnrollmentScreenState extends State<FaceEnrollmentScreen> {
  CameraController? _camera;
  bool _initializing = true;
  bool _busy = false;
  String _msg = 'Yuzingizni doiraga joylashtiring';

  @override
  void initState() {
    super.initState();
    _init();
  }

  Future<void> _init() async {
    final ok = await Permission.camera.request();
    if (!ok.isGranted) {
      setState(() {
        _initializing = false;
        _msg = 'Kameraga ruxsat berilmadi';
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
    setState(() => _initializing = false);
  }

  @override
  void dispose() {
    _camera?.dispose();
    super.dispose();
  }

  Future<void> _enroll() async {
    if (_camera == null || _busy) return;
    setState(() {
      _busy = true;
      _msg = 'Yuklanmoqda...';
    });
    File? snap;
    try {
      final shot = await _camera!.takePicture();
      snap = File(shot.path);
      await ApiService.enrollFace(snap);
      if (!mounted) return;
      // Refresh user so face_enrolled becomes true
      await context.read<AuthProvider>().refresh();
      if (!mounted) return;
      showSnack(context, 'Yuz muvaffaqiyatli ro\'yxatga olindi!');
      Navigator.of(context).pushAndRemoveUntil(
        MaterialPageRoute(builder: (_) => const AppShell()),
        (r) => false,
      );
    } catch (e) {
      if (!mounted) return;
      showSnack(context, ApiClient.I.errorMessage(e), error: true);
      setState(() => _msg = 'Qayta urinib ko\'ring');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text(t(context, 'title_face_enrollment')),
        automaticallyImplyLeading: !widget.firstTime,
      ),
      body: SafeArea(
        child: Column(
          children: [
            Padding(
              padding: const EdgeInsets.all(16),
              child: Container(
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: AppColors.info.withOpacity(0.1),
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: AppColors.info.withOpacity(0.3)),
                ),
                child: const Row(
                  children: [
                    Icon(Icons.info_outline, color: AppColors.info),
                    SizedBox(width: 12),
                    Expanded(
                      child: Text(
                        'Davomatni belgilash uchun yuzingizni bir marta ro\'yxatga olish kerak. Yorug\' joyda, kamerani to\'g\'ri qarating.',
                        style: TextStyle(color: AppColors.info, fontSize: 13),
                      ),
                    ),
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
                        ? Container(color: AppColors.cardDark, child: const LoadingView())
                        : (_camera != null && _camera!.value.isInitialized
                            ? Stack(fit: StackFit.expand, children: [
                                CameraPreview(_camera!),
                                Center(
                                  child: Container(
                                    width: 220,
                                    height: 280,
                                    decoration: BoxDecoration(
                                      border: Border.all(color: AppColors.indigoSoft.withOpacity(0.9), width: 3),
                                      borderRadius: BorderRadius.circular(140),
                                    ),
                                  ),
                                ),
                              ])
                            : Container(
                                color: AppColors.cardDark,
                                alignment: Alignment.center,
                                child: Text(_msg, style: const TextStyle(color: AppColors.muted)),
                              )),
                  ),
                ),
              ),
            ),
            Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                children: [
                  Text(_msg, style: const TextStyle(color: AppColors.muted)),
                  const SizedBox(height: 12),
                  PrimaryButton(
                    label: 'Yuzni saqlash',
                    icon: Icons.face,
                    onPressed: (_initializing || _busy) ? null : _enroll,
                    loading: _busy,
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
