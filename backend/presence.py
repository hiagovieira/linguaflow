from datetime import datetime, timedelta

from fastapi import APIRouter, Depends

from deps import get_current_user
from models.user import User

router = APIRouter()

PRESENCE_TTL_SECONDS = 30
presence_registry: dict[int, datetime] = {}


def mark_user_online(user_id: int) -> None:
    presence_registry[user_id] = datetime.utcnow()


def mark_user_offline(user_id: int) -> None:
    presence_registry.pop(user_id, None)


def get_online_user_ids() -> list[int]:
    now = datetime.utcnow()
    threshold = now - timedelta(seconds=PRESENCE_TTL_SECONDS)

    stale_user_ids = [
        user_id
        for user_id, last_seen_at in presence_registry.items()
        if last_seen_at < threshold
    ]

    for user_id in stale_user_ids:
        presence_registry.pop(user_id, None)

    return sorted(presence_registry.keys())


@router.get("/presence/online")
def get_online_users(current_user: User = Depends(get_current_user)):
    mark_user_online(current_user.id)
    return {
        "online": get_online_user_ids()
    }


@router.post("/presence/heartbeat")
def update_presence_heartbeat(current_user: User = Depends(get_current_user)):
    mark_user_online(current_user.id)
    return {
        "status": "ok",
        "online": get_online_user_ids()
    }
