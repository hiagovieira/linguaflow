from datetime import datetime

from sqlalchemy import Column, DateTime, ForeignKey, Integer
from database import Base

class Review(Base):
    __tablename__ = "reviews"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    card_id = Column(Integer, ForeignKey("cards.id"))
    interval = Column(Integer)
    quality = Column(Integer)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False, index=True)
