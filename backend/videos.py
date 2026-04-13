from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from database import get_db
from deps import get_current_user
from models.video import Video
from models.user import User

router = APIRouter()


@router.get("/videos")
def get_videos(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    videos = db.query(Video).filter(
        Video.user_id == current_user.id
    ).order_by(Video.id.desc()).all()

    return videos


@router.post("/videos")
def create_video(
    payload: dict,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    url = str(payload.get("url") or "").strip()

    if not url:
        raise HTTPException(status_code=400, detail="URL is required")

    video = Video(
        url=url,
        user_id=current_user.id
    )

    db.add(video)
    db.commit()
    db.refresh(video)

    return video


@router.delete("/videos/{video_id}")
def delete_video(
    video_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    video = db.query(Video).filter(
        Video.id == video_id,
        Video.user_id == current_user.id
    ).first()

    if not video:
        raise HTTPException(status_code=404, detail="Video not found")

    db.delete(video)
    db.commit()

    return {
        "status": "ok",
        "video_id": video_id
    }
