from fastapi import APIRouter, Depends
from pydantic import BaseModel

from ai_service import generate_flashcards
from deps import get_current_user
from models.user import User

router = APIRouter()

class TextRequest(BaseModel):
    text: str


@router.post("/ai")
@router.post("/generate-cards")
def generate_cards(
    data: TextRequest,
    current_user: User = Depends(get_current_user)
):

    cards = generate_flashcards(data.text)

    return {
        "cards": cards
    }
