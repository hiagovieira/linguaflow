from datetime import datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from database import get_db
from deps import get_current_user, is_admin
from models import LessonSchedule
from models.user import User

router = APIRouter()


def _month_bounds(month_value: str | None):
    if not month_value:
        now = datetime.now()
        start = datetime(now.year, now.month, 1)
    else:
        try:
            start = datetime.strptime(month_value, "%Y-%m")
        except ValueError as error:
            raise HTTPException(status_code=400, detail="Invalid month format. Use YYYY-MM.") from error

    if start.month == 12:
        end = datetime(start.year + 1, 1, 1)
    else:
        end = datetime(start.year, start.month + 1, 1)

    return start, end


def _serialize_schedule(schedule: LessonSchedule):
    return {
        "id": schedule.id,
        "user_id": schedule.user_id,
        "username": schedule.student.username if schedule.student else "",
        "scheduled_for": schedule.scheduled_for.isoformat() if schedule.scheduled_for else None,
        "created_at": schedule.created_at.isoformat() if schedule.created_at else None,
        "created_by": schedule.created_by
    }


@router.get("/admin/lesson-schedules")
def get_lesson_schedules(
    month: str | None = Query(default=None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if not is_admin(current_user):
        raise HTTPException(status_code=403, detail="Not allowed")

    start, end = _month_bounds(month)

    schedules = db.query(LessonSchedule).filter(
        LessonSchedule.scheduled_for >= start,
        LessonSchedule.scheduled_for < end
    ).order_by(LessonSchedule.scheduled_for.asc()).all()

    return [_serialize_schedule(schedule) for schedule in schedules]


@router.get("/admin/lesson-schedules/upcoming")
def get_upcoming_lesson_schedules(
    window_minutes: int = Query(default=6, ge=1, le=120),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if not is_admin(current_user):
        raise HTTPException(status_code=403, detail="Not allowed")

    # Lesson schedules are stored as local naive datetimes, so upcoming
    # comparisons need to use local time as well.
    now = datetime.now()
    end = now + timedelta(minutes=window_minutes)

    schedules = db.query(LessonSchedule).filter(
        LessonSchedule.scheduled_for >= now,
        LessonSchedule.scheduled_for <= end
    ).order_by(LessonSchedule.scheduled_for.asc()).all()

    return [_serialize_schedule(schedule) for schedule in schedules]


@router.post("/admin/lesson-schedules")
def create_lesson_schedule(
    payload: dict,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if not is_admin(current_user):
        raise HTTPException(status_code=403, detail="Not allowed")

    user_id = int(payload.get("user_id") or 0)
    scheduled_for_raw = str(payload.get("scheduled_for") or "").strip()

    if not user_id or not scheduled_for_raw:
        raise HTTPException(status_code=400, detail="user_id and scheduled_for are required")

    try:
        scheduled_for = datetime.fromisoformat(scheduled_for_raw.replace("Z", "+00:00"))
    except ValueError as error:
        raise HTTPException(status_code=400, detail="Invalid scheduled_for format") from error

    if scheduled_for.tzinfo is not None:
        scheduled_for = scheduled_for.astimezone().replace(tzinfo=None)

    student = db.query(User).filter(User.id == user_id).first()

    if not student:
        raise HTTPException(status_code=404, detail="User not found")

    schedule = LessonSchedule(
        user_id=student.id,
        created_by=current_user.id,
        scheduled_for=scheduled_for
    )

    db.add(schedule)
    db.commit()
    db.refresh(schedule)

    return _serialize_schedule(schedule)


@router.delete("/admin/lesson-schedules/{schedule_id}")
def delete_lesson_schedule(
    schedule_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if not is_admin(current_user):
        raise HTTPException(status_code=403, detail="Not allowed")

    schedule = db.query(LessonSchedule).filter(LessonSchedule.id == schedule_id).first()

    if not schedule:
        raise HTTPException(status_code=404, detail="Schedule not found")

    db.delete(schedule)
    db.commit()

    return {
        "status": "ok",
        "schedule_id": schedule_id
    }
