from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from database import get_db
from deps import get_current_user
from models.card import Card
from models.deck import Deck
from models.user import User

router = APIRouter()


@router.post("/cards")
def create_card(
    data: dict,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    verb = data.get("verb")
    example = data.get("example")
    translation = data.get("translation")
    deck_id = data.get("deck_id")

    if not verb or not example or not translation or not deck_id:
        return {"error": "Missing fields"}

    deck = db.query(Deck).filter(
        Deck.id == int(deck_id),
        Deck.user_id == current_user.id
    ).first()

    if not deck:
        raise HTTPException(status_code=404, detail="Deck not found")

    card = Card(
        verb=verb,
        example=example,
        translation=translation,
        deck_id=deck.id
    )

    db.add(card)
    db.commit()
    db.refresh(card)

    return card


@router.get("/cards/{deck_id}")
def get_cards(
    deck_id: int,
    due_only: bool = Query(default=False),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    deck = db.query(Deck).filter(
        Deck.id == deck_id,
        Deck.user_id == current_user.id
    ).first()

    if not deck:
        raise HTTPException(status_code=404, detail="Deck not found")

    query = db.query(Card).filter(Card.deck_id == deck.id)

    if due_only:
        query = query.filter(Card.due_date <= datetime.utcnow())

    cards = query.order_by(Card.due_date.asc(), Card.id.asc()).all()
    return {"cards": cards}
