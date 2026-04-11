from datetime import datetime, timedelta


def review_card(card, quality):

    if quality == "again":
        card.repetitions = 0
        card.interval = 1

    elif quality == "good":
        card.repetitions += 1

        if card.repetitions == 1:
            card.interval = 1

        elif card.repetitions == 2:
            card.interval = 3

        else:
            card.interval = int(card.interval * (card.ease_factor / 100))


    elif quality == "easy":
        card.repetitions += 1
        card.interval = int(card.interval * 2)
        card.ease_factor += 10


    card.due_date = datetime.utcnow() + timedelta(days=card.interval)

    return card