// Data models matching backend Pydantic schemas.

class UserPublic {
  final int id;
  final String fullName;
  final String phoneNumber;
  final String role;
  final int? companyId;
  final String? companyName;
  final int? departmentId;
  final int? positionId;
  final double baseSalary;
  final String? photoUrl;
  final String? avatarUrl;
  final bool faceEnrolled;

  UserPublic({
    required this.id,
    required this.fullName,
    required this.phoneNumber,
    required this.role,
    this.companyId,
    this.companyName,
    this.departmentId,
    this.positionId,
    this.baseSalary = 0,
    this.photoUrl,
    this.avatarUrl,
    this.faceEnrolled = false,
  });

  factory UserPublic.fromJson(Map<String, dynamic> j) => UserPublic(
        id: j['id'],
        fullName: j['full_name'] ?? '',
        phoneNumber: j['phone_number'] ?? '',
        role: j['role'] ?? 'worker',
        companyId: j['company_id'],
        companyName: j['company_name'],
        departmentId: j['department_id'],
        positionId: j['position_id'],
        baseSalary: (j['base_salary'] ?? 0).toDouble(),
        photoUrl: j['photo_url'],
        avatarUrl: j['avatar_url'],
        faceEnrolled: j['face_enrolled'] ?? false,
      );

  Map<String, dynamic> toJson() => {
        'id': id,
        'full_name': fullName,
        'phone_number': phoneNumber,
        'role': role,
        'company_id': companyId,
        'company_name': companyName,
        'department_id': departmentId,
        'position_id': positionId,
        'base_salary': baseSalary,
        'photo_url': photoUrl,
        'avatar_url': avatarUrl,
        'face_enrolled': faceEnrolled,
      };
}

class AttendanceEntry {
  final int id;
  final int userId;
  final int companyId;
  final String type;
  final DateTime time;

  AttendanceEntry({
    required this.id,
    required this.userId,
    required this.companyId,
    required this.type,
    required this.time,
  });

  factory AttendanceEntry.fromJson(Map<String, dynamic> j) => AttendanceEntry(
        id: j['id'],
        userId: j['user_id'],
        companyId: j['company_id'],
        type: j['type'],
        time: DateTime.parse(j['time']),
      );
}

class AttendanceResult {
  final bool success;
  final String message;
  final String? attendanceType;
  final String? timestamp;
  final String? locationName;
  final int? distance;
  final double? confidence;
  final String? error;

  AttendanceResult({
    required this.success,
    required this.message,
    this.attendanceType,
    this.timestamp,
    this.locationName,
    this.distance,
    this.confidence,
    this.error,
  });

  factory AttendanceResult.fromJson(Map<String, dynamic> j) => AttendanceResult(
        success: j['success'] ?? false,
        message: j['message'] ?? '',
        attendanceType: j['attendance_type'],
        timestamp: j['timestamp'],
        locationName: j['location_name'],
        distance: j['distance'],
        confidence: (j['confidence'] as num?)?.toDouble(),
        error: j['error'],
      );
}

class ScheduleInfo {
  final int? id;
  final int? userId;
  final String? startTime;
  final String? endTime;
  final String? name;

  ScheduleInfo({this.id, this.userId, this.startTime, this.endTime, this.name});

  factory ScheduleInfo.fromJson(Map<String, dynamic> j) => ScheduleInfo(
        id: j['id'],
        userId: j['user_id'],
        startTime: j['start_time'],
        endTime: j['end_time'],
        name: j['name'],
      );
}

class Branch {
  final int id;
  final String name;
  final String? address;
  final double lat;
  final double lon;
  final int radius;

  Branch({
    required this.id,
    required this.name,
    this.address,
    required this.lat,
    required this.lon,
    this.radius = 200,
  });

  factory Branch.fromJson(Map<String, dynamic> j) => Branch(
        id: j['id'],
        name: j['name'] ?? '',
        address: j['address'],
        lat: (j['lat'] as num).toDouble(),
        lon: (j['lon'] as num).toDouble(),
        radius: j['radius'] ?? 200,
      );
}

class SalarySummary {
  final double baseSalary;
  final double bonuses;
  final double fines;
  final double paid;
  final double remaining;
  final double total;

  SalarySummary({
    required this.baseSalary,
    required this.bonuses,
    required this.fines,
    required this.paid,
    required this.remaining,
    required this.total,
  });

