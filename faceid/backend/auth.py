"""JWT authentication for mobile app."""
import os
import logging
from datetime import datetime, timedelta, timezone
from typing import Optional

import jwt
from fastapi import HTTPException, Depends, Header
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials

from db_client import supabase

logger = logging.getLogger(__name__)

JWT_SECRET = os.getenv("JWT_SECRET", "change-me-in-production-please-use-long-random-string")
JWT_ALGORITHM = "HS256"
JWT_EXPIRE_DAYS = 30

security = HTTPBearer(description="JWT Bearer token. Login orqali olinadi.")


def create_token(user_id: int, role: str) -> str:
    """Foydalanuvchi uchun JWT token yaratadi."""
    payload = {
        "sub": str(user_id),
        "role": role,
        "iat": datetime.now(timezone.utc),
        "exp": datetime.now(timezone.utc) + timedelta(days=JWT_EXPIRE_DAYS),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)


def decode_token(token: str) -> dict:
    try:
        return jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token muddati tugagan")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Yaroqsiz token")


def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)) -> dict:
    """JWT'dan foydalanuvchini olib qaytaradi. Routedagi user ma'lumotlari."""
    payload = decode_token(credentials.credentials)
    user_id = int(payload["sub"])

    res = supabase.table("users").select("*").eq("id", user_id).execute()
    if not res.data:
        raise HTTPException(status_code=404, detail="Foydalanuvchi topilmadi")
    return res.data[0]


def require_role(*allowed_roles):
    """Dependency factory — ruxsat etilgan rollar uchun."""
    def checker(user: dict = Depends(get_current_user)) -> dict:
        if user["role"] not in allowed_roles:
            raise HTTPException(status_code=403, detail=f"Ruxsat yo'q. Kerakli rol: {allowed_roles}")
        return user
    return checker


def authenticate_user(phone: str, password: str) -> Optional[dict]:
    """Phone + password tekshirish."""
    clean_phone = phone.strip()
    # Try with + and without
    candidates = [clean_phone]
    if clean_phone.startswith("+"):
        candidates.append(clean_phone[1:])
    else:
        candidates.append("+" + clean_phone)

    for p in candidates:
        res = supabase.table("users").select("*").eq("phone_number", p).execute()
        if res.data:
            user = res.data[0]
            if user.get("password") == password:
                return user
            return None
    return None
