from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from datetime import datetime

from database import get_db
from models.card import Card

router = APIRouter()


@router.post("/cards")
def create_card(data: dict, db: Session = Depends(get_db)):

    verb = data.get("verb")
    example = data.get("example")
    translation = data.get("translation")
    deck_id = data.get("deck_id")

    if not verb or not example or not translation or not deck_id:
        return {"error": "Missing fields"}

    card = Card(
        verb=verb,
        example=example,
        translation=translation,
        deck_id=int(deck_id)
    )

    db.add(card)
    db.commit()
    db.refresh(card)

    return card


@router.get("/cards/{deck_id}")
def get_cards(deck_id: int, db: Session = Depends(get_db)):

    now = datetime.utcnow()

    cards = db.query(Card).filter(
        Card.deck_id == deck_id,
        Card.due_date <= now   # 🔥 ESSENCIAL
    ).all()

    return {"cards": cards}