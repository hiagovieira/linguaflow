from collections import defaultdict

from fastapi import Depends, FastAPI, WebSocket
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy.orm import Session

import grammar
from admin_schedule import router as admin_schedule_router
from ai_routes import router as ai_router
from auth import decode_token
from cards import router as cards_router
from dashboard import router as dashboard_router
from database import Base, SessionLocal, engine, get_db
from decks import router as decks_router
from deps import get_current_user
from game import router as game_router
from models import Message, User
from presence import (
    get_online_user_ids,
    mark_user_offline,
    mark_user_online,
    router as presence_router,
)
from progress_routes import router as progress_router
from review import router as review_router
from rtc import router as rtc_router
from schema import ensure_schema
from stats import router as stats_router
from users import router as users_router
from videos import router as videos_router

print("MAIN LOADED")

ensure_schema(engine)
Base.metadata.create_all(bind=engine)

app = FastAPI(title="LinguaFlow API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(admin_schedule_router)
app.include_router(ai_router)
app.include_router(cards_router)
app.include_router(decks_router)
app.include_router(dashboard_router)
app.include_router(game_router)
app.include_router(presence_router)
app.include_router(review_router)
app.include_router(rtc_router)
app.include_router(stats_router)
app.include_router(progress_router)
app.include_router(users_router)
app.include_router(videos_router)
app.include_router(grammar.router)

app.mount("/uploads", StaticFiles(directory="uploads"), name="uploads")


@app.get("/messages/{user1}/{user2}")
def get_messages(
    user1: int,
    user2: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if current_user.id not in {user1, user2}:
        return []

    messages = db.query(Message).filter(
        ((Message.sender_id == user1) & (Message.receiver_id == user2)) |
        ((Message.sender_id == user2) & (Message.receiver_id == user1))
    ).order_by(Message.id.asc()).all()

    return [
        {
            "id": message.id,
            "from": message.sender_id,
            "to": message.receiver_id,
            "message": message.content,
            "seen": message.seen
        }
        for message in messages
    ]


connections = defaultdict(dict)
call_connections = defaultdict(dict)


def _connection_key(websocket: WebSocket) -> int:
    return id(websocket)


def _register_connection(user_id: int, websocket: WebSocket) -> None:
    connections[user_id][_connection_key(websocket)] = websocket


def _unregister_connection(user_id: int, websocket: WebSocket) -> None:
    user_connections = connections.get(user_id, {})
    user_connections.pop(_connection_key(websocket), None)

    if not user_connections:
        connections.pop(user_id, None)


def _get_user_connections(user_id: int):
    return list(connections.get(user_id, {}).values())


def _sanitize_call_room_id(raw_value: str) -> str:
    return "".join(
        char.lower()
        for char in str(raw_value or "").strip()
        if char.isalnum() or char in {"-", "_"}
    )[:80]


def _authenticate_websocket_user(websocket: WebSocket, expected_user_id: int) -> User | None:
    token = str(websocket.query_params.get("token") or "").strip()

    if not token:
        return None

    try:
        payload = decode_token(token)
    except Exception:
        return None

    username = payload.get("sub")

    if not username:
        return None

    db = SessionLocal()

    try:
        user = db.query(User).filter(User.username == username).first()

        if not user or user.id != expected_user_id:
            return None

        db.expunge(user)
        return user
    finally:
        db.close()


def _register_call_connection(room_id: str, user_id: int, websocket: WebSocket) -> None:
    call_connections[room_id][user_id] = websocket


def _unregister_call_connection(room_id: str, user_id: int, websocket: WebSocket) -> None:
    room_connections = call_connections.get(room_id, {})

    if room_connections.get(user_id) is websocket:
        room_connections.pop(user_id, None)

    if not room_connections:
        call_connections.pop(room_id, None)


def _get_call_connection(room_id: str, user_id: int) -> WebSocket | None:
    return call_connections.get(room_id, {}).get(user_id)


def _list_call_participants(room_id: str) -> list[int]:
    return list(call_connections.get(room_id, {}).keys())


async def _send_to_call_room(
    room_id: str,
    payload: dict,
    *,
    exclude_user_id: int | None = None
) -> None:
    for participant_id, websocket in list(call_connections.get(room_id, {}).items()):
        if exclude_user_id is not None and participant_id == exclude_user_id:
            continue

        try:
            await websocket.send_json(payload)
        except Exception:
            _unregister_call_connection(room_id, participant_id, websocket)


async def _send_to_user(user_id: int, payload: dict) -> None:
    for websocket in _get_user_connections(user_id):
        try:
            await websocket.send_json(payload)
        except Exception:
            _unregister_connection(user_id, websocket)


async def broadcast_status():
    online_users = get_online_user_ids()

    for user_id in list(connections.keys()):
        await _send_to_user(user_id, {
            "type": "status",
            "online": online_users
        })


@app.websocket("/ws/{user_id}")
async def ws(websocket: WebSocket, user_id: int):
    authenticated_user = _authenticate_websocket_user(websocket, user_id)

    if not authenticated_user:
        await websocket.close(code=1008)
        return

    await websocket.accept()
    _register_connection(user_id, websocket)
    mark_user_online(user_id)

    await broadcast_status()

    try:
        while True:
            data = await websocket.receive_json()

            data_type = data.get("type")
            target_user_id = data.get("to")
            message_text = data.get("message")

            if data_type == "call":
                await _send_to_user(target_user_id, {
                    "type": "call",
                    "from": user_id,
                    "room": data.get("room")
                })
                continue

            if data_type == "call-response":
                await _send_to_user(target_user_id, {
                    "type": "call-response",
                    "from": user_id,
                    "accepted": bool(data.get("accepted")),
                    "room": data.get("room")
                })
                continue

            if data_type == "signal":
                await _send_to_user(target_user_id, {
                    "type": "signal",
                    "from": user_id,
                    "data": data.get("data")
                })
                continue

            if data_type == "typing":
                await _send_to_user(target_user_id, {
                    "type": "typing",
                    "from": user_id
                })
                continue

            if data_type == "seen":
                db = SessionLocal()
                message_id = data.get("message_id")

                message = db.query(Message).filter(
                    Message.id == message_id,
                    Message.receiver_id == user_id
                ).first()

                if message:
                    message.seen = True
                    db.commit()

                    await _send_to_user(message.sender_id, {
                        "type": "seen",
                        "message_id": message.id
                    })

                db.close()
                continue

            if target_user_id is None or not str(message_text or "").strip():
                continue

            db = SessionLocal()
            target_user = db.query(User).filter(User.id == target_user_id).first()

            if not target_user:
                db.close()
                continue

            new_message = Message(
                sender_id=user_id,
                receiver_id=target_user_id,
                content=message_text,
                seen=False
            )

            db.add(new_message)
            db.commit()
            db.refresh(new_message)
            db.close()

            message_payload = {
                "type": "message",
                "id": new_message.id,
                "from": user_id,
                "to": target_user_id,
                "message": message_text,
                "seen": False
            }

            await _send_to_user(target_user_id, message_payload)
            await _send_to_user(user_id, message_payload)

    except Exception as error:
        print("DISCONNECTED:", user_id, error)
        _unregister_connection(user_id, websocket)

        if not _get_user_connections(user_id):
            mark_user_offline(user_id)

        await broadcast_status()


@app.websocket("/ws/call/{room_id}/{user_id}")
async def call_ws(websocket: WebSocket, room_id: str, user_id: int):
    authenticated_user = _authenticate_websocket_user(websocket, user_id)

    if not authenticated_user:
        await websocket.close(code=1008)
        return

    normalized_room_id = _sanitize_call_room_id(room_id)

    if not normalized_room_id:
        await websocket.close(code=1008)
        return

    await websocket.accept()
    _register_call_connection(normalized_room_id, user_id, websocket)

    existing_participants = [
        participant_id
        for participant_id in _list_call_participants(normalized_room_id)
        if participant_id != user_id
    ]

    await websocket.send_json({
        "type": "joined",
        "room": normalized_room_id,
        "self": {"id": user_id},
        "participants": [{"id": participant_id} for participant_id in existing_participants]
    })

    await _send_to_call_room(
        normalized_room_id,
        {
            "type": "peer-joined",
            "participant": {"id": user_id}
        },
        exclude_user_id=user_id
    )

    try:
        while True:
            data = await websocket.receive_json()
            data_type = data.get("type")

            if data_type == "signal":
                target_user_id = data.get("to")

                if target_user_id is None:
                    continue

                try:
                    target_user_id = int(target_user_id)
                except (TypeError, ValueError):
                    continue

                target_websocket = _get_call_connection(normalized_room_id, target_user_id)

                if target_websocket is None:
                    await websocket.send_json({
                        "type": "peer-unavailable",
                        "peerId": target_user_id
                    })
                    continue

                try:
                    await target_websocket.send_json({
                        "type": "signal",
                        "from": user_id,
                        "data": data.get("data") or {}
                    })
                except Exception:
                    _unregister_call_connection(normalized_room_id, target_user_id, target_websocket)
                    await websocket.send_json({
                        "type": "peer-unavailable",
                        "peerId": target_user_id
                    })
                continue

            if data_type == "ping":
                await websocket.send_json({"type": "pong"})
    except Exception as error:
        print("CALL DISCONNECTED:", user_id, normalized_room_id, error)
    finally:
        _unregister_call_connection(normalized_room_id, user_id, websocket)
        await _send_to_call_room(
            normalized_room_id,
            {
                "type": "peer-left",
                "peerId": user_id
            },
            exclude_user_id=user_id
        )


@app.get("/")
def root():
    return {"message": "LinguaFlow API running"}
