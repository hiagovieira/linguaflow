from sqlalchemy import Column,Integer,DateTime
from datetime import datetime
from database import Base

class StudySession(Base):

    __tablename__ = "study_sessions"

    id = Column(Integer,primary_key=True,index=True)

    created_at = Column(DateTime,default=datetime.utcnow)