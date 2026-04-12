import asyncio
import os
import secrets
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import httpx
from fastapi import FastAPI, HTTPException, Query, WebSocket, WebSocketDisconnect
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

BASE_DIR = Path(__file__).resolve().parent
STATIC_DIR = BASE_DIR / "static"

CLOUD_BACKEND_BASE_URL = "https://lingua.englishmasters.net:8000"
TURN_HOST = "lingua.englishmasters.net"
TURN_PORT = 3478


def env_flag(name: str, default: bool) -> bool:
    raw_value = os.getenv(name)

    if raw_value is None:
        return default

    return raw_value.strip().lower() in {"1", "true", "yes", "on"}


BACKEND_BASE_URL = os.getenv("BACKEND_BASE_URL", CLOUD_BACKEND_BASE_URL).rstrip("/")
BACKEND_USERNAME = os.getenv("BACKEND_USERNAME", "igor")
BACKEND_PASSWORD = os.getenv("BACKEND_PASSWORD", "1234")
BACKEND_VERIFY_SSL = env_flag("BACKEND_VERIFY_SSL", False)


@dataclass
class RoomParticipant:
    peer_id: str
    room_id: str
    display_name: str
    websocket: WebSocket
    muted: bool = False
    camera_enabled: bool = True

    def serialize(self) -> dict[str, Any]:
        return {
            "id": self.peer_id,
            "name": self.display_name,
            "muted": self.muted,
            "cameraEnabled": self.camera_enabled,
        }


class RoomRegistry:
    def __init__(self) -> None:
        self._rooms: dict[str, dict[str, RoomParticipant]] = {}
        self._lock = asyncio.Lock()

    async def add(self, participant: RoomParticipant) -> list[RoomParticipant]:
        async with self._lock:
            room = self._rooms.setdefault(participant.room_id, {})
            existing_participants = list(room.values())
            room[participant.peer_id] = participant
            return existing_participants

    async def remove(self, room_id: str, peer_id: str) -> RoomParticipant | None:
        async with self._lock:
            room = self._rooms.get(room_id)

            if not room:
                return None

            participant = room.pop(peer_id, None)

            if not room:
                self._rooms.pop(room_id, None)

            return participant

    async def get(self, room_id: str, peer_id: str) -> RoomParticipant | None:
        async with self._lock:
            return self._rooms.get(room_id, {}).get(peer_id)

    async def list_room(self, room_id: str) -> list[RoomParticipant]:
        async with self._lock:
            return list(self._rooms.get(room_id, {}).values())

    async def update_state(
        self,
        room_id: str,
        peer_id: str,
        *,
        muted: bool | None = None,
        camera_enabled: bool | None = None,
    ) -> RoomParticipant | None:
        async with self._lock:
            participant = self._rooms.get(room_id, {}).get(peer_id)

            if participant is None:
                return None

            if muted is not None:
                participant.muted = muted

            if camera_enabled is not None:
                participant.camera_enabled = camera_enabled

            return participant


registry = RoomRegistry()
app = FastAPI(title="LinguaFlow Call Video")
app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")


def sanitize_room_id(raw_value: str) -> str:
    normalized = "".join(
        char.lower()
        for char in (raw_value or "").strip()
        if char.isalnum() or char in {"-", "_"}
    )
    return normalized[:40]


def sanitize_display_name(raw_value: str) -> str:
    normalized = " ".join((raw_value or "").strip().split())
    return normalized[:40]


async def send_json_safe(websocket: WebSocket, payload: dict[str, Any]) -> bool:
    try:
        await websocket.send_json(payload)
        return True
    except Exception:
        return False


async def broadcast_room(
    room_id: str,
    payload: dict[str, Any],
    *,
    exclude_peer_id: str | None = None,
) -> None:
    participants = await registry.list_room(room_id)

    for participant in participants:
        if exclude_peer_id and participant.peer_id == exclude_peer_id:
            continue

        await send_json_safe(participant.websocket, payload)


