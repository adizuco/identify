"""Pydantic schemas for Mobile App API. Swagger documentation source."""
from datetime import datetime, date, time
from typing import Optional, List
from pydantic import BaseModel, Field


# ====================== AUTH ======================

class LoginRequest(BaseModel):
    phone: str = Field(..., description="Telefon raqam, masalan +998901234567", example="+998901234567")
    password: str = Field(..., description="Parol", example="12345")


class TokenResponse(BaseModel):
    access_token: str = Field(..., description="JWT Bearer token")
    token_type: str = Field(default="bearer", description="Token turi")
    expires_in_days: int = Field(default=30, description="Token muddati (kun)")
    user: "UserPublic"


class UserPublic(BaseModel):
    id: int
    full_name: str
    phone_number: str
    role: str = Field(..., description="super_admin | company_admin | worker")
    company_id: Optional[int] = None
    company_name: Optional[str] = None
    department_id: Optional[int] = None
    position_id: Optional[int] = None
    base_salary: Optional[float] = 0
    photo_url: Optional[str] = None
    avatar_url: Optional[str] = None
    face_enrolled: Optional[bool] = False


# ====================== ATTENDANCE ======================

class AttendanceEntry(BaseModel):
    id: int
    user_id: int
    company_id: int
    type: str = Field(..., description="in | out")
    time: datetime


class AttendanceVerifyResponse(BaseModel):
    success: bool
    message: str
    attendance_type: Optional[str] = None
    timestamp: Optional[str] = None
    location_name: Optional[str] = None
    distance: Optional[int] = None
    confidence: Optional[float] = None
    error: Optional[str] = Field(None, description="face_mismatch | too_far")


# ====================== SCHEDULE ======================

class ScheduleResponse(BaseModel):
    id: Optional[int] = None
    user_id: Optional[int] = None
    start_time: Optional[str] = Field(None, description="HH:MM:SS")
    end_time: Optional[str] = Field(None, description="HH:MM:SS")
    name: Optional[str] = None


# ====================== BRANCH ======================

class BranchPublic(BaseModel):
    id: int
    name: str
    address: Optional[str] = None
    lat: float
    lon: float
    radius: int = 200


# ====================== SALARY ======================

class SalarySummary(BaseModel):
    base_salary: float = 0
    bonuses: float = 0
    fines: float = 0
    paid: float = 0
    remaining: float = 0
    total: float = 0


class PaymentPublic(BaseModel):
    id: int
    amount: float
    month: Optional[str] = None
    year: Optional[int] = None
    payment_date: Optional[date] = None
    note: Optional[str] = None


class BonusPublic(BaseModel):
    id: int
    amount: float
    reason: Optional[str] = None
    bonus_date: Optional[date] = None


class FineChargePublic(BaseModel):
    id: int
    fine_type: Optional[str] = Field(None, description="late_arrival | no_show | missing_day | early_leave")
    amount: float
    reason: Optional[str] = None
    charged_date: Optional[date] = None


# ====================== REQUESTS ======================

class ExtraWorkRequest(BaseModel):
    description: str = Field(..., description="Ariza tavsifi", example="Bayram kuni qo'shimcha smena")
    request_date: date = Field(..., description="So'ralayotgan sana", example="2026-05-15")
    start_time: Optional[time] = Field(None, example="09:00:00")
    end_time: Optional[time] = Field(None, example="18:00:00")


class ExtraWorkRequestPublic(BaseModel):
    id: int
    user_id: int
    description: str
    request_date: date
    start_time: Optional[time] = None
    end_time: Optional[time] = None
    status: str = Field(..., description="pending | approved | rejected")
    request_type: str = Field("extra_work", description="extra_work | face_change | account_deletion")
    before_face_url: Optional[str] = None
    new_face_url: Optional[str] = None
    created_at: datetime


# ====================== DEPARTMENT / POSITION ======================

class DepartmentPublic(BaseModel):
    id: int
    name: str
    company_id: int


class PositionPublic(BaseModel):
    id: int
    name: str
    company_id: int


# ====================== HOLIDAY ======================

class HolidayPublic(BaseModel):
    id: int
    date: date
    name: str
    company_id: int


# ====================== COMMON ======================

class MessageResponse(BaseModel):
    success: bool
    message: str


class HealthResponse(BaseModel):
    status: str = "ok"
    version: str = "1.0.0"


# ====================== MOBILE: PASSWORD / OTP ======================

class PasswordChangeRequest(BaseModel):
    current_password: str = Field(..., min_length=1, description="Joriy parol")
    new_password: str = Field(..., min_length=4, description="Yangi parol (kamida 4 belgi)")


class ForgotPasswordRequest(BaseModel):
    phone: str = Field(..., description="Telefon raqam, masalan +998901234567", example="+998901234567")


class ForgotPasswordResponse(BaseModel):
    success: bool
    message: str
    delivery: str = Field(..., description="telegram | none — qayerga OTP yuborildi")
    expires_in_seconds: int = 600


class ResetPasswordRequest(BaseModel):
    phone: str = Field(..., example="+998901234567")
    code: str = Field(..., min_length=4, max_length=8, example="123456")
    new_password: str = Field(..., min_length=4, example="newpass123")


