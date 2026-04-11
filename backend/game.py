import random
import re
from datetime import datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from database import get_db
from deps import get_current_user
from models.card import Card
from models.deck import Deck
from models.rush_attempt import RushAttempt
from models.user import User

router = APIRouter(prefix="/game", tags=["game"])


class RushAnswerPayload(BaseModel):
    card_id: int
    question_type: str
    answer: str


def _user_cards_query(db: Session, user_id: int):
    return (
        db.query(Card)
        .join(Deck, Card.deck_id == Deck.id)
        .filter(Deck.user_id == user_id)
    )


def _today_range():
    now = datetime.utcnow()
    start = datetime(now.year, now.month, now.day)
    end = start + timedelta(days=1)
    return start, end


def _normalize_text(value: str | None) -> str:
    if value is None:
        return ""

    return " ".join(str(value).strip().lower().split())


def _get_recent_error_card_ids(db: Session, user_id: int) -> list[int]:
    since = datetime.utcnow() - timedelta(days=7)
    rows = (
        db.query(RushAttempt.card_id)
        .filter(
            RushAttempt.user_id == user_id,
            RushAttempt.is_correct.is_(False),
            RushAttempt.created_at >= since,
        )
        .order_by(RushAttempt.created_at.desc(), RushAttempt.id.desc())
        .all()
    )

    recent_error_ids = []
    seen = set()

    for (card_id,) in rows:
        if card_id in seen:
            continue

        seen.add(card_id)
        recent_error_ids.append(card_id)

    return recent_error_ids


