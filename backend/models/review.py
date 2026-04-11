from sqlalchemy import Column, Integer, ForeignKey
from database import Base

class Review(Base):
    __tablename__ = "reviews"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    card_id = Column(Integer, ForeignKey("cards.id"))
    interval = Column(Integer)
    quality = Column(Integer)