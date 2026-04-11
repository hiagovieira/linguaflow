from collections import defaultdict

from fastapi import Depends, FastAPI, WebSocket
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from sqlalchemy.orm import Session

from admin_schedule import router as admin_schedule_router
from cards import router as cards_router
from dashboard import router as dashboard_router
from database import Base, SessionLocal, engine, get_db
from decks import router as decks_router
from game import router as game_router
from models import Card, Deck, Message, StudySession, User, Video
from presence import (
    get_online_user_ids,
    mark_user_offline,
    mark_user_online,
    router as presence_router,
)
from progress_routes import router as progress_router
from rtc import router as rtc_router
from review import router as review_router
from schema import ensure_schema
from stats import router as stats_router
from users import router as users_router
import grammar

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
app.include_router(grammar.router)

app.mount("/uploads", StaticFiles(directory="uploads"), name="uploads")


@app.get("/users")
def get_users(db: Session = Depends(get_db)):
    return db.query(User).all()


@app.get("/messages/{user1}/{user2}")
def get_messages(user1: int, user2: int, db: Session = Depends(get_db)):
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
                    "from": user_id
                })
                continue

            if data_type == "call-response":
                await _send_to_user(target_user_id, {
                    "type": "call-response",
                    "from": user_id,
                    "accepted": bool(data.get("accepted"))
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

                message = db.query(Message).filter(Message.id == message_id).first()

                if message:
                    message.seen = True
                    db.commit()

                    await _send_to_user(message.sender_id, {
                        "type": "seen",
                        "message_id": message.id
                    })

                db.close()
                continue

            db = SessionLocal()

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


@app.get("/")
def root():
    return {"message": "LinguaFlow API running"}