  factory SalarySummary.fromJson(Map<String, dynamic> j) => SalarySummary(
        baseSalary: (j['base_salary'] ?? 0).toDouble(),
        bonuses: (j['bonuses'] ?? 0).toDouble(),
        fines: (j['fines'] ?? 0).toDouble(),
        paid: (j['paid'] ?? 0).toDouble(),
        remaining: (j['remaining'] ?? 0).toDouble(),
        total: (j['total'] ?? 0).toDouble(),
      );
}

class Payment {
  final int id;
  final double amount;
  final String? month;
  final int? year;
  final String? paymentDate;
  final String? note;

  Payment({required this.id, required this.amount, this.month, this.year, this.paymentDate, this.note});

  factory Payment.fromJson(Map<String, dynamic> j) => Payment(
        id: j['id'],
        amount: (j['amount'] ?? 0).toDouble(),
        month: j['month'],
        year: j['year'],
        paymentDate: j['payment_date'],
        note: j['note'],
      );
}

class Bonus {
  final int id;
  final double amount;
  final String? reason;
  final String? bonusDate;

  Bonus({required this.id, required this.amount, this.reason, this.bonusDate});

  factory Bonus.fromJson(Map<String, dynamic> j) => Bonus(
        id: j['id'],
        amount: (j['amount'] ?? 0).toDouble(),
        reason: j['reason'],
        bonusDate: j['bonus_date'],
      );
}

class FineCharge {
  final int id;
  final String? fineType;
  final double amount;
  final String? reason;
  final String? chargedDate;

  FineCharge({required this.id, this.fineType, required this.amount, this.reason, this.chargedDate});

  factory FineCharge.fromJson(Map<String, dynamic> j) => FineCharge(
        id: j['id'],
        fineType: j['fine_type'],
        amount: (j['amount'] ?? 0).toDouble(),
        reason: j['reason'],
        chargedDate: j['charged_date'],
      );
}

class ExtraWorkRequest {
  final int id;
  final int userId;
  final String description;
  final String requestDate;
  final String? startTime;
  final String? endTime;
  final String status;
  final String requestType; // 'extra_work' | 'face_change' | 'account_deletion'
  final String? beforeFaceUrl;
  final String? newFaceUrl;
  final DateTime createdAt;

  ExtraWorkRequest({
    required this.id,
    required this.userId,
    required this.description,
    required this.requestDate,
    this.startTime,
    this.endTime,
    required this.status,
    this.requestType = 'extra_work',
    this.beforeFaceUrl,
    this.newFaceUrl,
    required this.createdAt,
  });

  bool get isFaceChange => requestType == 'face_change';
  bool get isAccountDeletion => requestType == 'account_deletion';

  factory ExtraWorkRequest.fromJson(Map<String, dynamic> j) => ExtraWorkRequest(
        id: j['id'],
        userId: j['user_id'],
        description: j['description'] ?? '',
        requestDate: j['request_date'] ?? '',
        startTime: j['start_time'],
        endTime: j['end_time'],
        status: j['status'] ?? 'pending',
        requestType: j['request_type'] ?? 'extra_work',
        beforeFaceUrl: j['before_face_url'],
        newFaceUrl: j['new_face_url'],
        createdAt: DateTime.parse(j['created_at']),
      );
}

class AppVersionInfo {
  final String platform;
  final String minVersion;
  final String latestVersion;
  final bool forceUpdate;
  final String? updateUrl;
  final String? message;

  AppVersionInfo({
    required this.platform,
    required this.minVersion,
    required this.latestVersion,
    required this.forceUpdate,
    this.updateUrl,
    this.message,
  });

  factory AppVersionInfo.fromJson(Map<String, dynamic> j) => AppVersionInfo(
        platform: j['platform'],
        minVersion: j['min_version'],
        latestVersion: j['latest_version'],
        forceUpdate: j['force_update'] ?? false,
        updateUrl: j['update_url'],
        message: j['message'],
      );
}

class WorkerDetail {
  final int id;
  final String fullName;
  final String? phoneNumber;
  final String role;
  final int? companyId;
  final int? departmentId;
  final int? positionId;
  final double baseSalary;
  final bool faceEnrolled;
  final String? avatarUrl;
  final bool isOnShift;
  final String? companyName;
  final String? departmentName;
  final String? positionName;

  WorkerDetail({
    required this.id,
    required this.fullName,
    this.phoneNumber,
    this.role = 'worker',
    this.companyId,
    this.departmentId,
    this.positionId,
    this.baseSalary = 0,
    this.faceEnrolled = false,
    this.avatarUrl,
    this.isOnShift = false,
    this.companyName,
    this.departmentName,
    this.positionName,
  });

