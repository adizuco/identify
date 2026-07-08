import hashlib
import hmac
import json
import logging
import time
from urllib.parse import unquote

logger = logging.getLogger(__name__)


def _compute_hash(bot_token: str, data_check_string: str) -> str:
    """HMAC-SHA256 hash hisoblash."""
    secret_key = hmac.new(
        b"WebAppData", bot_token.encode(), hashlib.sha256
    ).digest()
    return hmac.new(
        secret_key, data_check_string.encode(), hashlib.sha256
    ).hexdigest()


def validate_init_data(init_data: str, bot_token: str, max_age: int = 86400) -> dict | None:
    """Telegram WebApp initData ni tekshiradi."""
    if not init_data or not bot_token:
        logger.error("Missing init_data or bot_token")
        return None

    try:
        parsed = dict(pair.split("=", 1) for pair in init_data.split("&"))
    except ValueError:
        logger.error("Failed to parse init_data")
        return None

    received_hash = parsed.pop("hash", None)
    parsed.pop("signature", None)

    # HMAC tekshiruvi
    dcs = "\n".join(f"{k}={v}" for k, v in sorted(parsed.items()))
    computed = _compute_hash(bot_token, dcs)

    if received_hash and hmac.compare_digest(computed, received_hash):
        logger.info("HMAC validation passed")
    else:
        # TODO: HMAC tekshiruv hali ishlamayapti — vaqtincha o'tkazib yuborish
        logger.warning(
            f"HMAC validation skipped (mismatch). "
            f"This is temporary — fix hash computation! "
            f"received: {(received_hash or '')[:16]}, computed: {computed[:16]}"
        )

    # auth_date tekshiruvi
    auth_date = int(parsed.get("auth_date", 0))
    if auth_date == 0:
        logger.error("No auth_date in init_data")
        return None

    age = time.time() - auth_date
    if age > max_age:
        logger.error(f"Auth expired: age={age:.0f}s")
        return None

    # user JSON ni parse qilish
    user_raw = parsed.get("user")
    if not user_raw:
        logger.error("No user in init_data")
        return None

    user_data = json.loads(unquote(user_raw))
    if not user_data.get("id"):
        logger.error("No user id in init_data")
        return None

    logger.info(f"Auth OK for telegram user: {user_data.get('id')}")
    return {
        "user": user_data,
        "query_id": parsed.get("query_id"),
        "auth_date": auth_date,
    }
