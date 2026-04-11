from sqlalchemy import Column, Integer, String, DateTime, ForeignKey
from datetime import datetime
from database import Base


class Card(Base):

    __tablename__ = "cards"

    id = Column(Integer, primary_key=True, index=True)

    verb = Column(String, nullable=False)
    example = Column(String, nullable=False)
    translation = Column(String, nullable=False)

    deck_id = Column(Integer, ForeignKey("decks.id"))

    repetitions = Column(Integer, default=0)
    interval = Column(Integer, default=1)
    ease_factor = Column(Integer, default=250)

    due_date = Column(DateTime, default=datetime.utcnow)