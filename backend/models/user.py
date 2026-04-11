from sqlalchemy import Boolean, Column, DateTime, Integer, String
from sqlalchemy.orm import relationship

from database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True)
    password = Column(String)
    photo = Column(String, nullable=True)
    is_admin = Column(Boolean, default=False, nullable=False)
    xp = Column(Integer, default=0)
    streak = Column(Integer, default=0)
    last_study_date = Column(DateTime, nullable=True)

    decks = relationship("Deck", backref="owner")
