import 'dart:io';
import 'package:dio/dio.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

const String kApiBaseUrl = 'https://management.identify.uz/api/v1';
const String kStorageBaseUrl = 'https://management.identify.uz';

class ApiClient {
  ApiClient._internal();
  static final ApiClient I = ApiClient._internal();

  final _storage = const FlutterSecureStorage();
  late final Dio dio = _buildDio();

  Dio _buildDio() {
    final d = Dio(BaseOptions(
      baseUrl: kApiBaseUrl,
      connectTimeout: const Duration(seconds: 20),
      receiveTimeout: const Duration(seconds: 30),
      responseType: ResponseType.json,
    ));

    d.interceptors.add(InterceptorsWrapper(
      onRequest: (options, handler) async {
        final token = await _storage.read(key: 'jwt');
        if (token != null && token.isNotEmpty) {
          options.headers['Authorization'] = 'Bearer $token';
        }
        handler.next(options);
      },
      onError: (e, handler) {
        // Pass through; UI shows DioException.message
        handler.next(e);
      },
    ));
    return d;
  }

  Future<void> saveToken(String token) async {
    await _storage.write(key: 'jwt', value: token);
  }

  Future<String?> readToken() => _storage.read(key: 'jwt');

  Future<void> clearToken() async {
    await _storage.delete(key: 'jwt');
  }

  // Multipart helper for file uploads
  Future<FormData> formDataWithFile({
    required String fieldName,
    required File file,
    Map<String, dynamic>? extra,
  }) async {
    final entries = <MapEntry<String, dynamic>>[
      MapEntry(fieldName, await MultipartFile.fromFile(file.path, filename: file.uri.pathSegments.last)),
    ];
    if (extra != null) {
      for (final entry in extra.entries) {
        entries.add(MapEntry(entry.key, entry.value));
      }
    }
    return FormData.fromMap(Map.fromEntries(entries.map((e) => MapEntry<String, dynamic>(e.key, e.value))));
  }

  String errorMessage(Object error) {
    if (error is DioException) {
      final data = error.response?.data;
      if (data is Map && data['detail'] != null) return data['detail'].toString();
      if (data is String) return data;
      return error.message ?? 'Tarmoq xatosi';
    }
    return error.toString();
  }
}
