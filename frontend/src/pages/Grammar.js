import { useEffect, useMemo, useRef, useState } from "react"
import jsPDF from "jspdf"

import {
  getGrammarExercises,
  loadGrammarProgress,
  saveGrammarProgress
} from "../services/api"
import useResponsive from "../hooks/useResponsive"

const STORAGE_KEY = "grammar-progress-pro"

function normalize(text) {
  return (
    text
      ?.trim()
      ?.toLowerCase()
      ?.replace(/\s+/g, " ")
      ?.replace(/[´`’]/g, "'") || ""
  )
}

function getStudyImagePath(unitId) {
  return `/grammar/unit-${unitId}-study.png`
}

function readStoredState() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}")
  } catch {
    return {}
  }
}

function writeStoredState(data) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
}

function parseStoredAnswers(value) {
  if (!value) {
    return {}
  }

  if (typeof value === "object") {
    return value
  }

  try {
    return JSON.parse(value)
  } catch {
    return {}
  }
}

const grammarData = [
  {
    section: "PRESENT",
    units: Array.from({ length: 34 }, (_, index) => ({
      id: index + 1,
      title: `Unit ${index + 1}`,
      subtitle: `Unit ${index + 1}`
    }))
  }
]

export default function Grammar() {
  const { isMobile, isTablet } = useResponsive()
  const storedState = readStoredState()

  const [selectedUnitId, setSelectedUnitId] = useState(storedState.selectedUnitId || 1)
  const [mode, setMode] = useState(storedState.mode || "study")
  const [history, setHistory] = useState([])
  const [animating, setAnimating] = useState(false)

  const [answers, setAnswers] = useState({})
  const [checked, setChecked] = useState(false)
  const [exerciseData, setExerciseData] = useState({})
  const [groupIndex, setGroupIndex] = useState(0)
  const [score, setScore] = useState(0)
  const [progress, setProgress] = useState(storedState.progress || {})

  const [xp, setXp] = useState(storedState.xp || 0)
  const [level, setLevel] = useState(storedState.level || 1)
  const [lives, setLives] = useState(3)
  const [mistakes, setMistakes] = useState({})
  const [streak, setStreak] = useState(0)
  const [xpPopup, setXpPopup] = useState(null)
  const [muted, setMuted] = useState(false)

  const [zoomOpen, setZoomOpen] = useState(false)
  const [scale, setScale] = useState(1)
  const [position, setPosition] = useState({ x: 0, y: 0 })

  const sounds = useRef({
    correct: new Audio(`${process.env.PUBLIC_URL}/sounds/correct.mp3`),
    wrong: new Audio(`${process.env.PUBLIC_URL}/sounds/wrong.mp3`),
    win: new Audio(`${process.env.PUBLIC_URL}/sounds/win.mp3`),
    combo: new Audio(`${process.env.PUBLIC_URL}/sounds/combo.mp3`)
  })
  const audioCtx = useRef(null)
  const dragging = useRef(false)
  const last = useRef({ x: 0, y: 0 })
  const xpTimeoutRef = useRef(null)
  const readyUnitRef = useRef(null)

  useEffect(() => {
    function unlockAudio() {
      if (!audioCtx.current) {
        audioCtx.current = new (window.AudioContext || window.webkitAudioContext)()
      }
    }

    document.addEventListener("click", unlockAudio, { once: true })

    return () => {
      document.removeEventListener("click", unlockAudio)
    }
  }, [])

  useEffect(() => {
    Object.values(sounds.current).forEach(audio => {
      audio.load()
    })
  }, [])

  useEffect(() => {
    async function loadExercises() {
      try {
        const data = await getGrammarExercises()
        setExerciseData(data || {})
      } catch (err) {
        console.error(err)
        setExerciseData({})
      }
    }

    loadExercises()
  }, [])

  useEffect(() => {
    readyUnitRef.current = null

    async function loadUnitProgress() {
      const savedState = readStoredState()
      const localGroupIndex = savedState.selectedUnitId === selectedUnitId ? savedState.groupIndex || 0 : 0
      const localAnswers = savedState.selectedUnitId === selectedUnitId ? savedState.answers || {} : {}

      try {
        const data = await loadGrammarProgress(selectedUnitId)

        if (data && data.current_index !== undefined) {
          setGroupIndex(data.current_index || 0)
          setAnswers(parseStoredAnswers(data.answers))
          setChecked(false)
          setMistakes({})
          readyUnitRef.current = selectedUnitId
          return
        }
      } catch (err) {
        console.error(err)
      }

      setGroupIndex(localGroupIndex)
      setAnswers(localAnswers)
      setChecked(false)
      setMistakes({})
      readyUnitRef.current = selectedUnitId
    }

    loadUnitProgress()
  }, [selectedUnitId])

  useEffect(() => {
    if (readyUnitRef.current !== selectedUnitId) {
      return
    }

    setProgress(prev => {
      const current = prev[selectedUnitId] || {}

      if (current.groupIndex === groupIndex) {
        return prev
      }

      return {
        ...prev,
        [selectedUnitId]: {
          ...current,
          groupIndex
        }
      }
    })
  }, [groupIndex, selectedUnitId])

  useEffect(() => {
    if (readyUnitRef.current !== selectedUnitId) {
      return
    }

    writeStoredState({
      selectedUnitId,
      groupIndex,
      answers,
      xp,
      level,
      mode,
      progress
    })
  }, [answers, groupIndex, level, mode, progress, selectedUnitId, xp])

  const allUnits = useMemo(() => grammarData.flatMap(section => section.units), [])
  const selectedUnit = allUnits.find(unit => unit.id === selectedUnitId) || allUnits[0]
  const unitExercises = useMemo(() => {
    if (!selectedUnit) {
      return { groups: [] }
    }

    return exerciseData?.[selectedUnit.id]?.groups
      ? exerciseData[selectedUnit.id]
      : exerciseData[String(selectedUnit.id)] || { groups: [] }
  }, [exerciseData, selectedUnit])
  const currentGroup = unitExercises?.groups?.[groupIndex]
  const studyImagePath = selectedUnit ? getStudyImagePath(selectedUnit.id) : ""

  const computedScore = useMemo(() => {
    if (!currentGroup) {
      return 0
    }

    let correct = 0

    currentGroup.questions.forEach(question => {
      if (normalize(answers[question.id]) === normalize(question.answer)) {
        correct += 1
      }
    })

    return Math.round((correct / currentGroup.questions.length) * 100)
  }, [answers, currentGroup])

  useEffect(() => {
    setScore(computedScore)
  }, [computedScore])

  function playSound(type) {
    if (muted) {
      return
    }

    const audio = sounds.current[type]

    if (!audio) {
      return
    }

    try {
      audio.pause()
      audio.currentTime = 0
      audio.play().catch(() => {})
    } catch {
      return
    }
  }

  function handleWheel(event) {
    event.preventDefault()
    setScale(prev => Math.min(Math.max(prev + (event.deltaY < 0 ? 0.2 : -0.2), 1), 5))
  }

  function handleMouseDown(event) {
    dragging.current = true
    last.current = { x: event.clientX, y: event.clientY }
  }

  function handleMouseMove(event) {
    if (!dragging.current) {
      return
    }

    const dx = event.clientX - last.current.x
    const dy = event.clientY - last.current.y

    setPosition(prev => ({
      x: prev.x + dx,
      y: prev.y + dy
    }))

    last.current = { x: event.clientX, y: event.clientY }
  }

  function handleMouseUp() {
    dragging.current = false
  }

  function generatePDF() {
    const doc = new jsPDF()
    const unit = exerciseData[String(selectedUnitId)] || exerciseData[selectedUnitId]
    let y = 10

    doc.setFontSize(18)
    doc.text("LinguaFlow", 10, y)

    y += 8
    doc.setFontSize(14)
    doc.text(`Unit ${selectedUnitId}`, 10, y)

    y += 8
    doc.setFontSize(12)
    doc.text("Complete Report", 10, y)

    y += 10

    if (!unit || !unit.groups) {
      doc.text("No data found", 10, y)
      doc.save(`LinguaFlow-Unit-${selectedUnitId}.pdf`)
      return
    }

    unit.groups.forEach((group, groupKey) => {
      if (y > 270) {
        doc.addPage()
        y = 10
      }

      doc.setFontSize(12)
      doc.text(`Group ${groupKey + 1}`, 10, y)
      y += 8

      group.questions.forEach((question, index) => {
        const userAnswer = answers[question.id] || ""
        const correctAnswer = question.answer
        const isCorrect = normalize(userAnswer) === normalize(correctAnswer)

        if (y > 270) {
          doc.addPage()
          y = 10
        }

        doc.setFontSize(10)
        doc.text(`${index + 1}. ${question.prompt}`, 10, y)
        y += 5

        doc.text(`Your: ${userAnswer}`, 10, y)
        y += 5

        doc.text(`Correct: ${correctAnswer}`, 10, y)
        y += 5

        doc.setTextColor(isCorrect ? 0 : 255, isCorrect ? 150 : 0, 0)
        doc.text(isCorrect ? "Correct" : "Wrong", 10, y)
        doc.setTextColor(0, 0, 0)

        y += 8
      })

      y += 4
    })

    doc.save(`LinguaFlow-Unit-${selectedUnitId}.pdf`)
  }

  async function persistGrammarState(updatedAnswers, finalScore = null) {
    try {
      await saveGrammarProgress({
        activity_id: selectedUnitId,
        current_index: groupIndex,
        answers: updatedAnswers,
        ...(finalScore !== null ? { score: finalScore } : {})
      })
    } catch (err) {
      console.error("GRAMMAR SAVE ERROR:", err)
    }
  }

  async function handleChange(id, value) {
    const updated = { ...answers, [id]: value }
    const question = currentGroup?.questions?.find(item => item.id === id)

    setAnswers(updated)

    if (question) {
      const isCorrect = normalize(value) === normalize(question.answer)
      const wasCorrectBefore = normalize(answers[id]) === normalize(question.answer)
      const alreadyWrong = mistakes[id]

      if (value.trim()) {
        if (!wasCorrectBefore && isCorrect) {
          setStreak(prev => {
            const nextStreak = prev + 1
            playSound(nextStreak >= 5 ? "combo" : "correct")
            return nextStreak
          })
        }

        if (wasCorrectBefore && !isCorrect) {
          setStreak(0)
          playSound("wrong")
        }
      }

      if (!isCorrect && value.trim() && !alreadyWrong) {
        setMistakes(prev => ({ ...prev, [id]: true }))
      }
    }

    await persistGrammarState(updated)
  }

  function markUnitCompleted() {
    setProgress(prev => ({
      ...prev,
      [selectedUnitId]: {
        ...prev[selectedUnitId],
        completed: true,
        groupIndex
      }
    }))
  }

  function changeUnit(unitId) {
    readyUnitRef.current = null
    setSelectedUnitId(unitId)
    setChecked(false)
    setMistakes({})
    setScore(0)
    setLives(3)
  }

  async function checkAnswers() {
    if (!currentGroup) {
      return
    }

    setChecked(true)

    const totalQuestions = currentGroup.questions.length
    const correctAnswers = currentGroup.questions.filter(question =>
      normalize(answers[question.id]) === normalize(question.answer)
    ).length

    const finalScore = Math.round((correctAnswers / totalQuestions) * 100)
    const earnedXP = Math.round(finalScore / 5)

    setScore(finalScore)

    if (finalScore < 70) {
      setLives(prev => Math.max(prev - 1, 0))
    } else if (finalScore === 100) {
      setLives(prev => Math.min(prev + 1, 5))
      playSound("win")
    }

    const nextXp = xp + earnedXP
    const nextLevel = Math.floor(nextXp / 100) + 1

    setXp(nextXp)
    setLevel(nextLevel)
    setXpPopup(`+${earnedXP} XP`)

    clearTimeout(xpTimeoutRef.current)
    xpTimeoutRef.current = setTimeout(() => {
      setXpPopup(null)
    }, 1000)

    await persistGrammarState(answers, finalScore)

    if (finalScore === 100) {
      setTimeout(() => {
        nextGroup()
      }, 800)
    }
  }

  function prevGroup() {
    if (history.length > 0) {
      const lastEntry = history[history.length - 1]

      readyUnitRef.current = null
      setSelectedUnitId(lastEntry.unitId)
      setGroupIndex(lastEntry.groupIndex)
      setAnswers(lastEntry.answers)
      setHistory(prev => prev.slice(0, -1))
      setChecked(false)
      setMistakes({})
      readyUnitRef.current = lastEntry.unitId
      return
    }

    const previousIndex = groupIndex - 1

    if (previousIndex < 0) {
      const previousUnitId = selectedUnitId - 1

      if (previousUnitId < 1) {
        return
      }

      changeUnit(previousUnitId)
      return
    }

    setAnimating(true)

    setTimeout(() => {
      setGroupIndex(previousIndex)
      setChecked(false)
      setScore(0)
      setAnimating(false)
    }, 200)
  }

  function nextGroup() {
    if (lives <= 0 && score < 70) {
      alert("Sem vidas! Tente novamente.")
      return
    }

    const nextIndex = groupIndex + 1
    const nextHistory = [
      ...history,
      {
        unitId: selectedUnitId,
        groupIndex,
        answers: JSON.parse(JSON.stringify(answers))
      }
    ]

    setHistory(nextHistory)

    if (!unitExercises?.groups?.[nextIndex]) {
      generatePDF()
      markUnitCompleted()

      const nextUnitId = selectedUnitId + 1

      if (!grammarData[0].units.find(unit => unit.id === nextUnitId)) {
        alert("Voce terminou tudo.")
        return
      }

      setAnswers({})
      setMistakes({})
      setChecked(false)
      changeUnit(nextUnitId)
      return
    }

    setAnimating(true)

    setTimeout(() => {
      setGroupIndex(nextIndex)
      setAnswers({})
      setMistakes({})
      setChecked(false)
      setScore(0)
      setAnimating(false)
    }, 200)
  }

  const total = currentGroup?.questions?.length || 0
  const correctAnswers = currentGroup?.questions?.filter(question =>
    normalize(answers[question.id]) === normalize(question.answer)
  ).length || 0
  const progressPercent = total ? Math.round((correctAnswers / total) * 100) : 0

  if (!exerciseData || Object.keys(exerciseData).length === 0) {
    return <div style={styles.loading}>Loading exercises...</div>
  }

  return (
    <div
      style={{
        ...styles.page,
        ...(!isMobile ? styles.pageDesktop : {})
      }}
    >
      <div style={styles.pageGlow} />

      <div
        style={{
          ...styles.layout,
          ...(isTablet ? styles.layoutCompact : {})
        }}
      >
        <aside
          style={{
            ...styles.sidebar,
            ...(!isTablet ? styles.sidebarPinned : {}),
            ...(isTablet ? styles.sidebarCompact : {})
          }}
        >
          <div style={styles.sidebarHeader}>
            <span style={styles.sidebarEyebrow}>Grammar Lab</span>
            <h2 style={styles.sidebarTitle}>Unidades</h2>
            <p style={styles.sidebarText}>
              Navegue pelas unidades e acompanhe seu desbloqueio passo a passo.
            </p>
          </div>

          <div style={styles.sidebarStats}>
            <div style={styles.sidebarStatCard}>
              <span style={styles.sidebarStatLabel}>Nivel</span>
              <strong style={styles.sidebarStatValue}>{level}</strong>
            </div>

            <div style={styles.sidebarStatCard}>
              <span style={styles.sidebarStatLabel}>XP</span>
              <strong style={styles.sidebarStatValue}>{xp}</strong>
            </div>
          </div>

          <div className="custom-scroll" style={styles.unitList}>
            {allUnits.map(unit => {
              const unitProgress = progress?.[unit.id]?.groupIndex || 0
              const isLocked = unit.id !== 1 && !progress?.[unit.id - 1]?.completed
              const isSelected = unit.id === selectedUnit.id

              return (
                <button
                  key={unit.id}
                  onClick={() => {
                    if (!isLocked) {
                      changeUnit(unit.id)
                    }
                  }}
                  style={{
                    ...styles.unitButton,
                    ...(isSelected ? styles.unitActive : {}),
                    ...(isLocked ? styles.unitLocked : {})
                  }}
                >
                  <div style={styles.unitMeta}>
                    <span style={styles.unitSubtitle}>{unit.subtitle}</span>
                    <strong style={styles.unitTitle}>{unit.title}</strong>
                  </div>

                  <span
                    style={{
                      ...styles.unitBadge,
                      ...(isSelected ? styles.unitBadgeActive : {}),
                      ...(isLocked ? styles.unitBadgeLocked : {})
                    }}
                  >
                    {isLocked ? "Lock" : unitProgress + 1}
                  </span>
                </button>
              )
            })}
          </div>
        </aside>

        <main style={styles.main}>
          <div style={styles.card}>
            {xpPopup && <div style={styles.xpPopup}>{xpPopup}</div>}

            <div
              style={{
                ...styles.header,
                ...(isMobile ? styles.headerMobile : {})
              }}
            >
              <div style={styles.headerContent}>
                <span style={styles.cardEyebrow}>Unit {selectedUnit.id}</span>
                <h1 style={styles.cardTitle}>{selectedUnit.title}</h1>
                <p style={styles.cardSubtitle}>
                  {mode === "study"
                    ? "Revise a explicacao visual e abra a imagem para ampliar quando precisar."
                    : "Responda o grupo atual, acompanhe seu score e avance quando terminar."}
                </p>
              </div>

              <div
                style={{
                  ...styles.headerActions,
                  ...(isMobile ? styles.headerActionsMobile : {})
                }}
              >
                <div style={styles.modeSwitch}>
                  <button
                    onClick={() => setMode("study")}
                    style={{
                      ...styles.tab,
                      ...(mode === "study" ? styles.tabActive : {})
                    }}
                  >
                    Study
                  </button>

                  <button
                    onClick={() => setMode("exercise")}
                    style={{
                      ...styles.tab,
                      ...(mode === "exercise" ? styles.tabActive : {})
                    }}
                  >
                    Exercise
                  </button>
                </div>

                <div
                  style={{
                    ...styles.stats,
                    ...(isMobile ? styles.statsMobile : {})
                  }}
                >
                  <span style={styles.statPill}>Lv {level}</span>
                  <span style={styles.statPill}>{xp} XP</span>
                  <span style={styles.statPill}>Streak {streak}</span>
                  <span style={styles.statPill}>Lives {lives}</span>
                  <button
                    onClick={() => setMuted(prev => !prev)}
                    style={styles.muteButton}
                  >
                    {muted ? "Muted" : "Sound"}
                  </button>
                </div>
              </div>
            </div>

            <div style={styles.contentScroll} className="custom-scroll">
              {mode === "study" && (
                <div style={styles.studyPanel}>
                  <div style={styles.studyInfo}>
                    <div style={styles.studyInfoCard}>
                      <span style={styles.studyInfoLabel}>Modo estudo</span>
                      <strong style={styles.studyInfoTitle}>Material visual da unidade</strong>
                      <p style={styles.studyInfoText}>
                        Clique na imagem para ampliar, arraste no zoom e use a roda do mouse para aproximar.
                      </p>
                    </div>
                  </div>

                  <div style={styles.studyImageFrame}>
                    <img
                      src={studyImagePath}
                      alt={`Unit ${selectedUnit.id}`}
                      style={styles.studyImage}
                      onClick={() => {
                        setScale(1)
                        setPosition({ x: 0, y: 0 })
                        setZoomOpen(true)
                      }}
                    />
                  </div>
                </div>
              )}

              {mode === "exercise" && currentGroup && (
                <div style={styles.exercisePanel}>
                  <div
                    style={{
                      ...styles.exerciseHero,
                      ...(isMobile ? styles.exerciseHeroMobile : {})
                    }}
                  >
                    <div>
                      <span style={styles.cardEyebrow}>Grupo {groupIndex + 1}</span>
                      <h2 style={styles.exerciseTitle}>{currentGroup.title}</h2>
                    </div>

                    <div style={styles.exerciseScoreCard}>
                      <span style={styles.exerciseScoreLabel}>Score</span>
                      <strong style={styles.exerciseScoreValue}>{score}%</strong>
                    </div>
                  </div>

                  <div style={styles.progressSection}>
                    <div style={styles.progressLabels}>
                      <span>{correctAnswers} de {total} corretas</span>
                      <span>{progressPercent}% concluido</span>
                    </div>

                    <div style={styles.progressBar}>
                      <div
                        style={{
                          ...styles.progressFill,
                          width: `${progressPercent}%`
                        }}
                      />
                    </div>

                    {checked && (
                      <p
                        style={{
                          ...styles.feedbackText,
                          color: score === 100 ? "#15803d" : "#dc2626"
                        }}
                      >
                        {score === 100 ? "Perfect!" : "Try again"}
                      </p>
                    )}
                  </div>

                  <div
                    style={{
                      ...styles.exerciseWrapper,
                      opacity: animating ? 0 : 1,
                      transform: animating ? "translateX(20px)" : "translateX(0)",
                      transition: "all 0.2s ease"
                    }}
                  >
                    {currentGroup.questions.map((question, index) => {
                      const value = answers[question.id] || ""
                      const correct = normalize(value) === normalize(question.answer)
                      const isTouched = value.trim().length > 0

                      return (
                        <div key={question.id} style={styles.question}>
                          <div style={styles.questionHeader}>
                            <span style={styles.questionNumber}>{index + 1}</span>
                            <p style={styles.questionPrompt}>{question.prompt}</p>
                          </div>

                          <input
                            value={value}
                            onChange={event => handleChange(question.id, event.target.value)}
                            style={{
                              ...styles.input,
                              ...(isTouched ? (correct ? styles.correct : styles.wrong) : {}),
                              transform: correct ? "scale(1.01)" : "scale(1)",
                              transition: "all 0.15s ease"
                            }}
                          />
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>

            {mode === "exercise" && (
              <div
                style={{
                  ...styles.bottom,
                  ...(isMobile ? styles.bottomMobile : {})
                }}
              >
                <button
                  onClick={prevGroup}
                  style={styles.secondary}
                  disabled={selectedUnitId === 1 && groupIndex === 0 && history.length === 0}
                >
                  Back
                </button>

                <button
                  onClick={() => {
                    if (!checked) {
                      checkAnswers()
                    }
                  }}
                  style={styles.primary}
                >
                  Check
                </button>

                <button onClick={nextGroup} style={styles.ghostButton} disabled={!checked}>
                  Next
                </button>

                <button onClick={generatePDF} style={styles.ghostButton}>
                  PDF
                </button>
              </div>
            )}
          </div>
        </main>
      </div>

      {zoomOpen && (
        <div style={styles.zoomOverlay}>
          <button style={styles.close} onClick={() => setZoomOpen(false)}>
            Close
          </button>

          <img
            src={studyImagePath}
            alt={`Unit ${selectedUnit.id}`}
            onWheel={handleWheel}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onMouseLeave={handleMouseUp}
            style={{
              ...styles.zoomImage,
              transform: `translate(${position.x}px, ${position.y}px) scale(${scale})`
            }}
          />
        </div>
      )}
    </div>
  )
}

const styles = {
  loading: {
    color: "#334155",
    padding: 40
  },

  xpPopup: {
    position: "absolute",
    top: 20,
    right: 24,
    background: "#ecfdf5",
    border: "1px solid rgba(34,197,94,0.22)",
    borderRadius: 999,
    color: "#15803d",
    fontSize: 14,
    fontWeight: 800,
    padding: "8px 12px",
    pointerEvents: "none"
  },

  unitLocked: {
    opacity: 0.55,
    cursor: "not-allowed"
  },

  modeSwitch: {
    display: "flex",
    gap: 6,
    background: "#eff6ff",
    padding: 4,
    borderRadius: 999,
    width: "fit-content"
  },

  tab: {
    border: "1px solid transparent",
    padding: "10px 18px",
    borderRadius: 999,
    background: "transparent",
    color: "#374151",
    cursor: "pointer",
    transition: "all 0.2s ease"
  },

  tabActive: {
    background: "linear-gradient(135deg, #2563eb 0%, #0ea5e9 100%)",
    color: "#fff",
    boxShadow: "0 10px 22px rgba(37,99,235,0.2)"
  },

  page: {
    background: "linear-gradient(180deg, #f8fbff 0%, #eef4ff 100%)",
    height: "100%",
    minHeight: 0,
    boxSizing: "border-box",
    overflow: "hidden",
    position: "relative"
  },

  pageDesktop: {
    height: "calc(100dvh - 40px)"
  },

  pageGlow: {
    position: "absolute",
    top: -120,
    right: -120,
    width: 360,
    height: 360,
    borderRadius: "50%",
    background: "radial-gradient(circle, rgba(37,99,235,0.16) 0%, rgba(37,99,235,0) 72%)",
    pointerEvents: "none"
  },

  layout: {
    alignItems: "start",
    display: "grid",
    gap: 16,
    gridTemplateColumns: "280px minmax(0, 1fr)",
    height: "100%",
    minHeight: 0,
    padding: 16,
    boxSizing: "border-box"
  },

  layoutCompact: {
    gridTemplateColumns: "1fr",
    height: "100%",
    minHeight: 0,
    padding: 14,
    boxSizing: "border-box"
  },

  sidebar: {
    background: "linear-gradient(180deg, rgba(255,255,255,0.98) 0%, rgba(248,250,252,0.96) 100%)",
    border: "1px solid rgba(148,163,184,0.16)",
    borderRadius: 24,
    boxShadow: "0 18px 34px rgba(15,23,42,0.06)",
    display: "flex",
    flexDirection: "column",
    height: "100%",
    maxHeight: "100%",
    minHeight: 0,
    boxSizing: "border-box",
    overflow: "hidden",
    padding: 16
  },

  sidebarPinned: {
    position: "sticky",
    top: 0,
    alignSelf: "stretch"
  },

  sidebarCompact: {
    position: "relative",
    maxHeight: "unset"
  },

  sidebarHeader: {
    marginBottom: 14
  },

  sidebarEyebrow: {
    color: "#2563eb",
    display: "block",
    fontSize: 11,
    fontWeight: 800,
    letterSpacing: "0.08em",
    textTransform: "uppercase"
  },

  sidebarTitle: {
    color: "#0f172a",
    fontSize: 22,
    margin: "6px 0 4px"
  },

  sidebarText: {
    color: "#64748b",
    fontSize: 12,
    lineHeight: 1.45,
    margin: 0
  },

  sidebarStats: {
    display: "grid",
    gap: 10,
    gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
    marginBottom: 14
  },

  sidebarStatCard: {
    background: "#f8fbff",
    border: "1px solid rgba(148,163,184,0.14)",
    borderRadius: 18,
    padding: 12
  },

  sidebarStatLabel: {
    color: "#64748b",
    display: "block",
    fontSize: 11,
    fontWeight: 800,
    letterSpacing: "0.06em",
    textTransform: "uppercase"
  },

  sidebarStatValue: {
    color: "#0f172a",
    display: "block",
    fontSize: 20,
    marginTop: 6
  },

  unitList: {
    display: "flex",
    flexDirection: "column",
    flex: 1,
    gap: 8,
    minHeight: 0,
    overflowY: "auto",
    paddingRight: 4
  },

  unitButton: {
    width: "100%",
    padding: 14,
    borderRadius: 18,
    border: "1px solid rgba(148,163,184,0.16)",
    background: "#fff",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    cursor: "pointer",
    transition: "all 0.2s ease",
    textAlign: "left"
  },

  unitActive: {
    background: "linear-gradient(135deg, #2563eb 0%, #0ea5e9 100%)",
    color: "#fff",
    boxShadow: "0 14px 26px rgba(37,99,235,0.22)"
  },

  unitMeta: {
    display: "flex",
    flexDirection: "column",
    gap: 4,
    minWidth: 0
  },

  unitSubtitle: {
    fontSize: 11,
    fontWeight: 800,
    letterSpacing: "0.06em",
    textTransform: "uppercase"
  },

  unitTitle: {
    fontSize: 14,
    fontWeight: 700
  },

  unitBadge: {
    alignItems: "center",
    background: "#eff6ff",
    borderRadius: 999,
    color: "#1d4ed8",
    display: "inline-flex",
    fontSize: 12,
    fontWeight: 800,
    height: 32,
    justifyContent: "center",
    minWidth: 32,
    padding: "0 10px"
  },

  unitBadgeActive: {
    background: "rgba(255,255,255,0.18)",
    color: "#ffffff"
  },

  unitBadgeLocked: {
    background: "#e5e7eb",
    color: "#64748b"
  },

  main: {
    height: "100%",
    minHeight: 0,
    overflow: "hidden"
  },

  card: {
    position: "relative",
    background: "linear-gradient(180deg, rgba(255,255,255,0.98) 0%, rgba(248,250,252,0.98) 100%)",
    border: "1px solid rgba(148,163,184,0.16)",
    borderRadius: 28,
    boxShadow: "0 22px 46px rgba(15,23,42,0.08)",
    display: "flex",
    flexDirection: "column",
    height: "100%",
    minHeight: 0,
    overflow: "hidden",
    padding: 24
  },

  header: {
    display: "flex",
    justifyContent: "space-between",
    gap: 20,
    marginBottom: 20
  },

  headerMobile: {
    flexDirection: "column"
  },

  headerContent: {
    maxWidth: 640
  },

  cardEyebrow: {
    color: "#2563eb",
    display: "block",
    fontSize: 11,
    fontWeight: 800,
    letterSpacing: "0.08em",
    textTransform: "uppercase"
  },

  cardTitle: {
    color: "#0f172a",
    fontSize: "clamp(28px, 2.6vw, 40px)",
    lineHeight: 1.05,
    margin: "8px 0 10px"
  },

  cardSubtitle: {
    color: "#64748b",
    fontSize: 14,
    lineHeight: 1.6,
    margin: 0
  },

  headerActions: {
    alignItems: "flex-end",
    display: "flex",
    flexDirection: "column",
    gap: 14
  },

  headerActionsMobile: {
    alignItems: "stretch"
  },

  stats: {
    display: "flex",
    flexWrap: "wrap",
    gap: 10,
    justifyContent: "flex-end"
  },

  statsMobile: {
    justifyContent: "flex-start"
  },

  statPill: {
    background: "#eff6ff",
    border: "1px solid rgba(37,99,235,0.12)",
    borderRadius: 999,
    color: "#1d4ed8",
    fontSize: 12,
    fontWeight: 800,
    padding: "9px 12px"
  },

  muteButton: {
    background: "#ffffff",
    border: "1px solid rgba(148,163,184,0.16)",
    borderRadius: 999,
    color: "#0f172a",
    cursor: "pointer",
    fontSize: 12,
    fontWeight: 800,
    padding: "9px 12px"
  },

  contentScroll: {
    flex: 1,
    minHeight: 0,
    overflow: "auto",
    overflowX: "hidden",
    paddingRight: 6
  },

  studyPanel: {
    display: "flex",
    flexDirection: "column",
    gap: 16
  },

  exercisePanel: {
    display: "flex",
    flexDirection: "column"
  },

  studyInfo: {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr)"
  },

  studyInfoCard: {
    background: "linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%)",
    border: "1px solid rgba(37,99,235,0.14)",
    borderRadius: 22,
    padding: 18
  },

  studyInfoLabel: {
    color: "#2563eb",
    display: "block",
    fontSize: 11,
    fontWeight: 800,
    letterSpacing: "0.08em",
    textTransform: "uppercase"
  },

  studyInfoTitle: {
    color: "#0f172a",
    display: "block",
    fontSize: 20,
    marginTop: 10
  },

  studyInfoText: {
    color: "#475569",
    fontSize: 14,
    lineHeight: 1.6,
    margin: "8px 0 0"
  },

  studyImageFrame: {
    alignItems: "center",
    background: "#ffffff",
    border: "1px solid rgba(148,163,184,0.16)",
    borderRadius: 24,
    display: "flex",
    justifyContent: "center",
    minHeight: 420,
    padding: 18
  },

  studyImage: {
    width: "100%",
    maxWidth: 1000,
    maxHeight: "calc(100vh - 320px)",
    objectFit: "contain",
    cursor: "zoom-in"
  },

  exerciseHero: {
    alignItems: "center",
    display: "flex",
    justifyContent: "space-between",
    gap: 16,
    marginBottom: 16
  },

  exerciseHeroMobile: {
    alignItems: "stretch",
    flexDirection: "column"
  },

  exerciseTitle: {
    color: "#0f172a",
    fontSize: 26,
    margin: "8px 0 0"
  },

  exerciseScoreCard: {
    background: "#ffffff",
    border: "1px solid rgba(148,163,184,0.16)",
    borderRadius: 22,
    minWidth: 120,
    padding: 16,
    textAlign: "center"
  },

  exerciseScoreLabel: {
    color: "#64748b",
    display: "block",
    fontSize: 11,
    fontWeight: 800,
    letterSpacing: "0.08em",
    textTransform: "uppercase"
  },

  exerciseScoreValue: {
    color: "#0f172a",
    display: "block",
    fontSize: 30,
    marginTop: 8
  },

  progressSection: {
    background: "#ffffff",
    border: "1px solid rgba(148,163,184,0.16)",
    borderRadius: 20,
    marginBottom: 18,
    padding: 16
  },

  progressLabels: {
    color: "#475569",
    display: "flex",
    fontSize: 13,
    fontWeight: 600,
    justifyContent: "space-between",
    marginBottom: 10
  },

  feedbackText: {
    fontSize: 14,
    fontWeight: 700,
    margin: "10px 0 0"
  },

  exerciseWrapper: {
    maxWidth: 780,
    width: "100%",
    display: "flex",
    flexDirection: "column",
    gap: 16
  },

  question: {
    background: "#ffffff",
    border: "1px solid rgba(148,163,184,0.14)",
    borderRadius: 20,
    padding: 18,
    transition: "all 0.2s ease"
  },

  questionHeader: {
    alignItems: "flex-start",
    display: "flex",
    gap: 12,
    marginBottom: 12
  },

  questionNumber: {
    alignItems: "center",
    background: "#eff6ff",
    borderRadius: 12,
    color: "#1d4ed8",
    display: "inline-flex",
    fontSize: 13,
    fontWeight: 800,
    height: 30,
    justifyContent: "center",
    minWidth: 30
  },

  questionPrompt: {
    color: "#0f172a",
    fontSize: 15,
    lineHeight: 1.55,
    margin: 0
  },

  input: {
    width: "100%",
    boxSizing: "border-box",
    padding: 16,
    borderRadius: 14,
    border: "1px solid #d1d5db",
    fontSize: 16,
    outline: "none",
    background: "#fff",
    transition: "all 0.2s ease"
  },

  correct: {
    border: "2px solid #22c55e",
    background: "#ecfdf5",
    boxShadow: "0 0 0 2px rgba(34,197,94,0.15)"
  },

  wrong: {
    border: "2px solid #ef4444",
    background: "#fef2f2",
    boxShadow: "0 0 0 2px rgba(239,68,68,0.15)"
  },

  progressBar: {
    height: 12,
    background: "#e5e7eb",
    borderRadius: 999,
    overflow: "hidden"
  },

  progressFill: {
    height: "100%",
    background: "linear-gradient(90deg, #6366f1, #22c55e)",
    transition: "width 0.3s ease"
  },

  bottom: {
    display: "flex",
    flexWrap: "wrap",
    gap: 10,
    marginTop: 18,
    paddingTop: 18,
    borderTop: "1px solid rgba(148,163,184,0.12)"
  },

  bottomMobile: {
    flexDirection: "column"
  },

  primary: {
    background: "linear-gradient(135deg, #2563eb 0%, #0ea5e9 100%)",
    color: "#fff",
    padding: "12px 24px",
    border: "none",
    borderRadius: 14,
    cursor: "pointer",
    transition: "all 0.2s ease"
  },

  secondary: {
    background: "#e2e8f0",
    padding: "12px 24px",
    border: "none",
    borderRadius: 14,
    cursor: "pointer"
  },

  ghostButton: {
    background: "#ffffff",
    border: "1px solid rgba(148,163,184,0.18)",
    borderRadius: 14,
    color: "#0f172a",
    cursor: "pointer",
    padding: "12px 20px"
  },

  zoomOverlay: {
    position: "fixed",
    inset: 0,
    background: "rgba(2,6,23,0.94)",
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    zIndex: 1000
  },

  zoomImage: {
    maxWidth: "90%",
    maxHeight: "90%",
    cursor: "grab"
  },

  close: {
    position: "absolute",
    top: 20,
    right: 20,
    color: "#fff",
    fontSize: 16,
    fontWeight: 800,
    background: "rgba(255,255,255,0.12)",
    border: "1px solid rgba(255,255,255,0.16)",
    borderRadius: 999,
    cursor: "pointer",
    padding: "10px 14px"
  }
}
