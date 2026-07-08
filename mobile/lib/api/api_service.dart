import 'dart:io';
import 'package:dio/dio.dart';
import '../models/models.dart';
import 'api_client.dart';

class ApiService {
  static final _c = ApiClient.I.dio;

  // ============== AUTH ==============

  static Future<({String token, UserPublic user})> login(String phone, String password) async {
    final r = await _c.post('/auth/login', data: {'phone': phone, 'password': password});
    final token = r.data['access_token'] as String;
    final user = UserPublic.fromJson(r.data['user']);
    await ApiClient.I.saveToken(token);
    return (token: token, user: user);
  }

  static Future<void> logout() async {
    await ApiClient.I.clearToken();
  }

  static Future<UserPublic> me() async {
    final r = await _c.get('/me');
    return UserPublic.fromJson(r.data);
  }

  static Future<void> changePassword(String currentPassword, String newPassword) async {
    await _c.post('/me/password', data: {
      'current_password': currentPassword,
      'new_password': newPassword,
    });
  }

  static Future<Map<String, dynamic>> forgotPassword(String phone) async {
    final r = await _c.post('/auth/forgot', data: {'phone': phone});
    return Map<String, dynamic>.from(r.data);
  }

  static Future<void> resetPassword(String phone, String code, String newPassword) async {
    await _c.post('/auth/reset', data: {
      'phone': phone,
      'code': code,
      'new_password': newPassword,
    });
  }

  // ============== APP META ==============

  static Future<AppVersionInfo> getAppVersion(String platform) async {
    final r = await _c.get('/app/version', queryParameters: {'platform': platform});
    return AppVersionInfo.fromJson(r.data);
  }

  // ============== FACE ==============

  static Future<Map<String, dynamic>> enrollFace(File photo) async {
    final form = FormData.fromMap({
      'photo': await MultipartFile.fromFile(photo.path, filename: 'selfie.jpg'),
    });
    final r = await _c.post('/me/face/enroll', data: form);
    return Map<String, dynamic>.from(r.data);
  }

  /// Yuzni almashtirish arizasi — yangi rasm bilan. Rasm admin tasdiqlaguncha
  /// "pending" bo'lib turadi, joriy yuz o'zgarmaydi.
  static Future<ExtraWorkRequest> createFaceChangeRequest(File photo) async {
    final form = FormData.fromMap({
      'photo': await MultipartFile.fromFile(photo.path, filename: 'new_face.jpg'),
    });
    final r = await _c.post('/me/face/change-request', data: form);
    return ExtraWorkRequest.fromJson(r.data);
  }

  // ============== ATTENDANCE ==============

  static Future<AttendanceResult> verifyAttendance({
    required File photo,
    required double latitude,
    required double longitude,
    required String attendanceType, // 'in' | 'out'
  }) async {
    final form = FormData.fromMap({
      'photo': await MultipartFile.fromFile(photo.path, filename: 'selfie.jpg'),
      'latitude': latitude,
      'longitude': longitude,
      'attendance_type': attendanceType,
    });
    final r = await _c.post('/attendance/verify-mobile', data: form);
    return AttendanceResult.fromJson(r.data);
  }

  static Future<List<AttendanceEntry>> myAttendance({int limit = 50}) async {
    final r = await _c.get('/me/attendance', queryParameters: {'limit': limit});
    return (r.data as List).map((e) => AttendanceEntry.fromJson(e)).toList();
  }

  // ============== SCHEDULE / BRANCHES ==============

  static Future<ScheduleInfo?> mySchedule() async {
    final r = await _c.get('/me/schedule');
    if (r.data == null) return null;
    return ScheduleInfo.fromJson(r.data);
  }

  static Future<List<Branch>> myBranches() async {
    final r = await _c.get('/me/branches');
    return (r.data as List).map((e) => Branch.fromJson(e)).toList();
  }

  // ============== SALARY ==============

  static Future<SalarySummary> mySalary() async {
    final r = await _c.get('/me/salary');
    return SalarySummary.fromJson(r.data);
  }

