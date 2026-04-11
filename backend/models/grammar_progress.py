from sqlalchemy import Column, Integer, String, ForeignKey
from database import Base

class GrammarProgress(Base):
    __tablename__ = "grammar_progress"

    id = Column(Integer, primary_key=True)

    user_id = Column(Integer, ForeignKey("users.id"))
    activity_id = Column(String)

    current_index = Column(Integer, default=0)
    answers = Column(String)