def _get_prioritized_cards(db: Session, user_id: int) -> list[Card]:
    cards = _user_cards_query(db, user_id).all()

    if not cards:
        return []

    now = datetime.utcnow()
    recent_error_ids = _get_recent_error_card_ids(db, user_id)
    recent_error_rank = {card_id: index for index, card_id in enumerate(recent_error_ids)}

    def card_score(card: Card):
        recent_error_bonus = 1000 - recent_error_rank[card.id] if card.id in recent_error_rank else 0
        pending_bonus = 300 if card.due_date and card.due_date <= now else 0
        new_bonus = 200 if (card.repetitions or 0) == 0 else 0
        due_age_bonus = 0

        if card.due_date and card.due_date <= now:
            due_age_bonus = int((now - card.due_date).total_seconds() // 3600)

        return recent_error_bonus + pending_bonus + new_bonus + due_age_bonus

    return sorted(cards, key=card_score, reverse=True)


def _build_translation_question(card: Card) -> dict:
    return {
        "card_id": card.id,
        "type": "translation",
        "prompt": "Traduza usando o card do deck",
        "question": card.verb,
        "hint": card.example,
        "placeholder": "Digite a traducao",
        "progress_label": "English Rush",
    }


def _build_multiple_choice_question(card: Card, user_cards: list[Card]) -> dict | None:
    distractors = [
        candidate.translation
        for candidate in user_cards
        if candidate.id != card.id and candidate.translation and candidate.translation != card.translation
    ]

    unique_options = list(dict.fromkeys([card.translation, *distractors]))

    if len(unique_options) < 3:
        return None

    random.shuffle(unique_options)
    selected_options = unique_options[:4]

    if card.translation not in selected_options:
        selected_options[-1] = card.translation

    selected_options = list(dict.fromkeys(selected_options))
    random.shuffle(selected_options)

    return {
        "card_id": card.id,
        "type": "multiple_choice",
        "prompt": "Qual e a traducao correta?",
        "question": card.verb,
        "hint": card.example,
        "options": selected_options,
        "progress_label": "English Rush",
    }


def _build_complete_sentence_question(card: Card, user_cards: list[Card]) -> dict | None:
    if not card.example or not card.verb:
        return None

    pattern = re.compile(rf"\b{re.escape(card.verb)}\b", flags=re.IGNORECASE)

    if not pattern.search(card.example):
        return None

    prompt_text = pattern.sub("____", card.example, count=1)

    distractors = [
        candidate.verb
        for candidate in user_cards
        if candidate.id != card.id and candidate.verb and candidate.verb.lower() != card.verb.lower()
    ]

    unique_options = list(dict.fromkeys([card.verb, *distractors]))

    if len(unique_options) < 3:
        return None

    random.shuffle(unique_options)
    selected_options = unique_options[:4]

    if card.verb not in selected_options:
        selected_options[-1] = card.verb

    selected_options = list(dict.fromkeys(selected_options))
    random.shuffle(selected_options)

    return {
        "card_id": card.id,
        "type": "complete_sentence",
        "prompt": "Complete a frase com a palavra do deck",
        "question": prompt_text,
        "hint": f"Traducao: {card.translation}",
        "options": selected_options,
        "progress_label": "English Rush",
    }


def _build_question_payload(card: Card, user_cards: list[Card]) -> dict:
    builders = [
        lambda: _build_complete_sentence_question(card, user_cards),
        lambda: _build_multiple_choice_question(card, user_cards),
        lambda: _build_translation_question(card),
    ]

    random.shuffle(builders)

    for build in builders:
        payload = build()

        if payload:
            return payload

    return _build_translation_question(card)


def _get_rush_stats(db: Session, user_id: int) -> dict:
    start, end = _today_range()

    attempts_today = (
        db.query(RushAttempt)
        .filter(
            RushAttempt.user_id == user_id,
            RushAttempt.created_at >= start,
            RushAttempt.created_at < end,
        )
        .count()
    )

    correct_today = (
        db.query(RushAttempt)
        .filter(
            RushAttempt.user_id == user_id,
            RushAttempt.is_correct.is_(True),
            RushAttempt.created_at >= start,
            RushAttempt.created_at < end,
        )
        .count()
    )

    latest_attempt = (
        db.query(RushAttempt)
        .filter(RushAttempt.user_id == user_id)
        .order_by(RushAttempt.created_at.desc(), RushAttempt.id.desc())
        .first()
    )

    current_combo = latest_attempt.combo_after if latest_attempt else 0

    return {
        "sessions_today": attempts_today,
        "correct_today": correct_today,
        "combo": current_combo,
    }


@router.get("/question")
def get_game_question(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    user_cards = _get_prioritized_cards(db, current_user.id)

    if not user_cards:
        raise HTTPException(status_code=404, detail="No cards available for rush mode")

    priority_window = user_cards[: min(len(user_cards), 8)]
    card = random.choice(priority_window)
    return _build_question_payload(card, user_cards)


@router.post("/answer")
def submit_game_answer(
    payload: RushAnswerPayload,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    card = (
        _user_cards_query(db, current_user.id)
        .filter(Card.id == payload.card_id)
        .first()
    )

    if not card:
        raise HTTPException(status_code=404, detail="Card not found")

    question_type = (payload.question_type or "").strip()
    normalized_answer = (payload.answer or "").strip()

    if question_type == "complete_sentence":
        correct_answer = (card.verb or "").strip()
    else:
        correct_answer = (card.translation or "").strip()

    is_correct = _normalize_text(normalized_answer) == _normalize_text(correct_answer)

    latest_attempt = (
        db.query(RushAttempt)
        .filter(RushAttempt.user_id == current_user.id)
        .order_by(RushAttempt.created_at.desc(), RushAttempt.id.desc())
        .first()
    )

    previous_combo = latest_attempt.combo_after if latest_attempt and latest_attempt.is_correct else 0
    combo_after = previous_combo + 1 if is_correct else 0

    attempt = RushAttempt(
        user_id=current_user.id,
        card_id=card.id,
        selected_answer=normalized_answer,
        correct_answer=correct_answer,
        is_correct=is_correct,
        combo_after=combo_after,
    )

    db.add(attempt)
    db.commit()

    return {
        "correct": is_correct,
        "correct_answer": correct_answer,
        "question_type": question_type,
        "combo": combo_after,
        **_get_rush_stats(db, current_user.id),
    }


@router.get("/stats")
def get_game_stats(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return _get_rush_stats(db, current_user.id)
