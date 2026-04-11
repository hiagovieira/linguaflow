import { useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"

import { getDecks } from "../services/api"

function SelectDeck() {
  const [decks, setDecks] = useState([])
  const navigate = useNavigate()

  useEffect(() => {
    async function loadDecks() {
      try {
        const data = await getDecks()
        const deckList = Array.isArray(data?.decks) ? data.decks : Array.isArray(data) ? data : []
        setDecks(deckList)
      } catch (err) {
        console.error(err)
        setDecks([])
      }
    }

    loadDecks()
  }, [])

  function study(deckId) {
    navigate(`/study/${deckId}`)
  }

  return (
    <div style={{ padding: 40, maxWidth: 1000, margin: "auto" }}>
      <h2 style={{ marginBottom: 30 }}>Select Deck to Study</h2>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit,minmax(260px,1fr))",
          gap: 25
        }}
      >
        {decks.map(deck => (
          <div
            key={deck.id}
            style={{
              background: "#fff",
              padding: 25,
              borderRadius: 14,
              boxShadow: "0 10px 25px rgba(0,0,0,0.08)",
              transition: "0.2s",
              cursor: "pointer"
            }}
            onClick={() => study(deck.id)}
            onMouseEnter={event => {
              event.currentTarget.style.transform = "translateY(-4px)"
            }}
            onMouseLeave={event => {
              event.currentTarget.style.transform = "translateY(0)"
            }}
          >
            <h3 style={{ marginBottom: 10 }}>
              Deck {deck.name}
            </h3>

            <p style={{ opacity: 0.7, fontSize: 14 }}>
              {deck.cards_due || 0} cards due today
            </p>

            <div style={{ marginTop: 15 }}>
              <div
                style={{
                  height: 8,
                  background: "#eee",
                  borderRadius: 10
                }}
              >
                <div
                  style={{
                    width: `${deck.progress || 0}%`,
                    height: "100%",
                    background: "#4F46E5",
                    borderRadius: 10
                  }}
                />
              </div>

              <p style={{ fontSize: 12, opacity: 0.6, marginTop: 5 }}>
                {deck.progress || 0}% completed
              </p>
            </div>

            <button
              style={{
                marginTop: 15,
                padding: "8px 14px",
                background: "#4F46E5",
                color: "white",
                border: "none",
                borderRadius: 6
              }}
            >
              Continue Study
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}

export default SelectDeck
