import os
import logging
import random
import string
import tempfile
from concurrent.futures import ThreadPoolExecutor
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone
from typing import List, Optional

from fastapi import FastAPI, UploadFile, File, Form, HTTPException, Depends, Query
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv

from faceboy import FaceAttendanceSystem
from db_client import supabase
from telegram_auth import validate_init_data
from utils import get_user_by_telegram_id, get_company, check_location
from auth import (
    authenticate_user, create_token, get_current_user, require_role
)
from notify import send_telegram_message
from schemas import (
    LoginRequest, TokenResponse, UserPublic,
    AttendanceEntry, AttendanceVerifyResponse,
    ScheduleResponse, BranchPublic,
    SalarySummary, PaymentPublic, BonusPublic, FineChargePublic,
    ExtraWorkRequest, ExtraWorkRequestPublic,
    DepartmentPublic, PositionPublic, HolidayPublic,
    MessageResponse, HealthResponse,
    PasswordChangeRequest, ForgotPasswordRequest, ForgotPasswordResponse,
    ResetPasswordRequest, FaceEnrollResponse, DeviceTokenRequest,
    AppVersionResponse, AvatarResponse,
    LocationPingRequest, WorkerLiveLocation,
    WorkerRow, WorkerDetail, DashboardStats, CompanyPublic,
    FineCreateRequest, BonusCreateRequest, RequestStatusUpdate,
    WorkerCreateRequest, WorkerUpdateRequest,
    BranchCreateRequest, BranchUpdateRequest,
    SalaryPaymentCreate, SalaryPaymentUpdate,
)

load_dotenv()

logging.basicConfig(
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
    level=logging.INFO,
)
logger = logging.getLogger(__name__)

BOT_TOKEN = os.getenv("TELEGRAM_BOT_TOKEN")
FRONTEND_URL = os.getenv("FRONTEND_URL", "https://www.identify.uz")

system = FaceAttendanceSystem()
executor = ThreadPoolExecutor(max_workers=2)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """DeepFace modelini startup da yuklash (warm-up)."""
    logger.info("Warming up DeepFace model...")
    try:
        import asyncio
        loop = asyncio.get_event_loop()
        faces = await loop.run_in_executor(executor, system.get_all_faces)
        logger.info(f"Model warmed up. {len(faces)} faces registered.")
    except Exception as e:
        logger.warning(f"Model warm-up failed (will load on first request): {e}")
    yield


tags_metadata = [
    {"name": "Health", "description": "Tizim holati va versiya."},
    {"name": "Auth", "description": "Foydalanuvchi autentifikatsiyasi (JWT) va parol tiklash."},
    {"name": "Profile", "description": "Joriy foydalanuvchi profili va shaxsiy ma'lumotlari."},
    {"name": "Face", "description": "Yuz ro'yxatga olish (mobile app uchun)."},
    {"name": "Attendance", "description": "Davomat: yuz va GPS orqali tasdiqlash, tarix."},
    {"name": "Schedule", "description": "Ish jadvali."},
    {"name": "Branches", "description": "Filiallar (shoxobchalar) ro'yxati."},
    {"name": "Salary", "description": "Ish haqi: asosiy, bonus, jarima, to'langan, qolgan."},
    {"name": "Fines", "description": "Xodimga tayinlangan jarimalar."},
    {"name": "Requests", "description": "Qo'shimcha ish arizalari."},
    {"name": "Catalog", "description": "Kompaniya ma'lumotnomalari: bo'limlar, lavozimlar, bayramlar."},
    {"name": "App", "description": "Mobile app metadata: versiya, push token."},
    {"name": "Admin", "description": "Admin panel uchun: boshqaruv, xodimlar, hisobotlar."},
    {"name": "Telegram", "description": "Telegram Mini-App uchun mavjud endpoint'lar (legacy)."},
]


