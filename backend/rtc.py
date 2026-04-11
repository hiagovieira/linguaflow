import base64
import hashlib
import hmac
import os
import time

from fastapi import APIRouter, Depends

from deps import get_current_user
from models.user import User

router = APIRouter(prefix="/rtc", tags=["rtc"])

TURN_HOST = os.getenv("TURN_HOST", "lingua.englishmasters.net")
TURN_PORT = int(os.getenv("TURN_PORT", "3478"))
TURN_AUTH_SECRET = os.getenv(
    "TURN_AUTH_SECRET",
    "3ade68f68ccede07251c1e38255244112839b79667f4627f24a51306e6da99d9"
)
TURN_USERNAME_TTL_SECONDS = int(os.getenv("TURN_USERNAME_TTL_SECONDS", "3600"))
GOOGLE_STUN_SERVER = "stun:stun.l.google.com:19302"


def _build_turn_username(user: User) -> str:
    expires_at = int(time.time()) + TURN_USERNAME_TTL_SECONDS
    safe_username = str(user.username or user.id).replace(":", "_")
    return f"{expires_at}:{user.id}:{safe_username}"


def _build_turn_credential(username: str) -> str:
    digest = hmac.new(
        TURN_AUTH_SECRET.encode("utf-8"),
        username.encode("utf-8"),
        hashlib.sha1
    ).digest()
    return base64.b64encode(digest).decode("utf-8")


@router.get("/ice-config")
def get_ice_config(current_user: User = Depends(get_current_user)):
    username = _build_turn_username(current_user)
    credential = _build_turn_credential(username)

    return {
        "iceServers": [
            {
                "urls": [GOOGLE_STUN_SERVER]
            },
            {
                "urls": [
                    f"turn:{TURN_HOST}:{TURN_PORT}?transport=udp",
                    f"turn:{TURN_HOST}:{TURN_PORT}?transport=tcp"
                ],
                "username": username,
                "credential": credential
            }
        ],
        "expires_in": TURN_USERNAME_TTL_SECONDS
    }