  static Future<List<Payment>> myPayments() async {
    final r = await _c.get('/me/payments');
    return (r.data as List).map((e) => Payment.fromJson(e)).toList();
  }

  static Future<List<Bonus>> myBonuses() async {
    final r = await _c.get('/me/bonuses');
    return (r.data as List).map((e) => Bonus.fromJson(e)).toList();
  }

  static Future<List<FineCharge>> myFines() async {
    final r = await _c.get('/me/fines');
    return (r.data as List).map((e) => FineCharge.fromJson(e)).toList();
  }

  // ============== REQUESTS ==============

  static Future<List<ExtraWorkRequest>> myRequests() async {
    final r = await _c.get('/me/requests');
    return (r.data as List).map((e) => ExtraWorkRequest.fromJson(e)).toList();
  }

  static Future<ExtraWorkRequest> createRequest({
    required String description,
    required String requestDate,
    String? startTime,
    String? endTime,
  }) async {
    final r = await _c.post('/me/requests', data: {
      'description': description,
      'request_date': requestDate,
      if (startTime != null) 'start_time': startTime,
      if (endTime != null) 'end_time': endTime,
    });
    return ExtraWorkRequest.fromJson(r.data);
  }

  // ============== DEVICE TOKEN (FCM) ==============

  static Future<void> registerDeviceToken({
    required String fcmToken,
    required String platform,
    String? appVersion,
  }) async {
    await _c.post('/me/device-token', data: {
      'fcm_token': fcmToken,
      'platform': platform,
      if (appVersion != null) 'app_version': appVersion,
    });
  }

  static Future<void> removeDeviceToken(String fcmToken) async {
    await _c.delete('/me/device-token', queryParameters: {'fcm_token': fcmToken});
  }

  // ============== AVATAR ==============

  static Future<String> uploadAvatar(File photo) async {
    final form = FormData.fromMap({
      'photo': await MultipartFile.fromFile(photo.path, filename: 'avatar.jpg'),
    });
    final r = await _c.post('/me/avatar', data: form);
    return r.data['avatar_url'] as String;
  }

  // ============== ADMIN: DASHBOARD ==============

  static Future<DashboardStats> adminDashboard() async {
    final r = await _c.get('/admin/dashboard');
    return DashboardStats.fromJson(r.data);
  }

  // ============== ADMIN: WORKERS ==============

  static Future<List<WorkerDetail>> adminWorkers({String? search}) async {
    final r = await _c.get('/admin/workers', queryParameters: {if (search != null) 'search': search});
    return (r.data as List).map((e) => WorkerDetail.fromJson(e)).toList();
  }

  static Future<WorkerDetail> adminWorkerDetail(int workerId) async {
    final r = await _c.get('/admin/workers/$workerId');
    return WorkerDetail.fromJson(r.data);
  }

  static Future<SalarySummary> adminWorkerSalary(int workerId) async {
    final r = await _c.get('/admin/workers/$workerId/salary');
    return SalarySummary.fromJson(r.data);
  }

  // ============== ADMIN: ATTENDANCE ==============

  static Future<List<AttendanceEntry>> adminAttendance({
    int? workerId,
    String? dateFrom,
    String? dateTo,
    int limit = 100,
  }) async {
    final r = await _c.get('/admin/attendance', queryParameters: {
      if (workerId != null) 'worker_id': workerId,
      if (dateFrom != null) 'date_from': dateFrom,
      if (dateTo != null) 'date_to': dateTo,
      'limit': limit,
    });
    return (r.data as List).map((e) => AttendanceEntry.fromJson(e)).toList();
  }

  // ============== ADMIN: REQUESTS ==============

  static Future<List<ExtraWorkRequest>> adminRequests({String? status}) async {
    final r = await _c.get('/admin/requests', queryParameters: {if (status != null) 'status': status});
    return (r.data as List).map((e) => ExtraWorkRequest.fromJson(e)).toList();
  }

  static Future<ExtraWorkRequest> adminUpdateRequest(int requestId, String status) async {
    final r = await _c.patch('/admin/requests/$requestId', data: {'status': status});
    return ExtraWorkRequest.fromJson(r.data);
  }

