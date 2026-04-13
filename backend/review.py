from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from database import get_db
from deps import get_current_user
from models.card import Card
from models.deck import Deck
from models.review import Review
from models.user import User
from spaced_repetition import review_card

router = APIRouter()


@router.post("/review/{card_id}")
def review(
    card_id: int,
    quality: str = Query(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    print("REVIEW:", card_id, quality)

    card = (
        db.query(Card)
        .join(Deck, Card.deck_id == Deck.id)
        .filter(
            Card.id == card_id,
            Deck.user_id == current_user.id
        )
        .first()
    )

    if not card:
        raise HTTPException(status_code=404, detail="Card not found")

    print("BEFORE:", card.interval, card.due_date)
    review_card(card, quality)
    print("AFTER:", card.interval, card.due_date)

    if quality == "good":
        current_user.xp = (current_user.xp or 0) + 10
    elif quality == "easy":
        current_user.xp = (current_user.xp or 0) + 15

    today = datetime.utcnow().date()
    last_study_date = (
        current_user.last_study_date.date()
        if getattr(current_user.last_study_date, "date", None)
        else current_user.last_study_date
    )

    if not last_study_date:
        current_user.streak = 1
    elif last_study_date == today:
        pass
    elif (today - last_study_date).days == 1:
        current_user.streak = (current_user.streak or 0) + 1
    else:
        current_user.streak = 1

    current_user.last_study_date = datetime.utcnow()

    quality_scores = {
        "again": 0,
        "good": 3,
        "easy": 5
    }

    db.add(Review(
        user_id=current_user.id,
        card_id=card.id,
        interval=card.interval,
        quality=quality_scores.get(quality, 0)
    ))

    db.commit()
    db.refresh(card)

    return {
        "card": card,
        "xp": current_user.xp or 0,
        "streak": current_user.streak or 0
    }
