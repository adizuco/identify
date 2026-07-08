"""Outbound notifications — Telegram messaging via Bot API."""
import os
import logging
import httpx

logger = logging.getLogger(__name__)

BOT_TOKEN = os.getenv("TELEGRAM_BOT_TOKEN")
TG_API = f"https://api.telegram.org/bot{BOT_TOKEN}" if BOT_TOKEN else None


def send_telegram_message(chat_id: int, text: str) -> bool:
    """Send a plain-text message to a Telegram chat_id. Returns True on success."""
    if not TG_API or not chat_id:
        logger.warning("Telegram send skipped — no token or chat_id")
        return False
    try:
        r = httpx.post(
            f"{TG_API}/sendMessage",
            json={"chat_id": chat_id, "text": text, "parse_mode": "HTML"},
            timeout=10.0,
        )
        if r.status_code != 200:
            logger.warning(f"Telegram send failed: {r.status_code} {r.text[:200]}")
            return False
        return True
    except Exception as e:
        logger.exception(f"Telegram send error: {e}")
        return False
