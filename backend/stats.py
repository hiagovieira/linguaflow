from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from database import get_db
from models.card import Card
from datetime import datetime, timedelta

router = APIRouter()

@router.get("/stats")
def get_stats(db: Session = Depends(get_db)):

    total_cards = db.query(Card).count()

    due_today = db.query(Card).filter(
        Card.due_date <= datetime.utcnow()
    ).count()

    # exemplo simples de streak
    streak = 7

    # gerar atividade fictícia dos últimos 28 dias
    activity = []

    for i in range(28):
        activity.append({
            "date": (datetime.utcnow() - timedelta(days=i)).strftime("%Y-%m-%d"),
            "count": i % 4
        })

    return {
        "total_cards": total_cards,
        "due_today": due_today,
        "streak": streak,
        "activity": activity
    }