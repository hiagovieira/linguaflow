import re
import json
from config import USE_AI, OPENAI_API_KEY

# se IA estiver ativada
if USE_AI:

    from openai import OpenAI
    client = OpenAI(api_key=OPENAI_API_KEY)


def fake_flashcards(text):

    words = re.findall(r"\b[a-zA-Z]{4,}\b", text.lower())

    unique_words = list(set(words))[:10]

    cards = []

    for w in unique_words:

        cards.append({
            "front": w,
            "back": "translation"
        })

    return cards


def ai_flashcards(text):

    prompt = f"""
    Extract vocabulary flashcards from this text.

    Return JSON like:

    [
      {{"front":"word","back":"translation"}},
      {{"front":"word","back":"translation"}}
    ]

    Text:
    {text}
    """

    response = client.chat.completions.create(

        model="gpt-4o-mini",

        messages=[
            {"role":"user","content":prompt}
        ]

    )

    content = response.choices[0].message.content

    try:
        return json.loads(content)
    except:
        return []


def generate_flashcards(text):

    if USE_AI:

        return ai_flashcards(text)

    else:

        return fake_flashcards(text)