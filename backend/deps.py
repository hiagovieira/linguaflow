import os

from fastapi import Depends, Header, HTTPException
from sqlalchemy.orm import Session

from auth import decode_token
from database import get_db
from models.user import User


def is_admin(user):
    db_admin = bool(getattr(user, "is_admin", False))

    admin_usernames = {
        username.strip().lower()
        for username in os.getenv("ADMIN_USERNAMES", "").split(",")
        if username.strip()
    }

    if admin_usernames:
        return db_admin or str(user.username or "").strip().lower() in admin_usernames

    return db_admin or bool(user and user.id == 1)


def get_current_user(
    authorization: str = Header(None),
    db: Session = Depends(get_db)
):
    if not authorization:
        raise HTTPException(status_code=401, detail="No token")

    try:
        token = authorization.split(" ")[1]
        payload = decode_token(token)
        username = payload.get("sub")

        user = db.query(User).filter(User.username == username).first()

        if not user:
            raise HTTPException(status_code=404, detail="User not found")

        return user
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid token")
