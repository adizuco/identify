import 'dart:io';
import 'package:camera/camera.dart';
import 'package:flutter/material.dart';
import 'package:permission_handler/permission_handler.dart';
import '../../api/api_client.dart';
import '../../api/api_service.dart';
import '../../l10n/app_l10n.dart';
import '../../theme/app_theme.dart';
import '../../widgets/common.dart';

/// Foydalanuvchi yuzini almashtirishni so'raganda yangi rasmini oladi va
/// admin tasdiqlashi uchun ariza (rasm bilan) yuboradi. Joriy yuz darhol
/// o'zgarmaydi — admin eski va yangi rasmni solishtirib tasdiqlaydi.
class FaceChangeRequestScreen extends StatefulWidget {
  const FaceChangeRequestScreen({super.key});

  @override
  State<FaceChangeRequestScreen> createState() => _FaceChangeRequestScreenState();
}

class _FaceChangeRequestScreenState extends State<FaceChangeRequestScreen> {
  CameraController? _camera;
  bool _initializing = true;
  bool _busy = false;
  String _msg = '';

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
        _msg = t(context, 'camera_denied');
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

  Future<void> _submit() async {
    if (_camera == null || _busy) return;
    setState(() {
      _busy = true;
      _msg = t(context, 'loading');
    });
    File? snap;
    try {
      final shot = await _camera!.takePicture();
      snap = File(shot.path);
      await ApiService.createFaceChangeRequest(snap);
      if (!mounted) return;
      Navigator.pop(context, true);
    } catch (e) {
      if (!mounted) return;
      showSnack(context, ApiClient.I.errorMessage(e), error: true);
      setState(() => _msg = t(context, 'try_again'));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: Text(t(context, 'face_change_capture_title'))),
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
                child: Row(
                  children: [
                    const Icon(Icons.info_outline, color: AppColors.info),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Text(
                        t(context, 'face_change_instruction'),
                        style: const TextStyle(color: AppColors.info, fontSize: 13),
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
                  if (_msg.isNotEmpty) Text(_msg, style: const TextStyle(color: AppColors.muted)),
                  const SizedBox(height: 12),
                  PrimaryButton(
                    label: t(context, 'send'),
                    icon: Icons.send,
                    onPressed: (_initializing || _busy) ? null : _submit,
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
