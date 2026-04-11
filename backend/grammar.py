from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from database import get_db
from deps import get_current_user
from models.user import User
import json

router = APIRouter(prefix="/grammar", tags=["grammar"])

# 🔥 FAKE STORAGE (memória temporária)
from models.grammar_progress import GrammarProgress

# ================= SAVE =================
@router.post("/save")
def save_progress(
    data: dict,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    progress = db.query(GrammarProgress).filter(
        GrammarProgress.user_id == user.id,
        GrammarProgress.activity_id == str(data.get("activity_id"))
    ).first()

    if not progress:
        progress = GrammarProgress(
            user_id=user.id,
            activity_id=str(data.get("activity_id"))
        )
        db.add(progress)

    progress.current_index = data.get("current_index", 0)
    progress.answers = json.dumps(data.get("answers", {}))

    db.commit()

    return {"message": "saved"}


# ================= LOAD =================
@router.get("/load/{activity_id}")
def load_progress(
    activity_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    progress = db.query(GrammarProgress).filter(
        GrammarProgress.user_id == user.id,
        GrammarProgress.activity_id == str(activity_id)
    ).first()

    if not progress:
        return {}

    return {
        "current_index": progress.current_index,
        "answers": progress.answers
    }