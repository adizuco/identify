import logging
from math import radians, sin, cos, sqrt, atan2
from db_client import supabase

logger = logging.getLogger(__name__)

MAX_DISTANCE_METERS = 50


def calculate_distance(lat1, lon1, lat2, lon2):
    """Haversine formula — ikki nuqta orasidagi masofani metrda hisoblaydi."""
    R = 6371000
    phi1, phi2 = radians(lat1), radians(lat2)
    dphi = radians(lat2 - lat1)
    dlambda = radians(lon2 - lon1)
    a = sin(dphi / 2) ** 2 + cos(phi1) * cos(phi2) * sin(dlambda / 2) ** 2
    c = 2 * atan2(sqrt(a), sqrt(1 - a))
    return R * c


def get_user_by_telegram_id(tg_id):
    try:
        res = supabase.table("users").select("*").eq("telegram_id", tg_id).execute()
        return res.data[0] if res.data else None
    except Exception as e:
        logger.error(f"DB Error (get_user_by_tg): {e}")
        return None


def get_user_by_phone(phone):
    clean_phone = phone.replace("+", "").replace(" ", "")
    try:
        res = supabase.table("users").select("*").or_(
            f"phone_number.eq.{clean_phone},phone_number.eq.+{clean_phone}"
        ).execute()
        return res.data[0] if res.data else None
    except Exception as e:
        logger.error(f"DB Error (get_user_by_phone): {e}")
        return None


def update_user_telegram_id(user_id, tg_id):
    try:
        supabase.table("users").update({"telegram_id": tg_id}).eq("id", user_id).execute()
    except Exception as e:
        logger.error(f"DB Error (update_tg): {e}")


def get_company(company_id):
    try:
        res = supabase.table("companies").select("*").eq("id", company_id).execute()
        return res.data[0] if res.data else None
    except Exception as e:
        logger.error(f"DB Error (get_company): {e}")
        return None


def get_companies():
    try:
        res = supabase.table("companies").select("*").execute()
        return res.data if res.data else []
    except Exception as e:
        logger.error(f"DB Error (get_companies): {e}")
        return []


def get_company_offices(company_id):
    try:
        res = supabase.table("offices").select("*").eq("company_id", company_id).execute()
        return res.data if res.data else []
    except Exception as e:
        logger.error(f"DB Error (get_offices): {e}")
        return []


def get_company_workers(company_id):
    try:
        res = supabase.table("users").select("*").eq("company_id", company_id).eq("role", "worker").execute()
        return res.data if res.data else []
    except Exception as e:
        logger.error(f"DB Error (get_workers): {e}")
        return []


def create_company_db(name, lat, lon):
    try:
        res = supabase.table("companies").insert({"name": name, "lat": lat, "lon": lon}).execute()
        return res.data[0] if res.data else None
    except Exception as e:
        logger.error(f"DB Error (create_company): {e}")
        return None


def create_user_db(phone, role, company_id=None, full_name=None):
    try:
        data = {
            "phone_number": phone,
            "role": role,
            "company_id": company_id,
            "full_name": full_name,
        }
        res = supabase.table("users").insert(data).execute()
        return res.data[0] if res.data else None
    except Exception as e:
        logger.error(f"DB Error (create_user): {e}")
        return None


def create_office_db(company_id, name, lat, lon):
    try:
        data = {"company_id": company_id, "name": name, "lat": lat, "lon": lon}
        res = supabase.table("offices").insert(data).execute()
        return res.data[0] if res.data else None
    except Exception as e:
        logger.error(f"DB Error (create_office): {e}")
        return None


def delete_office_db(office_id):
    try:
        supabase.table("offices").delete().eq("id", office_id).execute()
        return True
    except Exception as e:
        logger.error(f"DB Error (delete_office): {e}")
        return False


def delete_user_db(user_id):
    try:
        supabase.table("users").delete().eq("id", user_id).execute()
        return True
    except Exception as e:
        logger.error(f"DB Error (delete_user): {e}")
        return False


def _has_coords(la, lo):
    """True faqat lat/lon haqiqiy son bo'lsa va (0,0) bo'lmasa (sozlanmagan ofis belgisi)."""
    try:
        la, lo = float(la), float(lo)
    except (TypeError, ValueError):
        return False
    if la == 0 and lo == 0:
        return False
    return True


def check_location(lat, lon, company_id):
    """Foydalanuvchi lokatsiyasini kompaniya va ofislari bilan solishtiradi.
    Returns: (is_within, distance, closest_location_name)

    Eslatma: koordinatasi yo'q (NULL yoki 0,0) ofis/kompaniya o'tkazib yuboriladi —
    bitta noto'g'ri sozlangan ofis butun davomatni buzmasligi uchun. Agar hech qaerda
    geolokatsiya sozlanmagan bo'lsa, GPS tekshiruvi bloklamaydi (is_within=True).
    """
    company = get_company(company_id)
    if not company:
        return False, 0, ""

    default_radius = company.get("radius") or MAX_DISTANCE_METERS

    locations = []
    if _has_coords(company.get("lat"), company.get("lon")):
        locations.append({
            "name": "Asosiy Ofis", "lat": company["lat"], "lon": company["lon"],
            "radius": company.get("radius") or default_radius,
        })

    for off in get_company_offices(company_id):
        if _has_coords(off.get("lat"), off.get("lon")):
            locations.append({
                "name": off.get("name") or "Ofis", "lat": off["lat"], "lon": off["lon"],
                "radius": off.get("radius") or default_radius,
            })

    # Hech qanday geolokatsiya sozlanmagan — GPS bo'yicha bloklamaymiz.
    if not locations:
        return True, 0, ""

    min_dist = float("inf")
    closest_loc = ""
    closest_radius = default_radius

    for loc in locations:
        try:
            d = calculate_distance(lat, lon, loc["lat"], loc["lon"])
        except (TypeError, ValueError):
            continue
        if d < min_dist:
            min_dist = d
            closest_loc = loc["name"]
            closest_radius = loc["radius"]

    if min_dist == float("inf"):
        return True, 0, ""

    return min_dist <= closest_radius, int(min_dist), closest_loc
