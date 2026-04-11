from sqlalchemy import Column, Integer, ForeignKey, Text, DateTime, Boolean
from datetime import datetime
from database import Base
from sqlalchemy import Boolean

class Message(Base):
    __tablename__ = "messages"

    id = Column(Integer, primary_key=True)
    sender_id = Column(Integer, ForeignKey("users.id"))
    receiver_id = Column(Integer, ForeignKey("users.id"))

    content = Column(Text)

    created_at = Column(DateTime, default=datetime.utcnow)

    is_read = Column(Boolean, default=False)
    seen = Column(Boolean, default=False)