import { useCallback, useEffect, useState } from "react"
import { useParams } from "react-router-dom"

import { getCards, reviewCard } from "../services/api"

function StudyCards() {
  const { deck_id: deckId } = useParams()

  const [cards, setCards] = useState([])
  const [showAnswer, setShowAnswer] = useState(false)
  const [loading, setLoading] = useState(true)

  const [streak, setStreak] = useState(0)
  const [level, setLevel] = useState(1)

  const [displayXP, setDisplayXP] = useState(0)
  const [streakAnim, setStreakAnim] = useState(false)
  const [levelAnim, setLevelAnim] = useState(false)
  const [animating, setAnimating] = useState(false)
  const [reviewing, setReviewing] = useState(false)

  const [voices, setVoices] = useState([])

  useEffect(() => {
    async function load() {
      try {
        const data = await getCards(deckId, { dueOnly: true })
        const list = data?.cards || data || []
        setCards(list)
      } catch (err) {
        console.error(err)
        setCards([])
      } finally {
        setLoading(false)
      }
    }

    load()
  }, [deckId])

  useEffect(() => {
    function loadVoices() {
      const availableVoices = speechSynthesis.getVoices()

      if (availableVoices.length > 0) {
        setVoices(availableVoices)
      }
    }

    loadVoices()
    speechSynthesis.onvoiceschanged = loadVoices

    return () => {
      speechSynthesis.cancel()
      speechSynthesis.onvoiceschanged = null
    }
  }, [])

  const speakCard = useCallback((card, slow = false) => {
    if (!window.speechSynthesis || !card) {
      return
    }

    speechSynthesis.cancel()

    const usVoice =
      voices.find(voice => voice.lang === "en-US" && voice.name.includes("Google")) ||
      voices.find(voice => voice.lang === "en-US")

    const buildUtterance = text => {
      const utterance = new SpeechSynthesisUtterance(text)
      utterance.rate = slow ? 0.7 : 1
      utterance.lang = "en-US"

      if (usVoice) {
        utterance.voice = usVoice
      }

      return utterance
    }

    const verb = buildUtterance(card.verb)
    const example = buildUtterance(card.example)

    speechSynthesis.speak(verb)
    verb.onend = () => {
      if (card.example) {
        speechSynthesis.speak(example)
      }
    }
  }, [voices])

  useEffect(() => {
    if (cards.length === 0 || showAnswer) {
      return undefined
    }

    const timeoutId = setTimeout(() => {
      speakCard(cards[0])
    }, 200)

    return () => clearTimeout(timeoutId)
  }, [cards, showAnswer, speakCard])

  async function handleReview(type) {
    if (reviewing) {
      return
    }

    setReviewing(true)
    setAnimating(true)

    try {
      const current = cards[0]

      if (!current) {
        return
      }

      const response = await reviewCard(current.id, type)
      const updatedCard = response?.card
      const newXP = response?.xp || 0
      const newLevel = Math.floor(newXP / 100) + 1

      setDisplayXP(newXP)

      if (newLevel > level) {
        setLevel(newLevel)
        setLevelAnim(true)

        setTimeout(() => {
          setLevelAnim(false)
        }, 500)
      }

      setStreak(response?.streak || 0)
      setStreakAnim(true)

      setTimeout(() => {
        setStreakAnim(false)
      }, 300)

      setTimeout(() => {
        setShowAnswer(false)

        if (type === "again" && updatedCard) {
          setCards(prev => [...prev.slice(1), updatedCard])
        } else {
          setCards(prev => prev.slice(1))
        }

        setAnimating(false)
      }, 250)
    } finally {
      setReviewing(false)
    }
  }

  if (loading) {
    return <div style={styles.page}>Loading...</div>
  }

  if (cards.length === 0) {
    return <div style={styles.page}>All done for today!</div>
  }

  const card = cards[0]
  const total = cards.length + 1
  const progress = ((total - cards.length) / total) * 100

  return (
    <div style={styles.page}>
      <div style={styles.container}>
        <h1 style={styles.title}>Study</h1>

        <div style={styles.progressBar}>
          <div style={{ ...styles.progressFill, width: `${progress}%` }} />
        </div>

        <p style={styles.counter}>
          Remaining: {cards.length}
        </p>

        <div
          style={{
            ...styles.card,
            opacity: animating ? 0 : 1,
            transform: animating ? "translateX(-40px)" : "translateX(0)",
            transition: "all 0.25s ease"
          }}
          onClick={() => setShowAnswer(prev => !prev)}
        >
          {!showAnswer && (
            <div style={styles.front}>
              <h2>{card.verb}</h2>
              <p>{card.example}</p>
            </div>
          )}

          {showAnswer && (
            <div style={styles.back}>
              <h2>{card.translation}</h2>
            </div>
          )}
        </div>

        <div style={styles.buttonsContainer}>
          {!showAnswer && (
            <>
              <div style={styles.audioButtons}>
                <button onClick={() => speakCard(card)} style={styles.listen}>
                  Listen
                </button>

                <button onClick={() => speakCard(card, true)} style={styles.slow}>
                  Slow
                </button>
              </div>

              <button onClick={() => setShowAnswer(true)} style={styles.showBtn}>
                Show Answer
              </button>
            </>
          )}

          {showAnswer && (
            <div style={styles.reviewButtons}>
              <button onClick={() => handleReview("again")} style={styles.again}>Again</button>
              <button onClick={() => handleReview("good")} style={styles.good}>Good</button>
              <button onClick={() => handleReview("easy")} style={styles.easy}>Easy</button>
            </div>
          )}
        </div>

        <div style={styles.stats}>
          <span>XP {displayXP}</span>

          <span
            style={{
              transform: streakAnim ? "scale(1.3)" : "scale(1)",
              transition: "transform 0.3s ease"
            }}
          >
            Streak {streak}
          </span>

          <span
            style={{
              transform: levelAnim ? "scale(1.4)" : "scale(1)",
              transition: "transform 0.3s ease",
              color: "#6366f1"
            }}
          >
            Level {level}
          </span>
        </div>
      </div>
    </div>
  )
}