  factory WorkerDetail.fromJson(Map<String, dynamic> j) => WorkerDetail(
        id: j['id'],
        fullName: j['full_name'] ?? '',
        phoneNumber: j['phone_number'],
        role: j['role'] ?? 'worker',
        companyId: j['company_id'],
        departmentId: j['department_id'],
        positionId: j['position_id'],
        baseSalary: (j['base_salary'] ?? 0).toDouble(),
        faceEnrolled: j['face_enrolled'] ?? false,
        avatarUrl: j['avatar_url'],
        isOnShift: j['is_on_shift'] ?? false,
        companyName: j['company_name'],
        departmentName: j['department_name'],
        positionName: j['position_name'],
      );
}

class DashboardStats {
  final int totalWorkers;
  final int presentToday;
  final int absentToday;
  final int onShiftNow;
  final int pendingRequests;
  final double totalFinesMonth;
  final double totalBonusesMonth;

  DashboardStats({
    this.totalWorkers = 0,
    this.presentToday = 0,
    this.absentToday = 0,
    this.onShiftNow = 0,
    this.pendingRequests = 0,
    this.totalFinesMonth = 0,
    this.totalBonusesMonth = 0,
  });

  factory DashboardStats.fromJson(Map<String, dynamic> j) => DashboardStats(
        totalWorkers: j['total_workers'] ?? 0,
        presentToday: j['present_today'] ?? 0,
        absentToday: j['absent_today'] ?? 0,
        onShiftNow: j['on_shift_now'] ?? 0,
        pendingRequests: j['pending_requests'] ?? 0,
        totalFinesMonth: (j['total_fines_month'] ?? 0).toDouble(),
        totalBonusesMonth: (j['total_bonuses_month'] ?? 0).toDouble(),
      );
}

class CompanyPublic {
  final int id;
  final String name;
  final double? lat;
  final double? lon;
  final int radius;
  final int? workerCount;

  CompanyPublic({
    required this.id,
    required this.name,
    this.lat,
    this.lon,
    this.radius = 50,
    this.workerCount,
  });

  factory CompanyPublic.fromJson(Map<String, dynamic> j) => CompanyPublic(
        id: j['id'],
        name: j['name'] ?? '',
        lat: (j['lat'] as num?)?.toDouble(),
        lon: (j['lon'] as num?)?.toDouble(),
        radius: j['radius'] ?? 50,
        workerCount: j['worker_count'],
      );
}

class WorkerLive {
  final int userId;
  final String fullName;
  final String? avatarUrl;
  final double latitude;
  final double longitude;
  final double? accuracy;
  final int? batteryLevel;
  final bool isWithinOffice;
  final String? officeName;
  final double? distanceToOffice;
  final DateTime lastSeen;
  final int minutesAgo;

  WorkerLive({
    required this.userId,
    required this.fullName,
    this.avatarUrl,
    required this.latitude,
    required this.longitude,
    this.accuracy,
    this.batteryLevel,
    this.isWithinOffice = false,
    this.officeName,
    this.distanceToOffice,
    required this.lastSeen,
    required this.minutesAgo,
  });

  factory WorkerLive.fromJson(Map<String, dynamic> j) => WorkerLive(
        userId: j['user_id'],
        fullName: j['full_name'] ?? '',
        avatarUrl: j['avatar_url'],
        latitude: (j['latitude'] as num).toDouble(),
        longitude: (j['longitude'] as num).toDouble(),
        accuracy: (j['accuracy'] as num?)?.toDouble(),
        batteryLevel: j['battery_level'],
        isWithinOffice: j['is_within_office'] ?? false,
        officeName: j['office_name'],
        distanceToOffice: (j['distance_to_office'] as num?)?.toDouble(),
        lastSeen: DateTime.parse(j['last_seen']),
        minutesAgo: j['minutes_ago'] ?? 0,
      );
}

class DepartmentPublic {
  final int id;
  final String name;
  final int companyId;

  DepartmentPublic({required this.id, required this.name, required this.companyId});

  factory DepartmentPublic.fromJson(Map<String, dynamic> j) => DepartmentPublic(
        id: j['id'],
        name: j['name'] ?? '',
        companyId: j['company_id'],
      );
}

class PositionPublic {
  final int id;
  final String name;
  final int companyId;

  PositionPublic({required this.id, required this.name, required this.companyId});

  factory PositionPublic.fromJson(Map<String, dynamic> j) => PositionPublic(
        id: j['id'],
        name: j['name'] ?? '',
        companyId: j['company_id'],
      );
}
