from fastapi import APIRouter
from pydantic import BaseModel
from ai_service import generate_flashcards

router = APIRouter()

class TextRequest(BaseModel):
    text: str


@router.post("/generate-cards")
def generate_cards(data: TextRequest):

    cards = generate_flashcards(data.text)

    return {
        "cards": cards
    }