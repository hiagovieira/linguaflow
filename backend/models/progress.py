from sqlalchemy import Column, ForeignKey, Integer, Text
from database import Base

class UserProgress(Base):
    __tablename__ = "progress"

    id = Column(Integer, primary_key=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    activity_id = Column(Integer)
    current_index = Column(Integer)
    data = Column(Text, nullable=True)