async def fetch_backend_ice_config() -> dict[str, Any]:
    timeout = httpx.Timeout(10.0, connect=5.0)

    async with httpx.AsyncClient(
        base_url=BACKEND_BASE_URL,
        timeout=timeout,
        verify=BACKEND_VERIFY_SSL,
    ) as client:
        login_response = await client.post(
            "/login",
            json={
                "username": BACKEND_USERNAME,
                "password": BACKEND_PASSWORD,
            },
        )

        if login_response.is_error:
            raise HTTPException(
                status_code=502,
                detail=f"Backend login failed with status {login_response.status_code}.",
            )

        login_payload = login_response.json()
        token = login_payload.get("access_token")

        if not token:
            raise HTTPException(
                status_code=502,
                detail="Backend login did not return an access token.",
            )

        ice_response = await client.get(
            "/rtc/ice-config",
            headers={"Authorization": f"Bearer {token}"},
        )

        if ice_response.is_error:
            raise HTTPException(
                status_code=502,
                detail=f"ICE config request failed with status {ice_response.status_code}.",
            )

        return ice_response.json()


@app.get("/")
async def index() -> FileResponse:
    return FileResponse(STATIC_DIR / "index.html")


@app.get("/api/health")
async def health() -> dict[str, str]:
    return {
        "status": "ok",
        "backend_base_url": BACKEND_BASE_URL,
        "turn_server": f"turn:{TURN_HOST}:{TURN_PORT}",
        "mode": "video",
    }


@app.get("/api/ice-config")
async def api_ice_config() -> dict[str, Any]:
    try:
        return await fetch_backend_ice_config()
    except httpx.HTTPError as error:
        raise HTTPException(status_code=502, detail=f"Unable to reach backend: {error}") from error


@app.websocket("/ws")
async def websocket_endpoint(
    websocket: WebSocket,
    room: str = Query(...),
    name: str = Query(...),
) -> None:
    room_id = sanitize_room_id(room)
    display_name = sanitize_display_name(name)

    if not room_id or not display_name:
        await websocket.close(code=1008)
        return

    await websocket.accept()

    participant = RoomParticipant(
        peer_id=secrets.token_urlsafe(8),
        room_id=room_id,
        display_name=display_name,
        websocket=websocket,
    )

    existing_participants = await registry.add(participant)

    await websocket.send_json(
        {
            "type": "joined",
            "room": room_id,
            "self": participant.serialize(),
            "participants": [item.serialize() for item in existing_participants],
        }
    )

    await broadcast_room(
        room_id,
        {
            "type": "peer-joined",
            "participant": participant.serialize(),
        },
        exclude_peer_id=participant.peer_id,
    )

    try:
        while True:
            message = await websocket.receive_json()
            message_type = message.get("type")

            if message_type == "signal":
                target_peer_id = str(message.get("to") or "")
                target = await registry.get(room_id, target_peer_id)

                if target is None:
                    await websocket.send_json(
                        {
                            "type": "peer-unavailable",
                            "peerId": target_peer_id,
                        }
                    )
                    continue

                await send_json_safe(
                    target.websocket,
                    {
                        "type": "signal",
                        "from": participant.peer_id,
                        "data": message.get("data") or {},
                    },
                )
                continue

            if message_type == "participant-state":
                updated_participant = await registry.update_state(
                    room_id,
                    participant.peer_id,
                    muted=bool(message.get("muted")) if "muted" in message else None,
                    camera_enabled=(
                        bool(message.get("cameraEnabled"))
                        if "cameraEnabled" in message
                        else None
                    ),
                )

                if updated_participant:
                    await broadcast_room(
                        room_id,
                        {
                            "type": "peer-updated",
                            "participant": updated_participant.serialize(),
                        },
                    )
                continue

            if message_type == "ping":
                await websocket.send_json({"type": "pong"})

    except WebSocketDisconnect:
        pass
    finally:
        removed = await registry.remove(room_id, participant.peer_id)

        if removed is not None:
            await broadcast_room(
                room_id,
                {
                    "type": "peer-left",
                    "peerId": removed.peer_id,
                },
            )