app = FastAPI(
    title="Identify HRD Mobile API",
    description="""
**Identify HRD** mobile ilovasi uchun REST API.

## Autentifikatsiya

Aksariyat endpoint'lar **JWT Bearer token** talab qiladi.
1. `POST /api/v1/auth/login` orqali phone + password yuborib token oling.
2. Keyingi so'rovlarda `Authorization: Bearer <token>` header'ini qo'shing.

Token muddati — **30 kun**.

## Swagger ishlatish

- Pastdagi har bir endpoint'da **Try it out** bosing.
- Token kerakli endpoint'lar uchun yuqori o'ng burchakdagi 🔒 **Authorize** tugmasi orqali kiritiladi.

## Telefon format

Telefonlar `+998901234567` formatida (xalqaro kod bilan).
    """,
    version="1.0.0",
    contact={
        "name": "Identify HRD",
        "url": "https://www.identify.uz",
    },
    lifespan=lifespan,
    openapi_tags=tags_metadata,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


# ====================== HELPERS ======================


def _user_to_public(user: dict) -> dict:
    """DB user -> UserPublic dict."""
    company_name = None
    if user.get("company_id"):
        company = get_company(user["company_id"])
        if company:
            company_name = company.get("name")
    photo_url = None
    supabase_url = os.getenv("SUPABASE_URL", "")
    if supabase_url:
        photo_url = f"{supabase_url}/storage/v1/object/public/faces/{user['id']}.jpg"
    return {
        "id": user["id"],
        "full_name": user.get("full_name", ""),
        "phone_number": user.get("phone_number", ""),
        "role": user.get("role", "worker"),
        "company_id": user.get("company_id"),
        "company_name": company_name,
        "department_id": user.get("department_id"),
        "position_id": user.get("position_id"),
        "base_salary": float(user.get("base_salary") or 0),
        "photo_url": photo_url,
        "avatar_url": user.get("avatar_url"),
        "face_enrolled": bool(user.get("face_enrolled")),
    }


def _sum_amounts(rows: list) -> float:
    return float(sum(float(r.get("amount") or 0) for r in (rows or [])))


def _phone_lookup(phone: str) -> Optional[dict]:
    """Find user by phone — handles +/no-plus and whitespace variants."""
    p = (phone or "").strip().replace(" ", "")
    candidates = [p]
    if p.startswith("+"):
        candidates.append(p[1:])
    else:
        candidates.append("+" + p)
    for c in candidates:
        res = supabase.table("users").select("*").eq("phone_number", c).execute()
        if res.data:
            return res.data[0]
    return None


def _generate_otp(length: int = 6) -> str:
    return "".join(random.choices(string.digits, k=length))


# ====================== HEALTH ======================


@app.get(
    "/api/v1/health",
    response_model=HealthResponse,
    tags=["Health"],
    summary="Tizim holati",
)
async def health():
    return HealthResponse(status="ok", version="1.0.0")


# ====================== AUTH ======================


@app.post(
    "/api/v1/auth/login",
    response_model=TokenResponse,
    tags=["Auth"],
    summary="Telefon + parol bilan kirish",
    responses={401: {"description": "Telefon yoki parol noto'g'ri"}},
)
async def login(body: LoginRequest):
    """Phone va parol orqali JWT token oling. Token 30 kun amal qiladi."""
    user = authenticate_user(body.phone, body.password)
    if not user:
        raise HTTPException(status_code=401, detail="Telefon raqam yoki parol noto'g'ri")
    token = create_token(user["id"], user["role"])
    return TokenResponse(
        access_token=token,
        token_type="bearer",
        expires_in_days=30,
        user=UserPublic(**_user_to_public(user)),
    )


@app.post(
    "/api/v1/me/password",
    response_model=MessageResponse,
    tags=["Auth"],
    summary="Parolni o'zgartirish",
    description="Joriy parolni tekshirib, yangi parolni o'rnatadi.",
)
async def change_password(body: PasswordChangeRequest, user: dict = Depends(get_current_user)):
    if user.get("password") != body.current_password:
        raise HTTPException(status_code=400, detail="Joriy parol noto'g'ri")
    if body.new_password == body.current_password:
        raise HTTPException(status_code=400, detail="Yangi parol joriy parol bilan bir xil bo'lishi mumkin emas")
    supabase.table("users").update({"password": body.new_password}).eq("id", user["id"]).execute()
    return MessageResponse(success=True, message="Parol muvaffaqiyatli yangilandi")


@app.post(
    "/api/v1/auth/forgot",
    response_model=ForgotPasswordResponse,
    tags=["Auth"],
    summary="Parolni unutdim — OTP yuborish",
    description=(
        "Telefon raqam asosida 6 xonali OTP kodi yaratiladi va Telegram orqali yuboriladi. "
        "Kod 10 daqiqa amal qiladi. Foydalanuvchi avval Telegram bot'ga ulangan bo'lishi kerak."
    ),
)
async def forgot_password(body: ForgotPasswordRequest):
    user = _phone_lookup(body.phone)
    # Always reply success-ish to avoid leaking which phones exist
    if not user:
        return ForgotPasswordResponse(success=True, message="Agar raqam tizimda bo'lsa, kod yuborildi", delivery="none")

    tg_id = user.get("telegram_id")
    if not tg_id:
        return ForgotPasswordResponse(
            success=False,
            message="Bu raqam Telegram bot'ga ulangan emas. Iltimos, adminga murojaat qiling.",
            delivery="none",
        )

    code = _generate_otp(6)
    expires_at = datetime.now(timezone.utc) + timedelta(minutes=10)

    # Invalidate previous unused codes
    supabase.table("password_resets").update({"used_at": datetime.now(timezone.utc).isoformat()}).eq("user_id", user["id"]).is_("used_at", "null").execute()

    supabase.table("password_resets").insert({
        "user_id": user["id"],
        "code": code,
        "expires_at": expires_at.isoformat(),
    }).execute()

    text = (
        f"🔐 <b>Identify HRD</b>\n\n"
        f"Parolni tiklash kodi: <code>{code}</code>\n\n"
        f"Kod 10 daqiqa amal qiladi.\n"
        f"Agar siz so'rov bermagan bo'lsangiz, bu xabarni e'tiborsiz qoldiring."
    )
    delivered = send_telegram_message(int(tg_id), text)

    return ForgotPasswordResponse(
        success=delivered,
        message="Kod Telegram orqali yuborildi" if delivered else "Telegram'ga yuborib bo'lmadi. Adminga murojaat qiling.",
        delivery="telegram" if delivered else "none",
        expires_in_seconds=600,
    )


@app.post(
    "/api/v1/auth/reset",
    response_model=MessageResponse,
    tags=["Auth"],
    summary="OTP bilan parolni tiklash",
    description="`/auth/forgot` orqali yuborilgan 6 xonali kodni va yangi parolni yuboring.",
)
async def reset_password(body: ResetPasswordRequest):
    user = _phone_lookup(body.phone)
    if not user:
        raise HTTPException(status_code=400, detail="Foydalanuvchi topilmadi")

    res = (
        supabase.table("password_resets")
        .select("*")
        .eq("user_id", user["id"])
        .is_("used_at", "null")
        .order("created_at", desc=True)
        .limit(1)
        .execute()
    )
    if not res.data:
        raise HTTPException(status_code=400, detail="Kod topilmadi. Yangi kod so'rang.")

    reset_row = res.data[0]

    # Expiry
    try:
        exp = datetime.fromisoformat(reset_row["expires_at"].replace("Z", "+00:00"))
    except Exception:
        exp = datetime.now(timezone.utc) - timedelta(seconds=1)
    if datetime.now(timezone.utc) > exp:
        raise HTTPException(status_code=400, detail="Kod muddati tugagan. Yangi kod so'rang.")

    # Attempts cap (max 5 wrong attempts)
    attempts = int(reset_row.get("attempts") or 0)
    if attempts >= 5:
        raise HTTPException(status_code=429, detail="Juda ko'p urinish. Yangi kod so'rang.")

    if (reset_row.get("code") or "").strip() != body.code.strip():
        supabase.table("password_resets").update({"attempts": attempts + 1}).eq("id", reset_row["id"]).execute()
        raise HTTPException(status_code=400, detail="Kod noto'g'ri")

    # Success — update password, mark code as used
    supabase.table("users").update({"password": body.new_password}).eq("id", user["id"]).execute()
    supabase.table("password_resets").update({"used_at": datetime.now(timezone.utc).isoformat()}).eq("id", reset_row["id"]).execute()

    return MessageResponse(success=True, message="Parol muvaffaqiyatli tiklandi")


# ====================== PROFILE ======================


@app.get(
    "/api/v1/me",
    response_model=UserPublic,
    tags=["Profile"],
    summary="Joriy foydalanuvchi profili",
)
async def get_me(user: dict = Depends(get_current_user)):
    return UserPublic(**_user_to_public(user))


@app.post(
    "/api/v1/me/face/enroll",
    response_model=FaceEnrollResponse,
    tags=["Face"],
    summary="Yuzni ro'yxatga olish (mobile app)",
    description=(
        "Foydalanuvchi selfie yuboradi. Tizim yuz mavjudligini tekshiradi, "
        "rasmni Supabase Storage'ga `<user_id>.jpg` nomi bilan saqlaydi va "
        "DeepFace embedding cache'ni yangilaydi. Keyinchalik bu rasm yuz tasdiqlash uchun ishlatiladi."
    ),
)
async def enroll_face(
    photo: UploadFile = File(..., description="Selfie .jpg/.png"),
    user: dict = Depends(get_current_user),
):
    if user.get("role") not in ("worker", "company_admin", "super_admin"):
        raise HTTPException(status_code=403, detail="Faqat xodim yoki admin yuz ro'yxatga ololadi")
    user_id = user["id"]
    temp_path = None
    try:
        contents = await photo.read()
        with tempfile.NamedTemporaryFile(suffix=".jpg", delete=False) as tmp:
            tmp.write(contents)
            temp_path = tmp.name

        import asyncio
        loop = asyncio.get_event_loop()
        ok = await loop.run_in_executor(executor, system.add_known_face, str(user_id), temp_path)
        if not ok:
            raise HTTPException(status_code=400, detail="Rasmda yuz topilmadi yoki rasm yaroqsiz")

        supabase.table("users").update({
            "face_enrolled": True,
            "face_enrolled_at": datetime.now(timezone.utc).isoformat(),
        }).eq("id", user_id).execute()

        supabase_url = os.getenv("SUPABASE_URL", "")
        photo_url = f"{supabase_url}/storage/v1/object/public/faces/{user_id}.jpg" if supabase_url else None

        return FaceEnrollResponse(
            success=True,
            message="Yuz muvaffaqiyatli ro'yxatga olindi",
            photo_url=photo_url,
        )
    finally:
        if temp_path and os.path.exists(temp_path):
            os.remove(temp_path)


@app.post(
    "/api/v1/me/face/change-request",
    response_model=ExtraWorkRequestPublic,
    tags=["Face"],
    summary="Yuzni almashtirish arizasi (yangi rasm bilan)",
    description=(
        "Foydalanuvchi yangi selfie yuboradi. Rasm 'pending' sifatida saqlanadi "
        "(joriy yuz O'ZGARMAYDI) va admin tasdiqlashi uchun ariza yaratiladi. "
        "Admin arizada eski va yangi rasmni ko'radi. Tasdiqlangach yangi rasm "
        "asosiy yuz sifatida o'rnatiladi."
    ),
    status_code=201,
)
async def request_face_change(
    photo: UploadFile = File(..., description="Yangi selfie .jpg/.png"),
    user: dict = Depends(get_current_user),
):
    user_id = user["id"]
    supabase_url = os.getenv("SUPABASE_URL", "")
    contents = await photo.read()

    # Yangi rasmni "pending" sifatida saqlaymiz — joriy yuz fayli (`<id>.jpg`) tegilmaydi.
    pending_path = f"pending_{user_id}.jpg"
    try:
        supabase.storage.from_("faces").upload(
            pending_path,
            contents,
            {"upsert": "true", "content-type": photo.content_type or "image/jpeg"},
        )
    except Exception as e:
        logger.exception("Pending face upload failed")
        raise HTTPException(status_code=500, detail=f"Rasmni saqlab bo'lmadi: {e}")

    new_face_url = (
        f"{supabase_url}/storage/v1/object/public/faces/{pending_path}" if supabase_url else pending_path
    )
    before_face_url = (
        f"{supabase_url}/storage/v1/object/public/faces/{user_id}.jpg"
        if supabase_url and user.get("face_enrolled")
        else None
    )

    payload = {
        "company_id": user["company_id"],
        "user_id": user_id,
        "description": "[FACE CHANGE REQUEST] Yuzni almashtirish so'rovi",
        "request_date": date.today().isoformat(),
        "status": "pending",
        "request_type": "face_change",
        "before_face_url": before_face_url,
        "new_face_url": new_face_url,
    }
    res = supabase.table("extra_work_requests").insert(payload).execute()
    if not res.data:
        raise HTTPException(status_code=500, detail="Ariza yaratib bo'lmadi")
    return ExtraWorkRequestPublic(**res.data[0])


@app.post(
    "/api/v1/me/avatar",
    response_model=AvatarResponse,
    tags=["Profile"],
    summary="Profil rasm yuklash",
    description="Avatar — `face/enroll` dan farqli, yuz tanish uchun ishlatilmaydi.",
)
async def upload_avatar(
    photo: UploadFile = File(...),
    user: dict = Depends(get_current_user),
):
    user_id = user["id"]
    contents = await photo.read()
    ext = (photo.filename or "").lower().split(".")[-1] if "." in (photo.filename or "") else "jpg"
    if ext not in ("jpg", "jpeg", "png"):
        ext = "jpg"
    storage_path = f"avatar_{user_id}.{ext}"
    try:
        supabase.storage.from_("faces").upload(storage_path, contents, {"upsert": "true", "content-type": photo.content_type or "image/jpeg"})
    except Exception as e:
        logger.exception("Avatar upload failed")
        raise HTTPException(status_code=500, detail=f"Yuklab bo'lmadi: {e}")

    supabase_url = os.getenv("SUPABASE_URL", "")
    avatar_url = f"{supabase_url}/storage/v1/object/public/faces/{storage_path}" if supabase_url else storage_path
    supabase.table("users").update({"avatar_url": avatar_url}).eq("id", user_id).execute()
    return AvatarResponse(success=True, avatar_url=avatar_url)


@app.post(
    "/api/v1/me/device-token",
    response_model=MessageResponse,
    tags=["App"],
    summary="FCM device token saqlash",
    description="Push notification yuborish uchun token saqlash. Bitta user'da bir nechta qurilma bo'lishi mumkin.",
)
async def register_device_token(body: DeviceTokenRequest, user: dict = Depends(get_current_user)):
    payload = {
        "user_id": user["id"],
        "fcm_token": body.fcm_token,
        "platform": body.platform,
        "app_version": body.app_version,
        "last_seen": datetime.now(timezone.utc).isoformat(),
    }
    # Upsert: if token exists, refresh last_seen + user
    existing = supabase.table("user_devices").select("id").eq("fcm_token", body.fcm_token).execute()
    if existing.data:
        supabase.table("user_devices").update(payload).eq("fcm_token", body.fcm_token).execute()
    else:
        supabase.table("user_devices").insert(payload).execute()
    return MessageResponse(success=True, message="Device saqlandi")


@app.delete(
    "/api/v1/me/device-token",
    response_model=MessageResponse,
    tags=["App"],
    summary="Device token o'chirish (logout)",
)
async def remove_device_token(fcm_token: str = Query(...), user: dict = Depends(get_current_user)):
    supabase.table("user_devices").delete().eq("user_id", user["id"]).eq("fcm_token", fcm_token).execute()
    return MessageResponse(success=True, message="Device o'chirildi")


# ====================== LOCATION TRACKING ======================

@app.post(
    "/api/v1/me/location",
    response_model=MessageResponse,
    tags=["Attendance"],
    summary="Lokatsiya ping (mobile foreground service)",
    description="Ish vaqtida (check-in qilingandan keyin) har 5 daqiqada chaqiriladi. is_on_shift=false bo'lsa serverdan signal kelib, mobile service to'xtaydi.",
)
async def upload_my_location(
    body: LocationPingRequest,
    user: dict = Depends(get_current_user),
):
    company_id = user.get("company_id")
    if not company_id:
        raise HTTPException(status_code=400, detail="Kompaniya biriktirilmagan")

    if not user.get("is_on_shift"):
        return MessageResponse(success=False, message="Ish vaqti emas")

    is_within, distance, closest_loc = check_location(body.latitude, body.longitude, company_id)
    now = datetime.now(timezone.utc).isoformat()

    supabase.table("worker_locations").insert({
        "user_id": user["id"],
        "company_id": company_id,
        "latitude": body.latitude,
        "longitude": body.longitude,
        "accuracy": body.accuracy,
        "battery_level": body.battery_level,
        "is_within_office": bool(is_within),
        "office_name": closest_loc,
        "distance_to_office": distance,
    }).execute()

    supabase.table("users").update({
        "last_lat": body.latitude,
        "last_lng": body.longitude,
        "last_location_at": now,
    }).eq("id", user["id"]).execute()

    return MessageResponse(success=True, message="ok")


@app.get(
    "/api/v1/admin/workers/live",
    response_model=List[WorkerLiveLocation],
    tags=["Attendance"],
    summary="Real-time aktiv xodimlar lokatsiyasi (admin)",
    description="Hozir ish vaqtida bo'lgan barcha xodimlarning so'nggi lokatsiyasi. Admin xarita uchun.",
)
async def admin_workers_live(
    admin: dict = Depends(require_role("company_admin", "super_admin")),
):
    company_id = admin.get("company_id")
    if not company_id:
        raise HTTPException(status_code=400, detail="Kompaniya biriktirilmagan")

    res = (
        supabase.table("users")
        .select("id, full_name, avatar_url, last_lat, last_lng, last_location_at")
        .eq("company_id", company_id)
        .eq("is_on_shift", True)
        .not_.is_("last_lat", "null")
        .execute()
    )

    out: List[WorkerLiveLocation] = []
    now = datetime.now(timezone.utc)
    for u in res.data or []:
        last_at = u.get("last_location_at")
        if not last_at:
            continue
        last_dt = datetime.fromisoformat(last_at.replace("Z", "+00:00"))
        minutes_ago = int((now - last_dt).total_seconds() // 60)

        latest = (
            supabase.table("worker_locations")
            .select("accuracy, battery_level, is_within_office, office_name, distance_to_office")
            .eq("user_id", u["id"])
            .order("created_at", desc=True)
            .limit(1)
            .execute()
        )
        extras = latest.data[0] if latest.data else {}

        out.append(WorkerLiveLocation(
            user_id=u["id"],
            full_name=u.get("full_name") or "Xodim",
            avatar_url=u.get("avatar_url"),
            latitude=u["last_lat"],
            longitude=u["last_lng"],
            accuracy=extras.get("accuracy"),
            battery_level=extras.get("battery_level"),
            is_within_office=bool(extras.get("is_within_office")),
            office_name=extras.get("office_name"),
            distance_to_office=extras.get("distance_to_office"),
            last_seen=last_dt,
            minutes_ago=minutes_ago,
        ))
    return out


@app.get(
    "/api/v1/me/shift-status",
    tags=["Attendance"],
    summary="Hozir ish vaqtimi (mobile service polling uchun)",
    description="Mobile foreground service har ping'dan oldin tekshiradi — agar false bo'lsa, GPS o'chiriladi.",
)
async def my_shift_status(user: dict = Depends(get_current_user)):
    return {"is_on_shift": bool(user.get("is_on_shift"))}


@app.get(
    "/api/v1/app/version",
    response_model=AppVersionResponse,
    tags=["App"],
    summary="App versiya talablari",
    description="Mobile app start'da chaqirish: agar foydalanuvchi versiyasi < min_version → majburiy yangilash.",
)
async def app_version(platform: str = Query(..., regex="^(android|ios)$")):
    res = supabase.table("app_config").select("*").eq("platform", platform).limit(1).execute()
    if not res.data:
        return AppVersionResponse(
            platform=platform, min_version="1.0.0", latest_version="1.0.0", force_update=False
        )
    row = res.data[0]
    return AppVersionResponse(
        platform=row["platform"],
        min_version=row["min_version"],
        latest_version=row["latest_version"],
        force_update=bool(row.get("force_update")),
        update_url=row.get("update_url"),
        message=row.get("message"),
    )


@app.get(
    "/api/v1/me/schedule",
    response_model=Optional[ScheduleResponse],
    tags=["Schedule"],
    summary="Mening ish jadvalim",
)
async def my_schedule(user: dict = Depends(get_current_user)):
    res = supabase.table("schedules").select("*").eq("user_id", user["id"]).limit(1).execute()
    if not res.data:
        return None
    s = res.data[0]
    return ScheduleResponse(
        id=s["id"],
        user_id=s["user_id"],
        start_time=s.get("start_time"),
        end_time=s.get("end_time"),
        name=s.get("name"),
    )


@app.get(
    "/api/v1/me/branches",
    response_model=List[BranchPublic],
    tags=["Branches"],
    summary="Mening biriktirilgan filiallarim",
)
async def my_branches(user: dict = Depends(get_current_user)):
    ub = supabase.table("user_branches").select("office_id").eq("user_id", user["id"]).execute()
    office_ids = [x["office_id"] for x in (ub.data or [])]
    if not office_ids:
        # Fallback: companyning hamma filiallari
        if user.get("company_id"):
            res = supabase.table("offices").select("*").eq("company_id", user["company_id"]).execute()
            return [BranchPublic(**o) for o in (res.data or [])]
        return []
    res = supabase.table("offices").select("*").in_("id", office_ids).execute()
    return [BranchPublic(**o) for o in (res.data or [])]


# ====================== ATTENDANCE ======================


@app.get(
    "/api/v1/me/attendance",
    response_model=List[AttendanceEntry],
    tags=["Attendance"],
    summary="Mening davomat tarixim",
)
async def my_attendance(
    limit: int = Query(50, ge=1, le=500),
    user: dict = Depends(get_current_user),
):
    res = (
        supabase.table("entries")
        .select("*")
        .eq("user_id", user["id"])
        .order("time", desc=True)
        .limit(limit)
        .execute()
    )
    return [AttendanceEntry(**e) for e in (res.data or [])]


@app.post(
    "/api/v1/attendance/verify-mobile",
    response_model=AttendanceVerifyResponse,
    tags=["Attendance"],
    summary="Davomat (mobile app): yuz + GPS",
    description=(
        "Selfie va GPS koordinata yuboring. Tizim yuzni tekshiradi, "
        "lokatsiyani ofis/filiallar bilan solishtiradi va davomatni qayd etadi."
    ),
)
async def attendance_verify_mobile(
    photo: UploadFile = File(..., description="Selfie .jpg/.png"),
    latitude: float = Form(..., example=41.311081),
    longitude: float = Form(..., example=69.240562),
    attendance_type: str = Form("in", description="in | out", example="in"),
    user: dict = Depends(get_current_user),
):
    if user.get("role") != "worker":
        raise HTTPException(status_code=403, detail="Faqat xodim accounti uchun")

    user_id = user["id"]
    company_id = user["company_id"]

    temp_path = None
    try:
        contents = await photo.read()
        with tempfile.NamedTemporaryFile(suffix=".jpg", delete=False) as tmp:
            tmp.write(contents)
            temp_path = tmp.name

        import asyncio
        loop = asyncio.get_event_loop()
        rec_id, confidence = await loop.run_in_executor(
            executor, system.recognize_face_from_image, temp_path, str(user_id)
        )

        if not rec_id or str(rec_id) != str(user_id):
            return AttendanceVerifyResponse(
                success=False,
                error="face_mismatch",
                message="Yuzingiz mos kelmadi. Qayta urinib ko'ring.",
                confidence=float(confidence) if confidence else 0,
            )

        is_within, distance, closest_loc = check_location(latitude, longitude, company_id)

        if not is_within:
            company = get_company(company_id)
            radius = (company.get("radius") or 50) if company else 50
            return AttendanceVerifyResponse(
                success=False,
                error="too_far",
                message=f"Ofisdan uzoqdasiz! Masofa: {distance}m",
                distance=distance,
                location_name=closest_loc,
            )

        check_type = "in" if attendance_type == "in" else "out"
        timestamp = await loop.run_in_executor(
            executor, system.mark_attendance, user_id, company_id, check_type
        )

        # Toggle on-shift flag so the mobile foreground service knows
        # whether to keep pinging location.
        supabase.table("users").update({
            "is_on_shift": check_type == "in",
            "last_lat": latitude,
            "last_lng": longitude,
            "last_location_at": datetime.now(timezone.utc).isoformat(),
        }).eq("id", user_id).execute()

        return AttendanceVerifyResponse(
            success=True,
            message="Muvaffaqiyatli!",
            location_name=closest_loc,
            distance=distance,
            timestamp=timestamp,
            confidence=float(confidence),
            attendance_type=attendance_type,
        )

    finally:
        if temp_path and os.path.exists(temp_path):
            os.remove(temp_path)


# ====================== SALARY ======================


@app.get(
    "/api/v1/me/salary",
    response_model=SalarySummary,
    tags=["Salary"],
    summary="Ish haqi xulosasi",
    description="Asosiy + Bonus − Jarima = Jami. To'langan va qolgan summa.",
)
async def my_salary(user: dict = Depends(get_current_user)):
    base = float(user.get("base_salary") or 0)
    b = supabase.table("salary_bonuses").select("amount").eq("user_id", user["id"]).execute()
    f = supabase.table("fine_charges").select("amount").eq("user_id", user["id"]).execute()
    p = supabase.table("salary_payments").select("amount").eq("user_id", user["id"]).execute()
    bonuses = _sum_amounts(b.data)
    fines = _sum_amounts(f.data)
    paid = _sum_amounts(p.data)
    total = base + bonuses - fines
    return SalarySummary(
        base_salary=base,
        bonuses=bonuses,
        fines=fines,
        paid=paid,
        remaining=total - paid,
        total=total,
    )


@app.get(
    "/api/v1/me/payments",
    response_model=List[PaymentPublic],
    tags=["Salary"],
    summary="Mening ish haqi to'lovlarim tarixi",
)
async def my_payments(user: dict = Depends(get_current_user)):
    res = (
        supabase.table("salary_payments")
        .select("*")
        .eq("user_id", user["id"])
        .order("payment_date", desc=True)
        .execute()
    )
    return [PaymentPublic(**p) for p in (res.data or [])]


@app.get(
    "/api/v1/me/bonuses",
    response_model=List[BonusPublic],
    tags=["Salary"],
    summary="Mening bonuslarim tarixi",
)
async def my_bonuses(user: dict = Depends(get_current_user)):
    res = (
        supabase.table("salary_bonuses")
        .select("*")
        .eq("user_id", user["id"])
        .order("bonus_date", desc=True)
        .execute()
    )
    return [BonusPublic(**b) for b in (res.data or [])]


@app.get(
    "/api/v1/me/fines",
    response_model=List[FineChargePublic],
    tags=["Fines"],
    summary="Menga tayinlangan jarimalar",
)
async def my_fines(user: dict = Depends(get_current_user)):
    res = (
        supabase.table("fine_charges")
        .select("*")
        .eq("user_id", user["id"])
        .order("charged_date", desc=True)
        .execute()
    )
    return [FineChargePublic(**c) for c in (res.data or [])]


# ====================== EXTRA WORK REQUESTS ======================


@app.get(
    "/api/v1/me/requests",
    response_model=List[ExtraWorkRequestPublic],
    tags=["Requests"],
    summary="Mening qo'shimcha ish arizalarim",
)
async def my_requests(user: dict = Depends(get_current_user)):
    res = (
        supabase.table("extra_work_requests")
        .select("*")
        .eq("user_id", user["id"])
        .order("created_at", desc=True)
        .execute()
    )
    return [ExtraWorkRequestPublic(**r) for r in (res.data or [])]


@app.post(
    "/api/v1/me/requests",
    response_model=ExtraWorkRequestPublic,
    tags=["Requests"],
    summary="Yangi qo'shimcha ish arizasi yuborish",
    status_code=201,
)
async def create_request(body: ExtraWorkRequest, user: dict = Depends(get_current_user)):
    payload = {
        "company_id": user["company_id"],
        "user_id": user["id"],
        "description": body.description,
        "request_date": body.request_date.isoformat(),
        "start_time": body.start_time.isoformat() if body.start_time else None,
        "end_time": body.end_time.isoformat() if body.end_time else None,
        "status": "pending",
    }
    res = supabase.table("extra_work_requests").insert(payload).execute()
    if not res.data:
        raise HTTPException(status_code=500, detail="Ariza yaratib bo'lmadi")
    return ExtraWorkRequestPublic(**res.data[0])


# ====================== CATALOG ======================


@app.get(
    "/api/v1/departments",
    response_model=List[DepartmentPublic],
    tags=["Catalog"],
    summary="Kompaniyamning bo'limlari",
)
async def list_departments(user: dict = Depends(get_current_user)):
    if not user.get("company_id"):
        return []
    res = supabase.table("departments").select("*").eq("company_id", user["company_id"]).execute()
    return [DepartmentPublic(**d) for d in (res.data or [])]


@app.get(
    "/api/v1/positions",
    response_model=List[PositionPublic],
    tags=["Catalog"],
    summary="Kompaniyamning lavozimlari",
)
async def list_positions(user: dict = Depends(get_current_user)):
    if not user.get("company_id"):
        return []
    res = supabase.table("positions").select("*").eq("company_id", user["company_id"]).execute()
    return [PositionPublic(**p) for p in (res.data or [])]


@app.get(
    "/api/v1/holidays",
    response_model=List[HolidayPublic],
    tags=["Catalog"],
    summary="Kompaniyamning bayramlari / dam olish kunlari",
)
async def list_holidays(user: dict = Depends(get_current_user)):
    if not user.get("company_id"):
        return []
    res = (
        supabase.table("holidays")
        .select("*")
        .eq("company_id", user["company_id"])
        .order("date", desc=False)
        .execute()
    )
    return [HolidayPublic(**h) for h in (res.data or [])]


# ====================== ADMIN ENDPOINTS ======================


@app.get(
    "/api/v1/admin/dashboard",
    response_model=DashboardStats,
    tags=["Admin"],
    summary="Admin boshqaruv paneli statistikasi",
)
async def admin_dashboard(admin: dict = Depends(require_role("company_admin", "super_admin"))):
    company_id = admin.get("company_id")
    if not company_id and admin["role"] != "super_admin":
        raise HTTPException(status_code=400, detail="Kompaniya biriktirilmagan")

    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")

    if admin["role"] == "super_admin" and not company_id:
        workers_res = supabase.table("users").select("id", count="exact").eq("role", "worker").execute()
        on_shift_res = supabase.table("users").select("id", count="exact").eq("is_on_shift", True).execute()
        entries_today = supabase.table("entries").select("user_id").filter("time", "gte", f"{today}T00:00:00").execute()
        total_workers = workers_res.count if hasattr(workers_res, 'count') and workers_res.count else len(workers_res.data or [])
        on_shift = len(on_shift_res.data or [])
        present_ids = set(e["user_id"] for e in (entries_today.data or []))
        present_today = len(present_ids)
        pending_res = supabase.table("extra_work_requests").select("id", count="exact").eq("status", "pending").execute()
        fines_res = supabase.table("fine_charges").select("amount").execute()
        bonuses_res = supabase.table("salary_bonuses").select("amount").execute()
        return DashboardStats(
            total_workers=total_workers,
            present_today=present_today,
            absent_today=max(0, total_workers - present_today),
            on_shift_now=on_shift,
            pending_requests=pending_res.count if hasattr(pending_res, 'count') and pending_res.count else len(pending_res.data or []),
            total_fines_month=float(sum(float(r.get("amount") or 0) for r in (fines_res.data or []))),
            total_bonuses_month=float(sum(float(r.get("amount") or 0) for r in (bonuses_res.data or []))),
        )

    workers_res = supabase.table("users").select("id", count="exact").eq("company_id", company_id).eq("role", "worker").execute()
    total_workers = workers_res.count if hasattr(workers_res, 'count') and workers_res.count else len(workers_res.data or [])

    on_shift_res = supabase.table("users").select("id").eq("company_id", company_id).eq("is_on_shift", True).execute()
    on_shift = len(on_shift_res.data or [])

    entries_today = supabase.table("entries").select("user_id").eq("company_id", company_id).filter("time", "gte", f"{today}T00:00:00").execute()
    present_ids = set(e["user_id"] for e in (entries_today.data or []))
    present_today = len(present_ids)

    pending_res = supabase.table("extra_work_requests").select("id", count="exact").eq("company_id", company_id).eq("status", "pending").execute()

    month_start = datetime.now(timezone.utc).replace(day=1).strftime("%Y-%m-%d")
    fines_res = supabase.table("fine_charges").select("amount").eq("company_id", company_id).filter("charged_date", "gte", month_start).execute()
    bonuses_res = supabase.table("salary_bonuses").select("amount").eq("company_id", company_id).filter("bonus_date", "gte", month_start).execute()

    return DashboardStats(
        total_workers=total_workers,
        present_today=present_today,
        absent_today=max(0, total_workers - present_today),
        on_shift_now=on_shift,
        pending_requests=pending_res.count if hasattr(pending_res, 'count') and pending_res.count else len(pending_res.data or []),
        total_fines_month=float(sum(float(r.get("amount") or 0) for r in (fines_res.data or []))),
        total_bonuses_month=float(sum(float(r.get("amount") or 0) for r in (bonuses_res.data or []))),
    )


@app.get(
    "/api/v1/admin/workers",
    response_model=List[WorkerDetail],
    tags=["Admin"],
    summary="Xodimlar ro'yxati (admin)",
    description="Kompaniya yoki barcha xodimlar. super_admin hammasini, company_admin o'z kompaniyasini ko'radi.",
)
async def admin_list_workers(
    search: Optional[str] = Query(None, description="Ism yoki telefon bo'yicha qidirish"),
    admin: dict = Depends(require_role("company_admin", "super_admin")),
):
    company_id = admin.get("company_id")

    if admin["role"] == "super_admin":
        query = supabase.table("users").select("*").eq("role", "worker")
    else:
        if not company_id:
            return []
        query = supabase.table("users").select("*").eq("company_id", company_id).eq("role", "worker")

    if search:
        query = query.or_(f"full_name.ilike.%{search}%,phone_number.ilike.%{search}%")

    res = query.order("full_name").execute()
    out = []
    for u in (res.data or []):
        company_name = None
        if u.get("company_id"):
            c = get_company(u["company_id"])
            if c:
                company_name = c.get("name")

        dept_name = None
        if u.get("department_id"):
            d = supabase.table("departments").select("name").eq("id", u["department_id"]).limit(1).execute()
            if d.data:
                dept_name = d.data[0]["name"]

        pos_name = None
        if u.get("position_id"):
            p = supabase.table("positions").select("name").eq("id", u["position_id"]).limit(1).execute()
            if p.data:
                pos_name = p.data[0]["name"]

        out.append(WorkerDetail(
            id=u["id"],
            full_name=u.get("full_name", ""),
            phone_number=u.get("phone_number"),
            role=u.get("role", "worker"),
            company_id=u.get("company_id"),
            department_id=u.get("department_id"),
            position_id=u.get("position_id"),
            base_salary=float(u.get("base_salary") or 0),
            face_enrolled=bool(u.get("face_enrolled")),
            avatar_url=u.get("avatar_url"),
            is_on_shift=bool(u.get("is_on_shift")),
            company_name=company_name,
            department_name=dept_name,
            position_name=pos_name,
        ))
    return out


@app.get(
    "/api/v1/admin/workers/{worker_id}",
    response_model=WorkerDetail,
    tags=["Admin"],
    summary="Bitta xodim tafsilotlari",
)
async def admin_get_worker(worker_id: int, admin: dict = Depends(require_role("company_admin", "super_admin"))):
    res = supabase.table("users").select("*").eq("id", worker_id).eq("role", "worker").limit(1).execute()
    if not res.data:
        raise HTTPException(status_code=404, detail="Xodim topilmadi")
    u = res.data[0]

    if admin["role"] == "company_admin" and u.get("company_id") != admin.get("company_id"):
        raise HTTPException(status_code=403, detail="Bu xodim sizning kompaniyangizga tegishli emas")

    company_name = None
    if u.get("company_id"):
        c = get_company(u["company_id"])
        if c:
            company_name = c.get("name")

    dept_name = None
    if u.get("department_id"):
        d = supabase.table("departments").select("name").eq("id", u["department_id"]).limit(1).execute()
        if d.data:
            dept_name = d.data[0]["name"]

    pos_name = None
    if u.get("position_id"):
        p = supabase.table("positions").select("name").eq("id", u["position_id"]).limit(1).execute()
        if p.data:
            pos_name = p.data[0]["name"]

    return WorkerDetail(
        id=u["id"],
        full_name=u.get("full_name", ""),
        phone_number=u.get("phone_number"),
        role=u.get("role", "worker"),
        company_id=u.get("company_id"),
        department_id=u.get("department_id"),
        position_id=u.get("position_id"),
        base_salary=float(u.get("base_salary") or 0),
        face_enrolled=bool(u.get("face_enrolled")),
        avatar_url=u.get("avatar_url"),
        is_on_shift=bool(u.get("is_on_shift")),
        company_name=company_name,
        department_name=dept_name,
        position_name=pos_name,
    )


@app.get(
    "/api/v1/admin/attendance",
    response_model=List[AttendanceEntry],
    tags=["Admin"],
    summary="Kompniya davomat tarixi (admin)",
    description="Barcha xodimlarning davomat yozuvlari. Filter: worker_id, sana.",
)
async def admin_attendance(
    worker_id: Optional[int] = Query(None),
    date_from: Optional[str] = Query(None, description="YYYY-MM-DD"),
    date_to: Optional[str] = Query(None, description="YYYY-MM-DD"),
    limit: int = Query(100, ge=1, le=1000),
    admin: dict = Depends(require_role("company_admin", "super_admin")),
):
    company_id = admin.get("company_id")

    if admin["role"] == "super_admin":
        query = supabase.table("entries").select("*").order("time", desc=True).limit(limit)
    else:
        if not company_id:
            return []
        query = supabase.table("entries").select("*").eq("company_id", company_id).order("time", desc=True).limit(limit)

    if worker_id:
        query = query.eq("user_id", worker_id)
    if date_from:
        query = query.filter("time", "gte", f"{date_from}T00:00:00")
    if date_to:
        query = query.filter("time", "lte", f"{date_to}T23:59:59")

    res = query.execute()
    return [AttendanceEntry(**e) for e in (res.data or [])]


@app.get(
    "/api/v1/admin/requests",
    response_model=List[ExtraWorkRequestPublic],
    tags=["Admin"],
    summary="Barcha arizalar (admin)",
    description="Kompaniyaning barcha qo'shimcha ish arizalari.",
)
async def admin_list_requests(
    status: Optional[str] = Query(None, description="pending | approved | rejected"),
    admin: dict = Depends(require_role("company_admin", "super_admin")),
):
    company_id = admin.get("company_id")

    if admin["role"] == "super_admin":
        query = supabase.table("extra_work_requests").select("*").order("created_at", desc=True)
    else:
        if not company_id:
            return []
        query = supabase.table("extra_work_requests").select("*").eq("company_id", company_id).order("created_at", desc=True)

    if status:
        query = query.eq("status", status)

    res = query.execute()
    return [ExtraWorkRequestPublic(**r) for r in (res.data or [])]


async def _promote_pending_face(user_id: int, pending_path: str):
    """Tasdiqlangan yuz almashtirish arizasi: pending rasmni asosiy yuz qilib o'rnatadi."""
    temp_path = None
    try:
        contents = supabase.storage.from_("faces").download(pending_path)
        with tempfile.NamedTemporaryFile(suffix=".jpg", delete=False) as tmp:
            tmp.write(contents)
            temp_path = tmp.name

        import asyncio
        loop = asyncio.get_event_loop()
        ok = await loop.run_in_executor(executor, system.add_known_face, str(user_id), temp_path)
        if not ok:
            raise HTTPException(status_code=400, detail="Yangi rasmni o'rnatib bo'lmadi")

        supabase.table("users").update({
            "face_enrolled": True,
            "face_enrolled_at": datetime.now(timezone.utc).isoformat(),
        }).eq("id", user_id).execute()

        # Pending rasmni promotion'dan keyin tozalaymiz.
        try:
            supabase.storage.from_("faces").remove([pending_path])
        except Exception:
            logger.warning("Pending yuz rasmini o'chirib bo'lmadi (approve)")
    finally:
        if temp_path and os.path.exists(temp_path):
            os.remove(temp_path)


@app.patch(
    "/api/v1/admin/requests/{request_id}",
    response_model=ExtraWorkRequestPublic,
    tags=["Admin"],
    summary="Ariza statusini o'zgartirish (approve/reject)",
)
async def admin_update_request(request_id: int, body: RequestStatusUpdate, admin: dict = Depends(require_role("company_admin", "super_admin"))):
    if body.status not in ("approved", "rejected"):
        raise HTTPException(status_code=400, detail="Status faqat 'approved' yoki 'rejected' bo'lishi mumkin")

    res = supabase.table("extra_work_requests").select("*").eq("id", request_id).limit(1).execute()
    if not res.data:
        raise HTTPException(status_code=404, detail="Ariza topilmadi")

    req = res.data[0]
    if admin["role"] == "company_admin" and req.get("company_id") != admin.get("company_id"):
        raise HTTPException(status_code=403, detail="Bu ariza sizning kompaniyangizga tegishli emas")

    # Yuzni almashtirish arizasi: pending rasmni o'rnatish yoki tozalash.
    if req.get("request_type") == "face_change":
        pending_path = f"pending_{req['user_id']}.jpg"
        if body.status == "approved":
            await _promote_pending_face(req["user_id"], pending_path)
        else:
            try:
                supabase.storage.from_("faces").remove([pending_path])
            except Exception:
                logger.warning("Pending yuz rasmini o'chirib bo'lmadi (reject)")

    update_res = supabase.table("extra_work_requests").update({"status": body.status}).eq("id", request_id).execute()

    updated = supabase.table("extra_work_requests").select("*").eq("id", request_id).limit(1).execute()
    return ExtraWorkRequestPublic(**updated.data[0])


@app.post(
    "/api/v1/admin/fines",
    response_model=FineChargePublic,
    tags=["Admin"],
    summary="Xodimga jarima tayinlash",
    status_code=201,
)
async def admin_create_fine(body: FineCreateRequest, admin: dict = Depends(require_role("company_admin", "super_admin"))):
    worker = supabase.table("users").select("*").eq("id", body.user_id).limit(1).execute()
    if not worker.data:
        raise HTTPException(status_code=404, detail="Xodim topilmadi")

    if admin["role"] == "company_admin" and worker.data[0].get("company_id") != admin.get("company_id"):
        raise HTTPException(status_code=403, detail="Bu xodim sizning kompaniyangizga tegishli emas")

    payload = {
        "user_id": body.user_id,
        "company_id": worker.data[0]["company_id"],
        "amount": body.amount,
        "reason": body.reason,
        "fine_type": body.fine_type,
        "charged_date": (body.charged_date or date.today()).isoformat(),
    }
    res = supabase.table("fine_charges").insert(payload).execute()
    if not res.data:
        raise HTTPException(status_code=500, detail="Jarima yaratib bo'lmadi")
    row = res.data[0]
    return FineChargePublic(
        id=row["id"],
        fine_type=row.get("fine_type"),
        amount=float(row.get("amount") or 0),
        reason=row.get("reason"),
        charged_date=row.get("charged_date"),
    )


@app.get(
    "/api/v1/admin/fines",
    response_model=List[FineChargePublic],
    tags=["Admin"],
    summary="Kompaniya jarimalari (admin)",
)
async def admin_list_fines(
    worker_id: Optional[int] = Query(None),
    admin: dict = Depends(require_role("company_admin", "super_admin")),
):
    company_id = admin.get("company_id")

    if admin["role"] == "super_admin":
        query = supabase.table("fine_charges").select("*").order("charged_date", desc=True)
    else:
        if not company_id:
            return []
        query = supabase.table("fine_charges").select("*").eq("company_id", company_id).order("charged_date", desc=True)

    if worker_id:
        query = query.eq("user_id", worker_id)

    res = query.execute()
    return [FineChargePublic(**c) for c in (res.data or [])]


@app.post(
    "/api/v1/admin/bonuses",
    response_model=BonusPublic,
    tags=["Admin"],
    summary="Xodimga bonus tayinlash",
    status_code=201,
)
async def admin_create_bonus(body: BonusCreateRequest, admin: dict = Depends(require_role("company_admin", "super_admin"))):
    worker = supabase.table("users").select("*").eq("id", body.user_id).limit(1).execute()
    if not worker.data:
        raise HTTPException(status_code=404, detail="Xodim topilmadi")

    if admin["role"] == "company_admin" and worker.data[0].get("company_id") != admin.get("company_id"):
        raise HTTPException(status_code=403, detail="Bu xodim sizning kompaniyangizga tegishli emas")

    payload = {
        "user_id": body.user_id,
        "company_id": worker.data[0]["company_id"],
        "amount": body.amount,
        "reason": body.reason,
        "bonus_date": (body.bonus_date or date.today()).isoformat(),
    }
    res = supabase.table("salary_bonuses").insert(payload).execute()
    if not res.data:
        raise HTTPException(status_code=500, detail="Bonus yaratib bo'lmadi")
    row = res.data[0]
    return BonusPublic(
        id=row["id"],
        amount=float(row.get("amount") or 0),
        reason=row.get("reason"),
        bonus_date=row.get("bonus_date"),
    )


@app.get(
    "/api/v1/admin/bonuses",
    response_model=List[BonusPublic],
    tags=["Admin"],
    summary="Kompaniya bonuslari (admin)",
)
async def admin_list_bonuses(
    worker_id: Optional[int] = Query(None),
    admin: dict = Depends(require_role("company_admin", "super_admin")),
):
    company_id = admin.get("company_id")

    if admin["role"] == "super_admin":
        query = supabase.table("salary_bonuses").select("*").order("bonus_date", desc=True)
    else:
        if not company_id:
            return []
        query = supabase.table("salary_bonuses").select("*").eq("company_id", company_id).order("bonus_date", desc=True)

    if worker_id:
        query = query.eq("user_id", worker_id)

    res = query.execute()
    return [BonusPublic(**b) for b in (res.data or [])]


@app.get(
    "/api/v1/admin/companies",
    response_model=List[CompanyPublic],
    tags=["Admin"],
    summary="Kompaniyalar ro'yxati (super_admin)",
)
async def admin_list_companies(admin: dict = Depends(require_role("super_admin"))):
    companies = get_companies()
    out = []
    for c in companies:
        workers_res = supabase.table("users").select("id", count="exact").eq("company_id", c["id"]).eq("role", "worker").execute()
        wc = len(workers_res.data or [])
        out.append(CompanyPublic(
            id=c["id"],
            name=c["name"],
            lat=c.get("lat"),
            lon=c.get("lon"),
            radius=c.get("radius", 50),
            worker_count=wc,
        ))
    return out


@app.get(
    "/api/v1/admin/workers/{worker_id}/salary",
    response_model=SalarySummary,
    tags=["Admin"],
    summary="Xodim maosh xulosasi (admin)",
)
async def admin_worker_salary(worker_id: int, admin: dict = Depends(require_role("company_admin", "super_admin"))):
    worker = supabase.table("users").select("*").eq("id", worker_id).limit(1).execute()
    if not worker.data:
        raise HTTPException(status_code=404, detail="Xodim topilmadi")
    u = worker.data[0]

    if admin["role"] == "company_admin" and u.get("company_id") != admin.get("company_id"):
        raise HTTPException(status_code=403, detail="Bu xodim sizning kompaniyangizga tegishli emas")

    base = float(u.get("base_salary") or 0)
    b = supabase.table("salary_bonuses").select("amount").eq("user_id", u["id"]).execute()
    f = supabase.table("fine_charges").select("amount").eq("user_id", u["id"]).execute()
    p = supabase.table("salary_payments").select("amount").eq("user_id", u["id"]).execute()
    bonuses = _sum_amounts(b.data)
    fines = _sum_amounts(f.data)
    paid = _sum_amounts(p.data)
    total = base + bonuses - fines
    return SalarySummary(
        base_salary=base, bonuses=bonuses, fines=fines, paid=paid, remaining=total - paid, total=total,
    )


@app.delete(
    "/api/v1/admin/fines/{fine_id}",
    response_model=MessageResponse,
    tags=["Admin"],
    summary="Jarimani o'chirish",
)
async def admin_delete_fine(fine_id: int, admin: dict = Depends(require_role("company_admin", "super_admin"))):
    res = supabase.table("fine_charges").select("*").eq("id", fine_id).limit(1).execute()
    if not res.data:
        raise HTTPException(status_code=404, detail="Jarima topilmadi")

    if admin["role"] == "company_admin" and res.data[0].get("company_id") != admin.get("company_id"):
        raise HTTPException(status_code=403, detail="Bu jarima sizning kompaniyangizga tegishli emas")

    supabase.table("fine_charges").delete().eq("id", fine_id).execute()
    return MessageResponse(success=True, message="Jarima o'chirildi")


@app.delete(
    "/api/v1/admin/bonuses/{bonus_id}",
    response_model=MessageResponse,
    tags=["Admin"],
    summary="Bonusni o'chirish",
)
async def admin_delete_bonus(bonus_id: int, admin: dict = Depends(require_role("company_admin", "super_admin"))):
    res = supabase.table("salary_bonuses").select("*").eq("id", bonus_id).limit(1).execute()
    if not res.data:
        raise HTTPException(status_code=404, detail="Bonus topilmadi")

    if admin["role"] == "company_admin" and res.data[0].get("company_id") != admin.get("company_id"):
        raise HTTPException(status_code=403, detail="Bu bonus sizning kompaniyangizga tegishli emas")

    supabase.table("salary_bonuses").delete().eq("id", bonus_id).execute()
    return MessageResponse(success=True, message="Bonus o'chirildi")


# ====================== ADMIN: WORKER CRUD ======================


@app.post(
    "/api/v1/admin/workers",
    response_model=WorkerDetail,
    tags=["Admin"],
    summary="Yangi xodim qo'shish",
    status_code=201,
)
async def admin_create_worker(body: WorkerCreateRequest, admin: dict = Depends(require_role("company_admin", "super_admin"))):
    company_id = body.company_id if admin["role"] == "super_admin" else admin.get("company_id")
    if not company_id:
        raise HTTPException(status_code=400, detail="Kompaniya biriktirilmagan")

    existing = supabase.table("users").select("id").eq("phone_number", body.phone_number).execute()
    if existing.data:
        raise HTTPException(status_code=409, detail="Bu telefon raqam bilan foydalanuvchi mavjud")

    payload = {
        "full_name": body.full_name,
        "phone_number": body.phone_number,
        "password": body.password,
        "role": body.role,
        "company_id": company_id,
        "department_id": body.department_id,
        "position_id": body.position_id,
        "base_salary": body.base_salary,
    }
    res = supabase.table("users").insert(payload).execute()
    if not res.data:
        raise HTTPException(status_code=500, detail="Xodim qo'shib bo'lmadi")

    u = res.data[0]
    company_name = None
    if u.get("company_id"):
        c = get_company(u["company_id"])
        if c:
            company_name = c.get("name")

    dept_name = None
    if u.get("department_id"):
        d = supabase.table("departments").select("name").eq("id", u["department_id"]).limit(1).execute()
        if d.data:
            dept_name = d.data[0]["name"]

    pos_name = None
    if u.get("position_id"):
        p = supabase.table("positions").select("name").eq("id", u["position_id"]).limit(1).execute()
        if p.data:
            pos_name = p.data[0]["name"]

    return WorkerDetail(
        id=u["id"], full_name=u.get("full_name", ""), phone_number=u.get("phone_number"),
        role=u.get("role", "worker"), company_id=u.get("company_id"),
        department_id=u.get("department_id"), position_id=u.get("position_id"),
        base_salary=float(u.get("base_salary") or 0), face_enrolled=bool(u.get("face_enrolled")),
        avatar_url=u.get("avatar_url"), is_on_shift=bool(u.get("is_on_shift")),
        company_name=company_name, department_name=dept_name, position_name=pos_name,
    )


@app.patch(
    "/api/v1/admin/workers/{worker_id}",
    response_model=WorkerDetail,
    tags=["Admin"],
    summary="Xodim ma'lumotlarini tahrirlash",
)
async def admin_update_worker(worker_id: int, body: WorkerUpdateRequest, admin: dict = Depends(require_role("company_admin", "super_admin"))):
    existing = supabase.table("users").select("*").eq("id", worker_id).limit(1).execute()
    if not existing.data:
        raise HTTPException(status_code=404, detail="Xodim topilmadi")

    if admin["role"] == "company_admin" and existing.data[0].get("company_id") != admin.get("company_id"):
        raise HTTPException(status_code=403, detail="Bu xodim sizning kompaniyangizga tegishli emas")

    payload = {}
    if body.full_name is not None:
        payload["full_name"] = body.full_name
    if body.phone_number is not None:
        payload["phone_number"] = body.phone_number
    if body.password is not None:
        payload["password"] = body.password
    if body.role is not None:
        if body.role not in ("worker", "company_admin"):
            raise HTTPException(status_code=400, detail="Rol faqat 'worker' yoki 'company_admin' bo'lishi mumkin")
        payload["role"] = body.role
    if body.department_id is not None:
        payload["department_id"] = body.department_id
    if body.position_id is not None:
        payload["position_id"] = body.position_id
    if body.base_salary is not None:
        payload["base_salary"] = body.base_salary

    if not payload:
        raise HTTPException(status_code=400, detail="Hech narsa o'zgartirilmadi")

    res = supabase.table("users").update(payload).eq("id", worker_id).execute()
    if not res.data:
        raise HTTPException(status_code=500, detail="Yangilab bo'lmadi")

    u = res.data[0]
    company_name = None
    if u.get("company_id"):
        c = get_company(u["company_id"])
        if c:
            company_name = c.get("name")

    dept_name = None
    if u.get("department_id"):
        d = supabase.table("departments").select("name").eq("id", u["department_id"]).limit(1).execute()
        if d.data:
            dept_name = d.data[0]["name"]

    pos_name = None
    if u.get("position_id"):
        p = supabase.table("positions").select("name").eq("id", u["position_id"]).limit(1).execute()
        if p.data:
            pos_name = p.data[0]["name"]

    return WorkerDetail(
        id=u["id"], full_name=u.get("full_name", ""), phone_number=u.get("phone_number"),
        role=u.get("role", "worker"), company_id=u.get("company_id"),
        department_id=u.get("department_id"), position_id=u.get("position_id"),
        base_salary=float(u.get("base_salary") or 0), face_enrolled=bool(u.get("face_enrolled")),
        avatar_url=u.get("avatar_url"), is_on_shift=bool(u.get("is_on_shift")),
        company_name=company_name, department_name=dept_name, position_name=pos_name,
    )


@app.delete(
    "/api/v1/admin/workers/{worker_id}",
    response_model=MessageResponse,
    tags=["Admin"],
    summary="Xodimni o'chirish",
)
async def admin_delete_worker(worker_id: int, admin: dict = Depends(require_role("company_admin", "super_admin"))):
    existing = supabase.table("users").select("*").eq("id", worker_id).limit(1).execute()
    if not existing.data:
        raise HTTPException(status_code=404, detail="Xodim topilmadi")

    if admin["role"] == "company_admin" and existing.data[0].get("company_id") != admin.get("company_id"):
        raise HTTPException(status_code=403, detail="Bu xodim sizning kompaniyangizga tegishli emas")

    for table in ["schedules", "entries", "user_branches", "fine_charges", "salary_payments",
                   "salary_bonuses", "extra_work_requests", "worker_locations", "password_resets", "user_devices"]:
        try:
            supabase.table(table).delete().eq("user_id", worker_id).execute()
        except Exception:
            pass

    supabase.table("users").delete().eq("id", worker_id).execute()
    return MessageResponse(success=True, message="Xodim muvaffaqiyatli o'chirildi")


# ====================== ADMIN: BRANCHES CRUD ======================


@app.post(
    "/api/v1/admin/branches",
    response_model=BranchPublic,
    tags=["Admin"],
    summary="Yangi filial qo'shish",
    status_code=201,
)
async def admin_create_branch(body: BranchCreateRequest, admin: dict = Depends(require_role("company_admin", "super_admin"))):
    company_id = admin.get("company_id")
    if not company_id:
        raise HTTPException(status_code=400, detail="Kompaniya biriktirilmagan")

    payload = {
        "name": body.name,
        "lat": body.lat,
        "lon": body.lon,
        "address": body.address,
        "radius": body.radius,
        "company_id": company_id,
    }
    res = supabase.table("offices").insert(payload).execute()
    if not res.data:
        raise HTTPException(status_code=500, detail="Filial qo'shib bo'lmadi")
    return BranchPublic(**res.data[0])


@app.patch(
    "/api/v1/admin/branches/{branch_id}",
    response_model=BranchPublic,
    tags=["Admin"],
    summary="Filialni tahrirlash",
)
async def admin_update_branch(branch_id: int, body: BranchUpdateRequest, admin: dict = Depends(require_role("company_admin", "super_admin"))):
    existing = supabase.table("offices").select("*").eq("id", branch_id).limit(1).execute()
    if not existing.data:
        raise HTTPException(status_code=404, detail="Filial topilmadi")

    if admin["role"] == "company_admin" and existing.data[0].get("company_id") != admin.get("company_id"):
        raise HTTPException(status_code=403, detail="Bu filial sizning kompaniyangizga tegishli emas")

    payload = {}
    if body.name is not None:
        payload["name"] = body.name
    if body.lat is not None:
        payload["lat"] = body.lat
    if body.lon is not None:
        payload["lon"] = body.lon
    if body.address is not None:
        payload["address"] = body.address
    if body.radius is not None:
        payload["radius"] = body.radius

    if not payload:
        raise HTTPException(status_code=400, detail="Hech narsa o'zgartirilmadi")

    res = supabase.table("offices").update(payload).eq("id", branch_id).execute()
    if not res.data:
        raise HTTPException(status_code=500, detail="Yangilab bo'lmadi")
    return BranchPublic(**res.data[0])


@app.delete(
    "/api/v1/admin/branches/{branch_id}",
    response_model=MessageResponse,
    tags=["Admin"],
    summary="Filialni o'chirish",
)
async def admin_delete_branch(branch_id: int, admin: dict = Depends(require_role("company_admin", "super_admin"))):
    existing = supabase.table("offices").select("*").eq("id", branch_id).limit(1).execute()
    if not existing.data:
        raise HTTPException(status_code=404, detail="Filial topilmadi")

    if admin["role"] == "company_admin" and existing.data[0].get("company_id") != admin.get("company_id"):
        raise HTTPException(status_code=403, detail="Bu filial sizning kompaniyangizga tegishli emas")

    supabase.table("user_branches").delete().eq("office_id", branch_id).execute()
    supabase.table("offices").delete().eq("id", branch_id).execute()
    return MessageResponse(success=True, message="Filial o'chirildi")


@app.get(
    "/api/v1/admin/branches",
    response_model=List[BranchPublic],
    tags=["Admin"],
    summary="Kompaniya filiallari (admin)",
)
async def admin_list_branches(admin: dict = Depends(require_role("company_admin", "super_admin"))):
    company_id = admin.get("company_id")
    if not company_id:
        return []
    res = supabase.table("offices").select("*").eq("company_id", company_id).execute()
    return [BranchPublic(**o) for o in (res.data or [])]


# ====================== ADMIN: SALARY PAYMENTS ======================


@app.get(
    "/api/v1/admin/payments",
    response_model=List[PaymentPublic],
    tags=["Admin"],
    summary="Kompaniya to'lovlari (admin)",
)
async def admin_list_payments(
    worker_id: Optional[int] = Query(None),
    admin: dict = Depends(require_role("company_admin", "super_admin")),
):
    company_id = admin.get("company_id")
    if admin["role"] == "super_admin":
        query = supabase.table("salary_payments").select("*").order("payment_date", desc=True)
    else:
        if not company_id:
            return []
        query = supabase.table("salary_payments").select("*").eq("company_id", company_id).order("payment_date", desc=True)

    if worker_id:
        query = query.eq("user_id", worker_id)

    res = query.execute()
    return [PaymentPublic(**p) for p in (res.data or [])]


@app.post(
    "/api/v1/admin/payments",
    response_model=PaymentPublic,
    tags=["Admin"],
    summary="To'lov qo'shish",
    status_code=201,
)
async def admin_create_payment(body: SalaryPaymentCreate, admin: dict = Depends(require_role("company_admin", "super_admin"))):
    worker = supabase.table("users").select("*").eq("id", body.user_id).limit(1).execute()
    if not worker.data:
        raise HTTPException(status_code=404, detail="Xodim topilmadi")

    if admin["role"] == "company_admin" and worker.data[0].get("company_id") != admin.get("company_id"):
        raise HTTPException(status_code=403, detail="Bu xodim sizning kompaniyangizga tegishli emas")

    payload = {
        "user_id": body.user_id,
        "company_id": worker.data[0]["company_id"],
        "amount": body.amount,
        "month": body.month,
        "year": body.year,
        "note": body.note,
        "payment_date": (body.payment_date or date.today()).isoformat(),
    }
    res = supabase.table("salary_payments").insert(payload).execute()
    if not res.data:
        raise HTTPException(status_code=500, detail="To'lov qo'shib bo'lmadi")
    row = res.data[0]
    return PaymentPublic(
        id=row["id"], amount=float(row.get("amount") or 0),
        month=row.get("month"), year=row.get("year"),
        payment_date=row.get("payment_date"), note=row.get("note"),
    )


@app.delete(
    "/api/v1/admin/payments/{payment_id}",
    response_model=MessageResponse,
    tags=["Admin"],
    summary="To'lovni o'chirish",
)
async def admin_delete_payment(payment_id: int, admin: dict = Depends(require_role("company_admin", "super_admin"))):
    existing = supabase.table("salary_payments").select("*").eq("id", payment_id).limit(1).execute()
    if not existing.data:
        raise HTTPException(status_code=404, detail="To'lov topilmadi")

    if admin["role"] == "company_admin" and existing.data[0].get("company_id") != admin.get("company_id"):
        raise HTTPException(status_code=403, detail="Bu to'lov sizning kompaniyangizga tegishli emas")

    supabase.table("salary_payments").delete().eq("id", payment_id).execute()
    return MessageResponse(success=True, message="To'lov o'chirildi")


@app.patch(
    "/api/v1/admin/workers/{worker_id}/base-salary",
    response_model=WorkerRow,
    tags=["Admin"],
    summary="Xodim asosiy ish haqini o'zgartirish",
)
async def admin_update_base_salary(worker_id: int, body: dict, admin: dict = Depends(require_role("company_admin", "super_admin"))):
    base_salary = body.get("base_salary")
    if base_salary is None:
        raise HTTPException(status_code=400, detail="base_salary majburiy")

    existing = supabase.table("users").select("*").eq("id", worker_id).limit(1).execute()
    if not existing.data:
        raise HTTPException(status_code=404, detail="Xodim topilmadi")

    if admin["role"] == "company_admin" and existing.data[0].get("company_id") != admin.get("company_id"):
        raise HTTPException(status_code=403, detail="Bu xodim sizning kompaniyangizga tegishli emas")

    res = supabase.table("users").update({"base_salary": float(base_salary)}).eq("id", worker_id).execute()
    if not res.data:
        raise HTTPException(status_code=500, detail="Yangilab bo'lmadi")
    u = res.data[0]
    return WorkerRow(
        id=u["id"], full_name=u.get("full_name", ""), phone_number=u.get("phone_number"),
        role=u.get("role", "worker"), company_id=u.get("company_id"),
        department_id=u.get("department_id"), position_id=u.get("position_id"),
        base_salary=float(u.get("base_salary") or 0), face_enrolled=bool(u.get("face_enrolled")),
        avatar_url=u.get("avatar_url"), is_on_shift=bool(u.get("is_on_shift")),
    )


# ====================== ADMIN: DEPARTMENTS & POSITIONS ======================


@app.post(
    "/api/v1/admin/departments",
    response_model=DepartmentPublic,
    tags=["Admin"],
    summary="Yangi bo'lim qo'shish",
    status_code=201,
)
async def admin_create_department(body: dict, admin: dict = Depends(require_role("company_admin", "super_admin"))):
    name = body.get("name")
    if not name:
        raise HTTPException(status_code=400, detail="Nomi majburiy")
    company_id = admin.get("company_id")
    if not company_id:
        raise HTTPException(status_code=400, detail="Kompaniya biriktirilmagan")
    res = supabase.table("departments").insert({"name": name, "company_id": company_id}).execute()
    if not res.data:
        raise HTTPException(status_code=500, detail="Bo'lim qo'shib bo'lmadi")
    return DepartmentPublic(**res.data[0])


@app.patch(
    "/api/v1/admin/departments/{dept_id}",
    response_model=DepartmentPublic,
    tags=["Admin"],
    summary="Bo'limni tahrirlash",
)
async def admin_update_department(dept_id: int, body: dict, admin: dict = Depends(require_role("company_admin", "super_admin"))):
    existing = supabase.table("departments").select("*").eq("id", dept_id).limit(1).execute()
    if not existing.data:
        raise HTTPException(status_code=404, detail="Bo'lim topilmadi")

    if admin["role"] == "company_admin" and existing.data[0].get("company_id") != admin.get("company_id"):
        raise HTTPException(status_code=403, detail="Bu bo'lim sizning kompaniyangizga tegishli emas")

    name = body.get("name")
    if not name:
        raise HTTPException(status_code=400, detail="Nomi majburiy")

    res = supabase.table("departments").update({"name": name}).eq("id", dept_id).execute()
    if not res.data:
        raise HTTPException(status_code=500, detail="Yangilab bo'lmadi")
    return DepartmentPublic(**res.data[0])


@app.delete(
    "/api/v1/admin/departments/{dept_id}",
    response_model=MessageResponse,
    tags=["Admin"],
    summary="Bo'limni o'chirish",
)
async def admin_delete_department(dept_id: int, admin: dict = Depends(require_role("company_admin", "super_admin"))):
    existing = supabase.table("departments").select("*").eq("id", dept_id).limit(1).execute()
    if not existing.data:
        raise HTTPException(status_code=404, detail="Bo'lim topilmadi")

    if admin["role"] == "company_admin" and existing.data[0].get("company_id") != admin.get("company_id"):
        raise HTTPException(status_code=403, detail="Bu bo'lim sizning kompaniyangizga tegishli emas")

    supabase.table("departments").delete().eq("id", dept_id).execute()
    return MessageResponse(success=True, message="Bo'lim o'chirildi")


@app.post(
    "/api/v1/admin/positions",
    response_model=PositionPublic,
    tags=["Admin"],
    summary="Yangi lavozim qo'shish",
    status_code=201,
)
async def admin_create_position(body: dict, admin: dict = Depends(require_role("company_admin", "super_admin"))):
    name = body.get("name")
    if not name:
        raise HTTPException(status_code=400, detail="Nomi majburiy")
    company_id = admin.get("company_id")
    if not company_id:
        raise HTTPException(status_code=400, detail="Kompaniya biriktirilmagan")
    res = supabase.table("positions").insert({"name": name, "company_id": company_id}).execute()
    if not res.data:
        raise HTTPException(status_code=500, detail="Lavozim qo'shib bo'lmadi")
    return PositionPublic(**res.data[0])


@app.patch(
    "/api/v1/admin/positions/{pos_id}",
    response_model=PositionPublic,
    tags=["Admin"],
    summary="Lavozimni tahrirlash",
)
async def admin_update_position(pos_id: int, body: dict, admin: dict = Depends(require_role("company_admin", "super_admin"))):
    existing = supabase.table("positions").select("*").eq("id", pos_id).limit(1).execute()
    if not existing.data:
        raise HTTPException(status_code=404, detail="Lavozim topilmadi")

    if admin["role"] == "company_admin" and existing.data[0].get("company_id") != admin.get("company_id"):
        raise HTTPException(status_code=403, detail="Bu lavozim sizning kompaniyangizga tegishli emas")

    name = body.get("name")
    if not name:
        raise HTTPException(status_code=400, detail="Nomi majburiy")

    res = supabase.table("positions").update({"name": name}).eq("id", pos_id).execute()
    if not res.data:
        raise HTTPException(status_code=500, detail="Yangilab bo'lmadi")
    return PositionPublic(**res.data[0])


@app.delete(
    "/api/v1/admin/positions/{pos_id}",
    response_model=MessageResponse,
    tags=["Admin"],
    summary="Lavozimni o'chirish",
)
async def admin_delete_position(pos_id: int, admin: dict = Depends(require_role("company_admin", "super_admin"))):
    existing = supabase.table("positions").select("*").eq("id", pos_id).limit(1).execute()
    if not existing.data:
        raise HTTPException(status_code=404, detail="Lavozim topilmadi")

    if admin["role"] == "company_admin" and existing.data[0].get("company_id") != admin.get("company_id"):
        raise HTTPException(status_code=403, detail="Bu lavozim sizning kompaniyangizga tegishli emas")

    supabase.table("positions").delete().eq("id", pos_id).execute()
    return MessageResponse(success=True, message="Lavozim o'chirildi")


# ====================== ADMIN: FACE ENROLLMENT ======================


@app.post(
    "/api/v1/admin/workers/{worker_id}/face/enroll",
    response_model=FaceEnrollResponse,
    tags=["Admin"],
    summary="Xodim yuzini ro'yxatga olish (admin)",
    description="Admin xodimning yuz fotosuratini yuklaydi.",
)
async def admin_enroll_face(
    worker_id: int,
    photo: UploadFile = File(..., description="Xodim selfie .jpg/.png"),
    admin: dict = Depends(require_role("company_admin", "super_admin")),
):
    worker = supabase.table("users").select("*").eq("id", worker_id).limit(1).execute()
    if not worker.data:
        raise HTTPException(status_code=404, detail="Xodim topilmadi")

    if admin["role"] == "company_admin" and worker.data[0].get("company_id") != admin.get("company_id"):
        raise HTTPException(status_code=403, detail="Bu xodim sizning kompaniyangizga tegishli emas")

    temp_path = None
    try:
        contents = await photo.read()
        with tempfile.NamedTemporaryFile(suffix=".jpg", delete=False) as tmp:
            tmp.write(contents)
            temp_path = tmp.name

        import asyncio
        loop = asyncio.get_event_loop()
        ok = await loop.run_in_executor(executor, system.add_known_face, str(worker_id), temp_path)
        if not ok:
            raise HTTPException(status_code=400, detail="Rasmda yuz topilmadi yoki rasm yaroqsiz")

        supabase.table("users").update({
            "face_enrolled": True,
            "face_enrolled_at": datetime.now(timezone.utc).isoformat(),
        }).eq("id", worker_id).execute()

        supabase_url = os.getenv("SUPABASE_URL", "")
        photo_url = f"{supabase_url}/storage/v1/object/public/faces/{worker_id}.jpg" if supabase_url else None

        return FaceEnrollResponse(
            success=True,
            message="Xodim yuzi muvaffaqiyatli ro'yxatga olindi",
            photo_url=photo_url,
        )
    finally:
        if temp_path and os.path.exists(temp_path):
            os.remove(temp_path)


@app.delete(
    "/api/v1/admin/workers/{worker_id}/face",
    response_model=MessageResponse,
    tags=["Admin"],
    summary="Xodim yuz ma'lumotini o'chirish (admin)",
    description="Xodimning yuz ma'lumotini o'chirib, qayta ro'yxatga olishni talab qiladi.",
)
async def admin_delete_face(
    worker_id: int,
    admin: dict = Depends(require_role("company_admin", "super_admin")),
):
    worker = supabase.table("users").select("*").eq("id", worker_id).limit(1).execute()
    if not worker.data:
        raise HTTPException(status_code=404, detail="Xodim topilmadi")

    if admin["role"] == "company_admin" and worker.data[0].get("company_id") != admin.get("company_id"):
        raise HTTPException(status_code=403, detail="Bu xodim sizning kompaniyangizga tegishli emas")

    supabase.table("users").update({
        "face_enrolled": False,
        "face_enrolled_at": None,
    }).eq("id", worker_id).execute()

    try:
        supabase.storage.from_("faces").remove([f"{worker_id}.jpg"])
    except Exception:
        pass

    try:
        system.known_faces.pop(str(worker_id), None)
    except Exception:
        pass

    return MessageResponse(success=True, message="Xodim yuz ma'lumoti o'chirildi")


# ====================== TELEGRAM (legacy) ======================


def _authenticate_tg(init_data: str) -> dict:
    """initData ni tekshirib, foydalanuvchini qaytaradi."""
    result = validate_init_data(init_data, BOT_TOKEN)
    if not result:
        raise HTTPException(status_code=401, detail="Invalid or expired Telegram auth")
    tg_user = result.get("user", {})
    tg_id = tg_user.get("id")
    if not tg_id:
        raise HTTPException(status_code=401, detail="No Telegram user ID")
    db_user = get_user_by_telegram_id(tg_id)
    if not db_user:
        raise HTTPException(status_code=404, detail="Siz tizimda ro'yxatdan o'tmagansiz")
    return db_user


@app.post(
    "/api/v1/auth/telegram",
    tags=["Telegram"],
    summary="Telegram Mini-App auth (legacy)",
)
async def auth_telegram(init_data: str = Form(...)):
    db_user = _authenticate_tg(init_data)
    if db_user["role"] != "worker":
        raise HTTPException(status_code=403, detail="Bu ilova faqat ishchilar uchun")
    company = get_company(db_user["company_id"])
    company_name = company["name"] if company else ""
    company_radius = (company.get("radius") or 50) if company else 50
    return {
        "success": True,
        "user": {
            "id": db_user["id"],
            "telegram_id": db_user["telegram_id"],
            "full_name": db_user["full_name"],
            "company_id": db_user["company_id"],
            "company_name": company_name,
            "company_radius": company_radius,
        },
    }


@app.post(
    "/api/v1/attendance/verify",
    tags=["Telegram"],
    summary="Davomat (Telegram Mini-App): yuz + GPS (legacy)",
)
async def attendance_verify(
    photo: UploadFile = File(...),
    latitude: float = Form(...),
    longitude: float = Form(...),
    init_data: str = Form(...),
    attendance_type: str = Form("in"),
):
    db_user = _authenticate_tg(init_data)
    if db_user["role"] != "worker":
        raise HTTPException(status_code=403, detail="Bu ilova faqat ishchilar uchun")

    user_id = db_user["id"]
    company_id = db_user["company_id"]

    temp_path = None
    try:
        contents = await photo.read()
        with tempfile.NamedTemporaryFile(suffix=".jpg", delete=False) as tmp:
            tmp.write(contents)
            temp_path = tmp.name

        import asyncio
        loop = asyncio.get_event_loop()
        rec_id, confidence = await loop.run_in_executor(
            executor, system.recognize_face_from_image, temp_path, str(user_id)
        )

        if not rec_id or str(rec_id) != str(user_id):
            return {
                "success": False, "error": "face_mismatch",
                "message": "Yuzingiz mos kelmadi. Qayta urinib ko'ring.",
                "confidence": float(confidence) if confidence else 0,
            }

        is_within, distance, closest_loc = check_location(latitude, longitude, company_id)
        if not is_within:
            company = get_company(company_id)
            radius = (company.get("radius") or 50) if company else 50
            return {
                "success": False, "error": "too_far",
                "message": f"Ofisdan uzoqdasiz! Masofa: {distance}m",
                "distance": distance, "nearest_location": closest_loc,
                "max_distance": radius,
            }

        check_type = "in" if attendance_type == "in" else "out"
        timestamp = await loop.run_in_executor(
            executor, system.mark_attendance, user_id, company_id, check_type
        )
        return {
            "success": True, "message": "Muvaffaqiyatli!",
            "location_name": closest_loc, "distance": distance,
            "timestamp": timestamp, "confidence": float(confidence),
            "attendance_type": attendance_type,
        }
    finally:
        if temp_path and os.path.exists(temp_path):
            os.remove(temp_path)
