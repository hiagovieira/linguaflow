from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from database import get_db
from models.deck import Deck
from models.card import Card
from deps import get_current_user
from models.user import User

router = APIRouter()


# GET ALL DECKS
@router.get("/decks")
def get_decks(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return db.query(Deck).filter(
        Deck.user_id == current_user.id
    ).all()



# CREATE DECK
from deps import get_current_user
from models.user import User

@router.post("/decks")
def create_deck(
    data: dict,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    name = data.get("name")

    if not name:
        return {"error": "Name required"}

    deck = Deck(
        name=name,
        user_id=current_user.id   # 🔥 ESSENCIAL
    )

    db.add(deck)
    db.commit()
    db.refresh(deck)

    return deck

# DELETE DECK
@router.delete("/decks/{deck_id}")
def delete_deck(
    deck_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):

    deck = db.query(Deck).filter(
        Deck.id == deck_id,
        Deck.user_id == current_user.id
    ).first()

    if not deck:
        return {"error": "Deck not found"}

    # delete cards inside the deck
    db.query(Card).filter(Card.deck_id == deck_id).delete()

    db.delete(deck)
    db.commit()

    return {"message": "Deck deleted"}
