import json

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from database import get_db
from models.progress import UserProgress
from security import get_current_user

router = APIRouter()


@router.get("/progress")
def get_progress(
    db: Session = Depends(get_db),
    user=Depends(get_current_user)
):
    progress = db.query(UserProgress).filter_by(user_id=user.id).first()

    if not progress:
        return {}

    try:
        return json.loads(progress.data or "{}")
    except (TypeError, ValueError):
        return {}


@router.post("/progress")
def save_progress(
    data: dict,
    db: Session = Depends(get_db),
    user=Depends(get_current_user)
):
    progress = db.query(UserProgress).filter_by(user_id=user.id).first()
    serialized_data = json.dumps(data)

    if progress:
        progress.data = serialized_data
    else:
        progress = UserProgress(user_id=user.id, data=serialized_data)
        db.add(progress)

    if isinstance(data, dict):
        if data.get("activity_id") is not None:
            try:
                progress.activity_id = int(data.get("activity_id"))
            except (TypeError, ValueError):
                pass

        if data.get("current_index") is not None:
            try:
                progress.current_index = int(data.get("current_index"))
            except (TypeError, ValueError):
                pass

    db.commit()

    return {"status": "ok"}
