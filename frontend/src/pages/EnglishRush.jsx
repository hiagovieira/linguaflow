import { useEffect, useRef, useState } from "react"

import useResponsive from "../hooks/useResponsive"
import { getRushQuestion, getRushStats, submitRushAnswer } from "../services/api"

const SESSION_TARGET = 10

function isValidQuestion(data) {
  return Boolean(data?.card_id && data?.type && data?.question)
}

function MetricChip({ label, value }) {
  return (
    <div style={styles.metricChip}>
      <span style={styles.metricLabel}>{label}</span>
      <strong style={styles.metricValue}>{value}</strong>
    </div>
  )
}

export default function EnglishRush() {
  const { isMobile, isTablet } = useResponsive()
  const [question, setQuestion] = useState(null)
  const [selectedOption, setSelectedOption] = useState("")
  const [typedAnswer, setTypedAnswer] = useState("")
  const [feedback, setFeedback] = useState(null)
  const [loading, setLoading] = useState(true)
  const [transitioning, setTransitioning] = useState(false)
  const [progress, setProgress] = useState(0)
  const [stats, setStats] = useState({
    sessions_today: 0,
    combo: 0,
    correct_today: 0
  })

  const timerRef = useRef(null)

  useEffect(() => {
    async function loadInitialState() {
      try {
        setLoading(true)

        const [questionData, statsData] = await Promise.all([
          getRushQuestion(),
          getRushStats()
        ])

        setQuestion(isValidQuestion(questionData) ? questionData : null)
        setStats({
          sessions_today: Number(statsData?.sessions_today || 0),
          combo: Number(statsData?.combo || 0),
          correct_today: Number(statsData?.correct_today || 0)
        })
      } catch (error) {
        console.error("EnglishRush load error:", error)
        setQuestion(null)
      } finally {
        setLoading(false)
      }
    }

    loadInitialState()

    return () => {
      clearTimeout(timerRef.current)
    }
  }, [])

  async function loadNextQuestion() {
    try {
      const nextQuestion = await getRushQuestion()
      setQuestion(isValidQuestion(nextQuestion) ? nextQuestion : null)
      setSelectedOption("")
      setTypedAnswer("")
      setFeedback(null)
      setTransitioning(false)
    } catch (error) {
      console.error("EnglishRush next question error:", error)
      setQuestion(null)
      setTransitioning(false)
    }
  }

  async function submitAnswer(answerValue) {
    if (!question || feedback || transitioning) {
      return
    }

    const answer = String(answerValue || "").trim()

    if (!answer) {
      return
    }

    setTransitioning(true)

    try {
      const result = await submitRushAnswer({
        card_id: question.card_id,
        question_type: question.type,
        answer
      })

      setFeedback({
        correct: Boolean(result?.correct),
        correct_answer: result?.correct_answer || "",
        label: result?.correct ? "Resposta certa." : "Nao foi dessa vez.",
        accent: result?.correct ? "Acerto rapido" : "Ajuste rapido"
      })

      setStats({
        sessions_today: Number(result?.sessions_today || 0),
        combo: Number(result?.combo || 0),
        correct_today: Number(result?.correct_today || 0)
      })

      setProgress(prev => Math.min(prev + 1, SESSION_TARGET))

      timerRef.current = setTimeout(() => {
        loadNextQuestion()
      }, 900)
    } catch (error) {
      console.error("EnglishRush answer error:", error)
      setFeedback({
        correct: false,
        correct_answer: "",
        label: "Nao foi possivel validar.",
        accent: "Tente novamente"
      })

      timerRef.current = setTimeout(() => {
        loadNextQuestion()
      }, 1200)
    }
  }

  async function handleOptionAnswer(option) {
    setSelectedOption(option)
    await submitAnswer(option)
  }

  async function handleTextAnswer() {
    await submitAnswer(typedAnswer)
  }

  if (loading) {
    return (
      <div style={styles.page}>
        <div style={styles.loadingCard}>Carregando English Rush...</div>
      </div>
    )
  }

  if (!question) {
    return (
      <div style={styles.page}>
        <div style={styles.emptyCard}>
          <span style={styles.eyebrow}>English Rush</span>
          <h1 style={styles.title}>Modo rapido pronto para uso</h1>
          <p style={styles.emptyText}>
            Adicione cards ao seu deck para iniciar as rodadas.
          </p>
        </div>
      </div>
    )
  }

  const progressPercent = Math.min((progress / SESSION_TARGET) * 100, 100)
  const isChoiceQuestion = Array.isArray(question.options) && question.options.length > 0

  return (
    <div style={styles.page}>
      <div
        style={{
          ...styles.shell,
          ...(isTablet ? styles.shellTablet : {}),
          ...(isMobile ? styles.shellMobile : {})
        }}
      >
        <section style={styles.headerCard}>
          <div style={styles.headerMain}>
            <div>
              <span style={styles.eyebrow}>English Rush</span>
              <h1 style={styles.title}>Resposta rapida, sem distracao.</h1>
              <p style={styles.subtitle}>
                Uma pergunta por vez. Feedback na hora. Proxima rodada logo em seguida.
              </p>
            </div>

            <div
              style={{
                ...styles.metricsRow,
                ...(isMobile ? styles.metricsRowMobile : {})
              }}
            >
              <MetricChip label="Hoje" value={stats.sessions_today} />
              <MetricChip label="Combo" value={stats.combo} />
              <MetricChip label="Acertos" value={stats.correct_today} />
            </div>
          </div>

          <div style={styles.progressSection}>
            <div style={styles.progressRow}>
              <span style={styles.progressLabel}>Rodada {progress + 1}</span>
              <span style={styles.progressValue}>{progress}/{SESSION_TARGET}</span>
            </div>

            <div style={styles.progressTrack}>
              <div style={{ ...styles.progressFill, width: `${progressPercent}%` }} />
            </div>
          </div>
        </section>

        <section style={styles.gameCard}>
          <div style={styles.questionCard}>
            <span style={styles.questionPrompt}>{question.prompt || "Pergunta"}</span>
            <h2 style={styles.questionText}>{question.question}</h2>
            {question.hint && <p style={styles.questionHint}>{question.hint}</p>}
          </div>

          {isChoiceQuestion ? (
            <div
              style={{
                ...styles.optionsGrid,
                ...(isMobile ? styles.optionsGridMobile : {})
              }}
            >
              {question.options.map(option => {
                const isSelected = selectedOption === option
                const isCorrectOption = feedback?.correct_answer === option
                const showCorrect = Boolean(feedback) && isCorrectOption
                const showWrong = Boolean(feedback) && isSelected && !feedback.correct

                return (
                  <button
                    key={option}
                    onClick={() => handleOptionAnswer(option)}
                    disabled={Boolean(feedback) || transitioning}
                    style={{
                      ...styles.optionButton,
                      ...(showCorrect ? styles.optionCorrect : {}),
                      ...(showWrong ? styles.optionWrong : {})
                    }}
                  >
                    {option}
                  </button>
                )
              })}
            </div>
          ) : (
            <div
              style={{
                ...styles.inputSection,
                ...(isMobile ? styles.inputSectionMobile : {})
              }}
            >
              <input
                value={typedAnswer}
                onChange={event => setTypedAnswer(event.target.value)}
                onKeyDown={event => {
                  if (event.key === "Enter") {
                    handleTextAnswer()
                  }
                }}
                placeholder={question.placeholder || "Digite a resposta"}
                disabled={Boolean(feedback) || transitioning}
                style={styles.answerInput}
              />

              <button
                onClick={handleTextAnswer}
                disabled={Boolean(feedback) || transitioning || !typedAnswer.trim()}
                style={styles.submitButton}
              >
                Enviar
              </button>
            </div>
          )}

          <div
            style={{
              ...styles.feedbackBar,
              ...(feedback?.correct ? styles.feedbackCorrect : {}),
              ...(feedback && !feedback.correct ? styles.feedbackWrong : {})
            }}
          >
            <span style={styles.feedbackAccent}>
              {feedback ? feedback.accent : "Foco no proximo passo"}
            </span>
            <strong style={styles.feedbackTitle}>
              {feedback
                ? feedback.label
                : isChoiceQuestion
                  ? "Escolha uma opcao para continuar."
                  : "Digite e confirme sua resposta."}
            </strong>
            {feedback && !feedback.correct && feedback.correct_answer && (
              <span style={styles.feedbackText}>
                Resposta certa: {feedback.correct_answer}
              </span>
            )}
            {feedback && (
              <span style={styles.feedbackText}>Proxima pergunta em instantes...</span>
            )}
          </div>
        </section>
      </div>
    </div>
  )
}

