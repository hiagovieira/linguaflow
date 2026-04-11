from sqlalchemy import Column, Integer, String, ForeignKey, DateTime
from sqlalchemy.orm import relationship
from database import Base
from datetime import datetime

class Deck(Base):
    __tablename__ = "decks"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String)

    cards = relationship("Card", back_populates="deck")


class Card(Base):
    __tablename__ = "cards"

    id = Column(Integer, primary_key=True, index=True)

    front = Column(String)
    back = Column(String)

    deck_id = Column(Integer, ForeignKey("decks.id"))

    # spaced repetition
    interval = Column(Integer, default=1)
    repetitions = Column(Integer, default=0)
    ease_factor = Column(Integer, default=250)

    due_date = Column(DateTime, default=datetime.utcnow)

    deck = relationship("Deck", back_populates="cards")

