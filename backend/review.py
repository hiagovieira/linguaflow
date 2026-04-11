from datetime import datetime

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from database import get_db
from models.card import Card
from models.user import User
from spaced_repetition import review_card

router = APIRouter()


@router.post("/review/{card_id}")
def review(
    card_id: int,
    quality: str = Query(...),
    db: Session = Depends(get_db)
):
    """
    Review de um card (SM-2 + XP + Streak)
    """

    print("REVIEW:", card_id, quality)

    card = db.query(Card).filter(Card.id == card_id).first()

    if not card:
        return {"error": "Card not found"}

    print("BEFORE:", card.interval, card.due_date)
    review_card(card, quality)
    print("AFTER:", card.interval, card.due_date)

    user = db.query(User).first()

    if user:
        if quality == "good":
            user.xp = (user.xp or 0) + 10
        elif quality == "easy":
            user.xp = (user.xp or 0) + 15

        today = datetime.utcnow().date()
        last_study_date = (
            user.last_study_date.date()
            if getattr(user.last_study_date, "date", None)
            else user.last_study_date
        )

        if not last_study_date:
            user.streak = 1
        elif last_study_date == today:
            pass
        elif (today - last_study_date).days == 1:
            user.streak = (user.streak or 0) + 1
        else:
            user.streak = 1

        user.last_study_date = datetime.utcnow()

    db.commit()
    db.refresh(card)

    return {
        "card": card,
        "xp": user.xp if user else 0,
        "streak": user.streak if user else 0
    }