  // ============== ADMIN: FINES ==============

  static Future<List<FineCharge>> adminFines({int? workerId}) async {
    final r = await _c.get('/admin/fines', queryParameters: {if (workerId != null) 'worker_id': workerId});
    return (r.data as List).map((e) => FineCharge.fromJson(e)).toList();
  }

  static Future<FineCharge> adminCreateFine({
    required int userId,
    required double amount,
    String? reason,
    String? fineType,
    String? chargedDate,
  }) async {
    final r = await _c.post('/admin/fines', data: {
      'user_id': userId,
      'amount': amount,
      if (reason != null) 'reason': reason,
      if (fineType != null) 'fine_type': fineType,
      if (chargedDate != null) 'charged_date': chargedDate,
    });
    return FineCharge.fromJson(r.data);
  }

  static Future<void> adminDeleteFine(int fineId) async {
    await _c.delete('/admin/fines/$fineId');
  }

  // ============== ADMIN: BONUSES ==============

  static Future<List<Bonus>> adminBonuses({int? workerId}) async {
    final r = await _c.get('/admin/bonuses', queryParameters: {if (workerId != null) 'worker_id': workerId});
    return (r.data as List).map((e) => Bonus.fromJson(e)).toList();
  }

  static Future<Bonus> adminCreateBonus({
    required int userId,
    required double amount,
    String? reason,
    String? bonusDate,
  }) async {
    final r = await _c.post('/admin/bonuses', data: {
      'user_id': userId,
      'amount': amount,
      if (reason != null) 'reason': reason,
      if (bonusDate != null) 'bonus_date': bonusDate,
    });
    return Bonus.fromJson(r.data);
  }

  static Future<void> adminDeleteBonus(int bonusId) async {
    await _c.delete('/admin/bonuses/$bonusId');
  }

  // ============== ADMIN: COMPANIES ==============

  static Future<List<CompanyPublic>> adminCompanies() async {
    final r = await _c.get('/admin/companies');
    return (r.data as List).map((e) => CompanyPublic.fromJson(e)).toList();
  }

  // ============== ADMIN: WORKER CRUD ==============

  static Future<WorkerDetail> adminCreateWorker({
    required String fullName,
    required String phoneNumber,
    String password = '1234',
    String role = 'worker',
    int? companyId,
    int? departmentId,
    int? positionId,
    double baseSalary = 0,
  }) async {
    final r = await _c.post('/admin/workers', data: {
      'full_name': fullName,
      'phone_number': phoneNumber,
      'password': password,
      'role': role,
      if (companyId != null) 'company_id': companyId,
      if (departmentId != null) 'department_id': departmentId,
      if (positionId != null) 'position_id': positionId,
      'base_salary': baseSalary,
    });
    return WorkerDetail.fromJson(r.data);
  }

  static Future<WorkerDetail> adminUpdateWorker(int workerId, {
    String? fullName,
    String? phoneNumber,
    String? password,
    String? role,
    int? departmentId,
    int? positionId,
    double? baseSalary,
  }) async {
    final r = await _c.patch('/admin/workers/$workerId', data: {
      if (fullName != null) 'full_name': fullName,
      if (phoneNumber != null) 'phone_number': phoneNumber,
      if (password != null) 'password': password,
      if (role != null) 'role': role,
      if (departmentId != null) 'department_id': departmentId,
      if (positionId != null) 'position_id': positionId,
      if (baseSalary != null) 'base_salary': baseSalary,
    });
    return WorkerDetail.fromJson(r.data);
  }

  static Future<void> adminDeleteWorker(int workerId) async {
    await _c.delete('/admin/workers/$workerId');
  }

  static Future<void> adminUpdateBaseSalary(int workerId, double baseSalary) async {
    await _c.patch('/admin/workers/$workerId/base-salary', data: {'base_salary': baseSalary});
  }

  // ============== ADMIN: FACE ENROLLMENT ==============

