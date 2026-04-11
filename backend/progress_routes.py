from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from database import get_db
from models.progress import UserProgress
from security import get_current_user

router = APIRouter()


@router.get("/progress")
def get_progress(
    db: Session = Depends(get_db),
    user = Depends(get_current_user)
):
    progress = db.query(UserProgress).filter_by(user_id=user.id).first()

    if not progress:
        return {}

    return progress.data


@router.post("/progress")
def save_progress(
    data: dict,
    db: Session = Depends(get_db),
    user = Depends(get_current_user)
):
    progress = db.query(UserProgress).filter_by(user_id=user.id).first()

    if progress:
        progress.data = data
    else:
        progress = UserProgress(user_id=user.id, data=data)
        db.add(progress)

    db.commit()

    return {"status": "ok"}