# ====================== MOBILE: FACE ENROLLMENT ======================

class FaceEnrollResponse(BaseModel):
    success: bool
    message: str
    photo_url: Optional[str] = None
    confidence: Optional[float] = None


# ====================== MOBILE: DEVICE TOKEN ======================

class DeviceTokenRequest(BaseModel):
    fcm_token: str = Field(..., description="Firebase Cloud Messaging token")
    platform: str = Field(..., description="android | ios | web", example="android")
    app_version: Optional[str] = Field(None, example="1.0.0")


# ====================== MOBILE: APP VERSION ======================

class AppVersionResponse(BaseModel):
    platform: str
    min_version: str
    latest_version: str
    force_update: bool
    update_url: Optional[str] = None
    message: Optional[str] = None


# ====================== MOBILE: AVATAR ======================

class AvatarResponse(BaseModel):
    success: bool
    avatar_url: str


# ====================== LOCATION TRACKING ======================

class LocationPingRequest(BaseModel):
    latitude: float = Field(..., example=41.311081)
    longitude: float = Field(..., example=69.240562)
    accuracy: Optional[float] = Field(None, description="GPS accuracy in meters")
    battery_level: Optional[int] = Field(None, ge=0, le=100, description="0-100")


class WorkerLiveLocation(BaseModel):
    user_id: int
    full_name: str
    avatar_url: Optional[str] = None
    latitude: float
    longitude: float
    accuracy: Optional[float] = None
    battery_level: Optional[int] = None
    is_within_office: bool = False
    office_name: Optional[str] = None
    distance_to_office: Optional[float] = None
    last_seen: datetime
    minutes_ago: int


# ====================== ADMIN: WORKERS ======================

class WorkerRow(BaseModel):
    id: int
    full_name: str
    phone_number: Optional[str] = None
    role: str = "worker"
    company_id: Optional[int] = None
    department_id: Optional[int] = None
    position_id: Optional[int] = None
    base_salary: float = 0
    face_enrolled: bool = False
    avatar_url: Optional[str] = None
    is_on_shift: bool = False


class WorkerDetail(WorkerRow):
    company_name: Optional[str] = None
    department_name: Optional[str] = None
    position_name: Optional[str] = None


# ====================== ADMIN: DASHBOARD ======================

class DashboardStats(BaseModel):
    total_workers: int = 0
    present_today: int = 0
    absent_today: int = 0
    on_shift_now: int = 0
    pending_requests: int = 0
    total_fines_month: float = 0
    total_bonuses_month: float = 0


# ====================== ADMIN: COMPANIES ======================

class CompanyPublic(BaseModel):
    id: int
    name: str
    lat: Optional[float] = None
    lon: Optional[float] = None
    radius: int = 50
    worker_count: Optional[int] = None


# ====================== ADMIN: FINES / BONUSES ======================

class FineCreateRequest(BaseModel):
    user_id: int
    amount: float = Field(..., gt=0)
    reason: Optional[str] = None
    fine_type: Optional[str] = Field(None, description="late_arrival | no_show | missing_day | early_leave | custom")
    charged_date: Optional[date] = None


class BonusCreateRequest(BaseModel):
    user_id: int
    amount: float = Field(..., gt=0)
    reason: Optional[str] = None
    bonus_date: Optional[date] = None


class RequestStatusUpdate(BaseModel):
    status: str = Field(..., description="approved | rejected")


# ====================== ADMIN: WORKER CREATE/UPDATE ======================

class WorkerCreateRequest(BaseModel):
    full_name: str = Field(..., min_length=1, description="To'liq ism")
    phone_number: str = Field(..., description="+998901234567")
    password: str = Field("1234", min_length=4, description="Parol")
    role: str = Field("worker", description="worker | company_admin")
    company_id: Optional[int] = None
    department_id: Optional[int] = None
    position_id: Optional[int] = None
    base_salary: float = 0


class WorkerUpdateRequest(BaseModel):
    full_name: Optional[str] = None
    phone_number: Optional[str] = None
    password: Optional[str] = None
    role: Optional[str] = None
    department_id: Optional[int] = None
    position_id: Optional[int] = None
    base_salary: Optional[float] = None


# ====================== ADMIN: BRANCH CREATE/UPDATE ======================

class BranchCreateRequest(BaseModel):
    name: str = Field(..., min_length=1)
    lat: float
    lon: float
    address: Optional[str] = None
    radius: int = 200


class BranchUpdateRequest(BaseModel):
    name: Optional[str] = None
    lat: Optional[float] = None
    lon: Optional[float] = None
    address: Optional[str] = None
    radius: Optional[int] = None


# ====================== ADMIN: SALARY PAYMENT ======================

class SalaryPaymentCreate(BaseModel):
    user_id: int
    amount: float = Field(..., gt=0)
    month: Optional[str] = None
    year: Optional[int] = None
    note: Optional[str] = None
    payment_date: Optional[date] = None


class SalaryPaymentUpdate(BaseModel):
    amount: Optional[float] = None
    month: Optional[str] = None
    year: Optional[int] = None
    note: Optional[str] = None


# Resolve forward references
TokenResponse.model_rebuild()