  static Future<Map<String, dynamic>> adminEnrollFace({
    required int workerId,
    required File photo,
  }) async {
    final form = FormData.fromMap({
      'photo': await MultipartFile.fromFile(photo.path, filename: 'selfie.jpg'),
    });
    final r = await _c.post('/admin/workers/$workerId/face/enroll', data: form);
    return Map<String, dynamic>.from(r.data);
  }

  static Future<void> adminDeleteFace(int workerId) async {
    await _c.delete('/admin/workers/$workerId/face');
  }

  // ============== ADMIN: BRANCHES CRUD ==============

  static Future<List<Branch>> adminBranches() async {
    final r = await _c.get('/admin/branches');
    return (r.data as List).map((e) => Branch.fromJson(e)).toList();
  }

  static Future<Branch> adminCreateBranch({
    required String name,
    required double lat,
    required double lon,
    String? address,
    int radius = 200,
  }) async {
    final r = await _c.post('/admin/branches', data: {
      'name': name,
      'lat': lat,
      'lon': lon,
      if (address != null) 'address': address,
      'radius': radius,
    });
    return Branch.fromJson(r.data);
  }

  static Future<Branch> adminUpdateBranch(int branchId, {
    String? name,
    double? lat,
    double? lon,
    String? address,
    int? radius,
  }) async {
    final r = await _c.patch('/admin/branches/$branchId', data: {
      if (name != null) 'name': name,
      if (lat != null) 'lat': lat,
      if (lon != null) 'lon': lon,
      if (address != null) 'address': address,
      if (radius != null) 'radius': radius,
    });
    return Branch.fromJson(r.data);
  }

  static Future<void> adminDeleteBranch(int branchId) async {
    await _c.delete('/admin/branches/$branchId');
  }

  // ============== ADMIN: SALARY PAYMENTS ==============

  static Future<List<Payment>> adminPayments({int? workerId}) async {
    final r = await _c.get('/admin/payments', queryParameters: {if (workerId != null) 'worker_id': workerId});
    return (r.data as List).map((e) => Payment.fromJson(e)).toList();
  }

  static Future<Payment> adminCreatePayment({
    required int userId,
    required double amount,
    String? month,
    int? year,
    String? note,
    String? paymentDate,
  }) async {
    final r = await _c.post('/admin/payments', data: {
      'user_id': userId,
      'amount': amount,
      if (month != null) 'month': month,
      if (year != null) 'year': year,
      if (note != null) 'note': note,
      if (paymentDate != null) 'payment_date': paymentDate,
    });
    return Payment.fromJson(r.data);
  }

  static Future<void> adminDeletePayment(int paymentId) async {
    await _c.delete('/admin/payments/$paymentId');
  }

  // ============== ADMIN: DEPARTMENTS ==============

  static Future<List<DepartmentPublic>> adminDepartments() async {
    final r = await _c.get('/departments');
    return (r.data as List).map((e) => DepartmentPublic.fromJson(e)).toList();
  }

  static Future<DepartmentPublic> adminCreateDepartment(String name) async {
    final r = await _c.post('/admin/departments', data: {'name': name});
    return DepartmentPublic.fromJson(r.data);
  }

  static Future<void> adminDeleteDepartment(int deptId) async {
    await _c.delete('/admin/departments/$deptId');
  }

  // ============== ADMIN: POSITIONS ==============

  static Future<List<PositionPublic>> adminPositions() async {
    final r = await _c.get('/positions');
    return (r.data as List).map((e) => PositionPublic.fromJson(e)).toList();
  }

  static Future<PositionPublic> adminCreatePosition(String name) async {
    final r = await _c.post('/admin/positions', data: {'name': name});
    return PositionPublic.fromJson(r.data);
  }

  static Future<void> adminDeletePosition(int posId) async {
    await _c.delete('/admin/positions/$posId');
  }

  // ============== ADMIN: LIVE MAP ==============

  static Future<List<WorkerLive>> adminWorkersLive() async {
    final r = await _c.get('/admin/workers/live');
    return (r.data as List).map((e) => WorkerLive.fromJson(e)).toList();
  }
}
