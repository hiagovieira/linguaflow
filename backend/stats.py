from datetime import datetime, timedelta

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from database import get_db
from deps import get_current_user
from models.card import Card
from models.deck import Deck
from models.review import Review
from models.rush_attempt import RushAttempt
from models.user import User

router = APIRouter()


@router.get("/stats")
def get_stats(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    total_cards = (
        db.query(Card)
        .join(Deck, Card.deck_id == Deck.id)
        .filter(Deck.user_id == current_user.id)
        .count()
    )

    due_today = (
        db.query(Card)
        .join(Deck, Card.deck_id == Deck.id)
        .filter(
            Deck.user_id == current_user.id,
            Card.due_date <= datetime.utcnow()
        )
        .count()
    )

    today = datetime.utcnow().date()
    activity_map = {}

    for i in range(28):
        current_date = today - timedelta(days=27 - i)
        activity_map[current_date] = {
            "date": current_date.strftime("%Y-%m-%d"),
            "count": 0
        }

    review_dates = db.query(Review.created_at).filter(
        Review.user_id == current_user.id
    ).all()

    for (created_at,) in review_dates:
        if not created_at:
            continue

        day = created_at.date()

        if day in activity_map:
            activity_map[day]["count"] += 1

    rush_dates = db.query(RushAttempt.created_at).filter(
        RushAttempt.user_id == current_user.id
    ).all()

    for (created_at,) in rush_dates:
        if not created_at:
            continue

        day = created_at.date()

        if day in activity_map:
            activity_map[day]["count"] += 1

    activity = [
        activity_map[day]
        for day in sorted(activity_map.keys())
    ]

    return {
        "total_cards": total_cards,
        "due_today": due_today,
        "streak": int(current_user.streak or 0),
        "activity": activity
    }
