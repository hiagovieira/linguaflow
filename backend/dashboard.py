import json
from datetime import datetime

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy import or_
from sqlalchemy.orm import Session

from database import get_db
from deps import get_current_user
from models.card import Card
from models.deck import Deck
from models.grammar_progress import GrammarProgress
from models.progress import UserProgress
from models.review import Review
from models.user import User

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


class DashboardStatsResponse(BaseModel):
    completed: int
    remaining: int
    total: int
    progress: float


def _has_saved_answers(raw_answers: str | None) -> bool:
    if not raw_answers:
        return False

    try:
        parsed_answers = json.loads(raw_answers)
    except (TypeError, ValueError):
        return bool(str(raw_answers).strip())

    return bool(parsed_answers)


def _get_card_stats(db: Session, user_id: int) -> tuple[int, int]:
    total_cards = (
        db.query(Card.id)
        .join(Deck, Card.deck_id == Deck.id)
        .filter(Deck.user_id == user_id)
        .count()
    )

    reviewed_card_ids = {
        card_id
        for (card_id,) in (
            db.query(Card.id)
            .join(Deck, Card.deck_id == Deck.id)
            .filter(
                Deck.user_id == user_id,
                or_(Card.repetitions > 0, Card.due_date > datetime.utcnow()),
            )
            .distinct()
            .all()
        )
    }

    persisted_review_ids = {
        card_id
        for (card_id,) in (
            db.query(Review.card_id)
            .join(Card, Review.card_id == Card.id)
            .join(Deck, Card.deck_id == Deck.id)
            .filter(Deck.user_id == user_id, Review.user_id == user_id)
            .distinct()
            .all()
        )
    }

    completed_cards = min(len(reviewed_card_ids | persisted_review_ids), total_cards)
    return completed_cards, total_cards


def _get_progress_stats(db: Session, user_id: int) -> tuple[int, int]:
    total_activity_keys: set[str] = set()
    completed_activity_keys: set[str] = set()

    generic_progress_rows = (
        db.query(UserProgress.activity_id, UserProgress.current_index)
        .filter(UserProgress.user_id == user_id)
        .all()
    )

    for activity_id, current_index in generic_progress_rows:
        if activity_id is None:
            continue

        activity_key = f"progress:{activity_id}"
        total_activity_keys.add(activity_key)

        if (current_index or 0) > 0:
            completed_activity_keys.add(activity_key)

    grammar_progress_rows = (
        db.query(
            GrammarProgress.activity_id,
            GrammarProgress.current_index,
            GrammarProgress.answers,
        )
        .filter(GrammarProgress.user_id == user_id)
        .all()
    )

    for activity_id, current_index, answers in grammar_progress_rows:
        if not activity_id:
            continue

        activity_key = f"grammar:{activity_id}"
        total_activity_keys.add(activity_key)

        if (current_index or 0) > 0 or _has_saved_answers(answers):
            completed_activity_keys.add(activity_key)

    completed_activities = min(len(completed_activity_keys), len(total_activity_keys))
    total_activities = len(total_activity_keys)
    return completed_activities, total_activities


@router.get("/stats", response_model=DashboardStatsResponse)
def get_dashboard_stats(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    card_completed, card_total = _get_card_stats(db, current_user.id)
    progress_completed, progress_total = _get_progress_stats(db, current_user.id)

    completed = card_completed + progress_completed
    total = card_total + progress_total
    remaining = max(total - completed, 0)
    progress = round((completed / total) * 100, 2) if total else 0.0

    return DashboardStatsResponse(
        completed=completed,
        remaining=remaining,
        total=total,
        progress=progress,
    )


# Integração sem alterar este arquivo:
# from dashboard import router as dashboard_router
# app.include_router(dashboard_router)