const styles = {
  page: {
    width: "100%",
    display: "flex",
    justifyContent: "center",
    paddingTop: 40
  },

  container: {
    width: 720,
    display: "flex",
    flexDirection: "column",
    alignItems: "center"
  },

  title: {
    fontSize: 32,
    fontWeight: 700
  },

  counter: {
    color: "#777",
    marginBottom: 20
  },

  progressBar: {
    width: "100%",
    height: 10,
    background: "#eee",
    borderRadius: 10,
    overflow: "hidden",
    marginBottom: 20
  },

  progressFill: {
    height: "100%",
    background: "#22c55e",
    transition: "width 0.4s ease"
  },

  card: {
    width: 640,
    height: 220,
    background: "#fff",
    borderRadius: 20,
    boxShadow: "0 15px 40px rgba(0,0,0,0.08)",
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    padding: 40,
    marginBottom: 30,
    cursor: "pointer"
  },

  front: {
    textAlign: "center"
  },

  back: {
    textAlign: "center",
    fontSize: 28,
    color: "#4f46e5"
  },

  buttonsContainer: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 14
  },

  audioButtons: {
    display: "flex",
    gap: 12
  },

  reviewButtons: {
    display: "flex",
    gap: 12
  },

  listen: {
    background: "#6366f1",
    color: "#fff",
    border: "none",
    padding: "10px 18px",
    borderRadius: 10
  },

  slow: {
    background: "#22c55e",
    color: "#fff",
    border: "none",
    padding: "10px 18px",
    borderRadius: 10
  },

  showBtn: {
    background: "#4f46e5",
    color: "#fff",
    border: "none",
    padding: "14px 34px",
    borderRadius: 12
  },

  again: {
    background: "#ef4444",
    color: "#fff",
    padding: "10px 18px",
    borderRadius: 10,
    border: "none"
  },

  good: {
    background: "#22c55e",
    color: "#fff",
    padding: "10px 18px",
    borderRadius: 10,
    border: "none"
  },

  easy: {
    background: "#3b82f6",
    color: "#fff",
    padding: "10px 18px",
    borderRadius: 10,
    border: "none"
  },

  stats: {
    marginTop: 20,
    display: "flex",
    gap: 30,
    fontWeight: 600
  }
}

export default StudyCards
