from datetime import datetime
import os
import shutil

from fastapi import APIRouter, Depends, File, Header, HTTPException, UploadFile
from jose import jwt
from sqlalchemy.orm import Session

from auth import create_access_token
from database import get_db
from deps import get_current_user, is_admin
from models import Card, Deck
from models.progress import UserProgress
from models.signup_request import SignupRequest
from models.user import User
from models.grammar_progress import GrammarProgress

router = APIRouter()

SECRET_KEY = "linguaflow-secret"
ALGORITHM = "HS256"

UPLOAD_FOLDER = "uploads"
os.makedirs(UPLOAD_FOLDER, exist_ok=True)


def _serialize_signup_request(signup_request: SignupRequest):
    return {
        "id": signup_request.id,
        "username": signup_request.username,
        "email": signup_request.email,
        "status": signup_request.status,
        "created_at": signup_request.created_at.isoformat() if signup_request.created_at else None,
        "reviewed_at": signup_request.reviewed_at.isoformat() if signup_request.reviewed_at else None,
        "reviewed_by": signup_request.reviewed_by
    }


def _serialize_admin_user(user: User, current_unit):
    return {
        "id": user.id,
        "username": user.username,
        "decks": len(user.decks),
        "cards": sum(len(deck.cards) for deck in user.decks),
        "unit": current_unit,
        "is_admin": bool(getattr(user, "is_admin", False))
    }


def _build_admin_study_panel(db: Session, user: User):
    decks = db.query(Deck).filter(Deck.user_id == user.id).all()
    cards = [
        card
        for deck in decks
        for card in deck.cards
    ]

    now = datetime.utcnow()
    due_today = sum(1 for card in cards if card.due_date and card.due_date <= now)
    new_cards = sum(1 for card in cards if (card.repetitions or 0) == 0)
    reviewed_cards = sum(1 for card in cards if (card.repetitions or 0) > 0)

    progress = db.query(UserProgress).filter(UserProgress.user_id == user.id).first()
    grammar_units = db.query(GrammarProgress).filter(GrammarProgress.user_id == user.id).all()

    deck_stats = []

    for deck in decks:
      deck_due = sum(1 for card in deck.cards if card.due_date and card.due_date <= now)
      deck_new = sum(1 for card in deck.cards if (card.repetitions or 0) == 0)

      deck_stats.append({
          "id": deck.id,
          "name": deck.name,
          "total_cards": len(deck.cards),
          "due_today": deck_due,
          "new_cards": deck_new
      })

    return {
        "user": {
            "id": user.id,
            "username": user.username,
            "is_admin": bool(getattr(user, "is_admin", False)),
            "xp": int(user.xp or 0),
            "streak": int(user.streak or 0)
        },
        "study": {
            "total_decks": len(decks),
            "total_cards": len(cards),
            "due_today": due_today,
            "new_cards": new_cards,
            "reviewed_cards": reviewed_cards,
            "current_unit": progress.activity_id if progress else 0,
            "grammar_units_started": len(grammar_units)
        },
        "decks": deck_stats
    }


@router.post("/register")
def register(data: dict, db: Session = Depends(get_db)):
    username = str(data.get("username") or "").strip()
    email = str(data.get("email") or "").strip().lower()
    password = str(data.get("password") or "")

    if not username or not email or not password:
        return {"error": "Username, email and password are required"}

    existing_user = db.query(User).filter(User.username == username).first()

    if existing_user:
        return {"error": "User already exists"}

    duplicate_email_request = db.query(SignupRequest).filter(
        SignupRequest.email == email,
        SignupRequest.status == "pending"
    ).first()

    duplicate_username_request = db.query(SignupRequest).filter(
        SignupRequest.username == username,
        SignupRequest.status == "pending"
    ).first()

    if duplicate_email_request or duplicate_username_request:
        return {"error": "There is already a pending request for this user"}

    signup_request = SignupRequest(
        username=username,
        email=email,
        password=password,
        status="pending"
    )

    db.add(signup_request)
    db.commit()
    db.refresh(signup_request)

    return {
        "status": "pending",
        "message": "Account request sent for admin approval",
        "request_id": signup_request.id
    }


@router.post("/login")
def login(data: dict, db: Session = Depends(get_db)):
    username = str(data.get("username") or "").strip()
    password = str(data.get("password") or "")

    user = db.query(User).filter(User.username == username).first()

    if not user or user.password != password:
        pending_request = db.query(SignupRequest).filter(
            SignupRequest.username == username,
            SignupRequest.status == "pending"
        ).first()

        if pending_request:
            return {"error": "Account pending admin approval"}

        return {"error": "Invalid credentials"}

    token = create_access_token({
        "sub": user.username
    })

    return {
        "access_token": token,
        "token_type": "bearer"
    }


@router.get("/me")
def get_me(
    db: Session = Depends(get_db),
    authorization: str = Header(default=None)
):
    if not authorization:
        return {"error": "No token"}

    try:
        token = authorization.split(" ")[1]
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        username = payload.get("sub")

        user = db.query(User).filter(User.username == username).first()

        if not user:
            return {"error": "User not found"}

        return {
            "id": user.id,
            "username": user.username,
            "photo": user.photo,
            "is_admin": is_admin(user)
        }
    except Exception as error:
        print("ME ERROR:", error)
        return {"error": "Invalid token"}