const styles = {
  page: {
    width: "100%",
    minHeight: "100%"
  },

  shell: {
    display: "flex",
    flexDirection: "column",
    gap: 18,
    margin: "0 auto",
    maxWidth: 980
  },

  shellTablet: {
    maxWidth: "100%"
  },

  shellMobile: {
    gap: 14
  },

  headerCard: {
    background: "linear-gradient(135deg, #f8fbff 0%, #eef4ff 100%)",
    border: "1px solid rgba(148,163,184,0.16)",
    borderRadius: 24,
    boxShadow: "0 18px 38px rgba(15,23,42,0.08)",
    display: "flex",
    flexDirection: "column",
    gap: 18,
    padding: 24
  },

  headerMain: {
    alignItems: "flex-start",
    display: "flex",
    flexDirection: "column",
    gap: 18
  },

  eyebrow: {
    color: "#2563eb",
    display: "inline-flex",
    fontSize: 11,
    fontWeight: 800,
    letterSpacing: "0.12em",
    textTransform: "uppercase"
  },

  title: {
    color: "#0f172a",
    fontSize: 34,
    lineHeight: 1.06,
    margin: "10px 0 8px"
  },

  subtitle: {
    color: "#64748b",
    fontSize: 15,
    lineHeight: 1.6,
    margin: 0,
    maxWidth: 620
  },

  metricsRow: {
    display: "grid",
    gap: 12,
    gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
    width: "100%"
  },

  metricsRowMobile: {
    gridTemplateColumns: "1fr"
  },

  metricChip: {
    background: "#ffffff",
    border: "1px solid rgba(148,163,184,0.16)",
    borderRadius: 18,
    display: "flex",
    flexDirection: "column",
    gap: 4,
    minWidth: 0,
    padding: "14px 16px"
  },

  metricLabel: {
    color: "#64748b",
    fontSize: 11,
    fontWeight: 800,
    letterSpacing: "0.08em",
    textTransform: "uppercase"
  },

  metricValue: {
    color: "#0f172a",
    fontSize: 26,
    lineHeight: 1
  },

  progressSection: {
    display: "flex",
    flexDirection: "column",
    gap: 10
  },

  progressRow: {
    alignItems: "center",
    color: "#334155",
    display: "flex",
    fontSize: 14,
    fontWeight: 700,
    justifyContent: "space-between",
    gap: 12
  },

  progressLabel: {
    color: "#2563eb"
  },

  progressValue: {
    color: "#0f172a"
  },

  progressTrack: {
    background: "#dbeafe",
    borderRadius: 999,
    height: 10,
    overflow: "hidden"
  },

  progressFill: {
    background: "linear-gradient(90deg, #2563eb 0%, #0ea5e9 100%)",
    height: "100%",
    transition: "width 0.25s ease"
  },

  gameCard: {
    background: "#ffffff",
    borderRadius: 24,
    boxShadow: "0 18px 38px rgba(15,23,42,0.08)",
    display: "flex",
    flexDirection: "column",
    gap: 18,
    padding: 24
  },

  questionCard: {
    background: "linear-gradient(180deg, #f9fbff 0%, #eef5ff 100%)",
    border: "1px solid rgba(148,163,184,0.14)",
    borderRadius: 22,
    padding: "28px 22px",
    textAlign: "center"
  },

  questionPrompt: {
    color: "#475569",
    display: "block",
    fontSize: 12,
    fontWeight: 800,
    letterSpacing: "0.1em",
    textTransform: "uppercase"
  },

  questionText: {
    color: "#0f172a",
    fontSize: 44,
    lineHeight: 1.08,
    margin: "14px 0 10px"
  },

  questionHint: {
    color: "#64748b",
    fontSize: 16,
    lineHeight: 1.55,
    margin: 0
  },

  optionsGrid: {
    display: "grid",
    gap: 14,
    gridTemplateColumns: "repeat(2, minmax(0, 1fr))"
  },

  optionsGridMobile: {
    gridTemplateColumns: "1fr"
  },

  optionButton: {
    background: "#f8fafc",
    border: "1px solid rgba(148,163,184,0.22)",
    borderRadius: 18,
    color: "#0f172a",
    cursor: "pointer",
    fontSize: 18,
    fontWeight: 700,
    minHeight: 76,
    padding: 18,
    textAlign: "center",
    transition: "border-color 0.15s ease, box-shadow 0.15s ease, transform 0.15s ease"
  },

  optionCorrect: {
    background: "#dcfce7",
    borderColor: "#22c55e",
    boxShadow: "0 16px 28px rgba(34,197,94,0.12)"
  },

  optionWrong: {
    background: "#fee2e2",
    borderColor: "#ef4444",
    boxShadow: "0 16px 28px rgba(239,68,68,0.1)"
  },

  inputSection: {
    display: "flex",
    gap: 12
  },

  inputSectionMobile: {
    flexDirection: "column"
  },

  answerInput: {
    background: "#f8fafc",
    border: "1px solid rgba(148,163,184,0.24)",
    borderRadius: 18,
    color: "#0f172a",
    flex: 1,
    fontSize: 18,
    minHeight: 58,
    padding: "0 18px"
  },

  submitButton: {
    background: "linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)",
    border: "none",
    borderRadius: 18,
    color: "#ffffff",
    cursor: "pointer",
    fontSize: 16,
    fontWeight: 800,
    minWidth: 132,
    padding: "0 20px"
  },

  feedbackBar: {
    alignItems: "flex-start",
    background: "#f8fafc",
    borderRadius: 18,
    display: "flex",
    flexDirection: "column",
    gap: 6,
    minHeight: 84,
    justifyContent: "center",
    padding: "16px 18px"
  },

  feedbackCorrect: {
    background: "#dcfce7",
    color: "#166534"
  },

  feedbackWrong: {
    background: "#fee2e2",
    color: "#991b1b"
  },

  feedbackAccent: {
    fontSize: 11,
    fontWeight: 800,
    letterSpacing: "0.08em",
    textTransform: "uppercase"
  },

  feedbackTitle: {
    color: "inherit",
    fontSize: 20,
    lineHeight: 1.2
  },

  feedbackText: {
    color: "inherit",
    fontSize: 14,
    lineHeight: 1.45,
    opacity: 0.84
  },

  loadingCard: {
    background: "#ffffff",
    borderRadius: 18,
    boxShadow: "0 18px 38px rgba(15,23,42,0.08)",
    color: "#0f172a",
    fontSize: 18,
    fontWeight: 700,
    padding: 24
  },

  emptyCard: {
    background: "#ffffff",
    borderRadius: 24,
    boxShadow: "0 18px 38px rgba(15,23,42,0.08)",
    padding: 28
  },

  emptyText: {
    color: "#64748b",
    fontSize: 15,
    lineHeight: 1.6,
    margin: 0
  }
}