@router.get("/users")
def get_users(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    users = db.query(User).all()

    return [
        {
            "id": user.id,
            "username": user.username,
            "photo": user.photo
        }
        for user in users
    ]


@router.get("/admin/users")
def get_all_users(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if not is_admin(current_user):
        raise HTTPException(status_code=403, detail="Not allowed")

    users = db.query(User).all()
    result = []

    for user in users:
        progress = db.query(UserProgress).filter(
            UserProgress.user_id == user.id
        ).first()

        current_unit = progress.activity_id if progress else 0

        result.append(_serialize_admin_user(user, current_unit))

    return result


@router.post("/admin/users/{user_id}/grant-admin")
def grant_admin_access(
    user_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if not is_admin(current_user):
        raise HTTPException(status_code=403, detail="Not allowed")

    user = db.query(User).filter(User.id == user_id).first()

    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    user.is_admin = True
    db.commit()

    return {
        "status": "ok",
        "user_id": user.id,
        "is_admin": True
    }


@router.get("/admin/users/{user_id}/study-panel")
def get_admin_user_study_panel(
    user_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if not is_admin(current_user):
        raise HTTPException(status_code=403, detail="Not allowed")

    user = db.query(User).filter(User.id == user_id).first()

    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    return _build_admin_study_panel(db, user)


@router.post("/admin/users/{user_id}/revoke-admin")
def revoke_admin_access(
    user_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if not is_admin(current_user):
        raise HTTPException(status_code=403, detail="Not allowed")

    user = db.query(User).filter(User.id == user_id).first()

    if not user:
        raise HTTPException(status_code=404, detail="User not found")

    if user.id == current_user.id:
        raise HTTPException(status_code=400, detail="You cannot remove your own admin access")

    admin_count = db.query(User).filter(User.is_admin.is_(True)).count()

    if admin_count <= 1 and bool(getattr(user, "is_admin", False)):
        raise HTTPException(status_code=400, detail="At least one administrator must remain")

    user.is_admin = False
    db.commit()

    return {
        "status": "ok",
        "user_id": user.id,
        "is_admin": False
    }


@router.get("/admin/signup-requests")
def get_signup_requests(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if not is_admin(current_user):
        raise HTTPException(status_code=403, detail="Not allowed")

    signup_requests = db.query(SignupRequest).order_by(SignupRequest.created_at.desc()).all()
    return [_serialize_signup_request(signup_request) for signup_request in signup_requests]


@router.post("/admin/signup-requests/{request_id}/approve")
def approve_signup_request(
    request_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if not is_admin(current_user):
        raise HTTPException(status_code=403, detail="Not allowed")

    signup_request = db.query(SignupRequest).filter(SignupRequest.id == request_id).first()

    if not signup_request:
        raise HTTPException(status_code=404, detail="Signup request not found")

    if signup_request.status != "pending":
        return {"error": "Signup request already reviewed"}

    existing_user = db.query(User).filter(User.username == signup_request.username).first()

    if existing_user:
        signup_request.status = "rejected"
        signup_request.reviewed_at = datetime.utcnow()
        signup_request.reviewed_by = current_user.username
        db.commit()
        return {"error": "User already exists"}

    user = User(
        username=signup_request.username,
        password=signup_request.password,
        photo=None,
        is_admin=False
    )

    db.add(user)
    signup_request.status = "approved"
    signup_request.reviewed_at = datetime.utcnow()
    signup_request.reviewed_by = current_user.username
    db.commit()

    return {
        "status": "approved",
        "request": _serialize_signup_request(signup_request)
    }


@router.post("/admin/signup-requests/{request_id}/reject")
def reject_signup_request(
    request_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if not is_admin(current_user):
        raise HTTPException(status_code=403, detail="Not allowed")

    signup_request = db.query(SignupRequest).filter(SignupRequest.id == request_id).first()

    if not signup_request:
        raise HTTPException(status_code=404, detail="Signup request not found")

    if signup_request.status != "pending":
        return {"error": "Signup request already reviewed"}

    signup_request.status = "rejected"
    signup_request.reviewed_at = datetime.utcnow()
    signup_request.reviewed_by = current_user.username
    db.commit()

    return {
        "status": "rejected",
        "request": _serialize_signup_request(signup_request)
    }


@router.post("/upload-photo")
def upload_photo(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    authorization: str = Header(None)
):
    try:
        if not authorization:
            return {"error": "No token"}

        token = authorization.split(" ")[1]
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        username = payload.get("sub")

        user = db.query(User).filter(User.username == username).first()

        if not user:
            return {"error": "User not found"}

        ext = file.filename.split(".")[-1].lower()

        if ext == "jfif":
            ext = "jpg"

        filename = f"{username}.{ext}"
        filepath = os.path.join(UPLOAD_FOLDER, filename)

        with open(filepath, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)

        user.photo = filename
        db.commit()

        return {"photo": filename}
    except Exception as error:
        print("UPLOAD ERROR:", error)
        return {"error": "Upload failed"}
