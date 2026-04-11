import { useCallback, useEffect, useReducer, useRef, useState } from "react"

import useResponsive from "../hooks/useResponsive"
import { translateTextDetailed } from "../services/api"

const initialState = {
  text: "",
  translation: "",
  words: [],
  selectedWord: "",
  wordTranslation: "",
  wordMeanings: [],
  selectedContextSentence: "",
  contextTranslation: "",
  translationNote: "",
  spokenText: "",
  listening: false,
  showInput: true,
  showTranslation: false,
  listenCount: 0,
  speed: 1,
  loading: false,
  selectedVoice: "",
  popupPosition: { x: 0, y: 0 }
}

function splitTextIntoSentences(text) {
  return text
    .split(/(?<=[.!?])\s+/)
    .map(paragraph => paragraph.trim())
    .filter(Boolean)
}

function buildReadingTimeline(sentences) {
  let cursor = 0

  return sentences.map((sentence, sentenceIndex) => {
    const words = []
    const wordPattern = /\S+/g
    let match = wordPattern.exec(sentence)

    while (match) {
      words.push({
        start: cursor + match.index,
        end: cursor + match.index + match[0].length,
        wordIndex: words.length
      })

      match = wordPattern.exec(sentence)
    }

    const item = {
      sentenceIndex,
      start: cursor,
      end: cursor + sentence.length,
      words
    }

    cursor += sentence.length + 1
    return item
  })
}

function resolveReadingPosition(timeline, charIndex) {
  const activeSentence =
    timeline.find(item => charIndex >= item.start && charIndex <= item.end) ||
    timeline[timeline.length - 1]

  if (!activeSentence) {
    return null
  }

  const activeWord =
    activeSentence.words.find(word => charIndex >= word.start && charIndex <= word.end) ||
    activeSentence.words[activeSentence.words.length - 1] ||
    null

  return {
    sentenceIndex: activeSentence.sentenceIndex,
    wordIndex: activeWord?.wordIndex ?? -1
  }
}

function normalizeMeaning(value) {
  return String(value || "")
    .replace(/\s+/g, " ")
    .trim()
}

function splitMeaningCandidates(value) {
  return normalizeMeaning(value)
    .split(/\s*[;|/]\s*/g)
    .map(item => item.trim())
    .filter(Boolean)
}

function collectAlternativeMeanings(primaryMeaning, matches = []) {
  const seen = new Set()
  const normalizedPrimary = normalizeMeaning(primaryMeaning).toLowerCase()

  return matches
    .flatMap(splitMeaningCandidates)
    .map(item => normalizeMeaning(item))
    .filter(item => {
      const key = item.toLowerCase()

      if (!key || key === normalizedPrimary || seen.has(key)) {
        return false
      }

      seen.add(key)
      return true
    })
    .slice(0, 4)
}

function reducer(state, action) {
  switch (action.type) {
    case "SET_TEXT":
      return { ...state, text: action.payload }
    case "SET_TRANSLATION":
      return { ...state, translation: action.payload }
    case "SET_WORDS":
      return { ...state, words: action.payload }
    case "SELECT_WORD":
      return { ...state, selectedWord: action.payload }
    case "SET_WORD_TRANSLATION":
      return { ...state, wordTranslation: action.payload }
    case "SET_WORD_MEANINGS":
      return { ...state, wordMeanings: action.payload }
    case "SET_CONTEXT_SENTENCE":
      return { ...state, selectedContextSentence: action.payload }
    case "SET_CONTEXT_TRANSLATION":
      return { ...state, contextTranslation: action.payload }
    case "SET_TRANSLATION_NOTE":
      return { ...state, translationNote: action.payload }
    case "SET_SPOKEN":
      return { ...state, spokenText: action.payload }
    case "SET_LISTENING":
      return { ...state, listening: action.payload }
    case "SET_LOADING":
      return { ...state, loading: action.payload }
    case "TOGGLE_INPUT":
      return { ...state, showInput: !state.showInput }
    case "TOGGLE_TRANSLATION":
      return { ...state, showTranslation: !state.showTranslation }
    case "INCREMENT_LISTEN":
      return { ...state, listenCount: state.listenCount + 1 }
    case "SET_SPEED":
      return { ...state, speed: action.payload }
    case "SET_VOICE":
      return { ...state, selectedVoice: action.payload }
    case "SET_POPUP_POSITION":
      return { ...state, popupPosition: action.payload }
    default:
      return state
  }
}

function useSpeech(speed, selectedVoice, onEnd) {
  const [voices, setVoices] = useState([])

  useEffect(() => {
    function loadVoices() {
      const allVoices = window.speechSynthesis.getVoices()
      const englishVoices = allVoices.filter(voice => voice.lang?.toLowerCase().startsWith("en"))
      setVoices(englishVoices)
    }

    loadVoices()
    window.speechSynthesis.onvoiceschanged = loadVoices

    return () => {
      window.speechSynthesis.onvoiceschanged = null
    }
  }, [])

  const speak = useCallback((text, options = {}) => {
    if (!text) {
      return
    }

    window.speechSynthesis.cancel()

    const utterance = new SpeechSynthesisUtterance(text)
    const voice =
      voices.find(item => item.name === selectedVoice) ||
      voices.find(item => item.lang === "en-US") ||
      voices[0]

    if (voice) {
      utterance.voice = voice
    }

    utterance.rate = speed
    utterance.pitch = 1
    utterance.onboundary = event => {
      options.onBoundary?.(event)
    }
    utterance.onend = event => {
      onEnd?.(event)
      options.onEnd?.(event)
    }
    utterance.onerror = () => {
      options.onError?.()
    }

    window.speechSynthesis.speak(utterance)
  }, [onEnd, selectedVoice, speed, voices])

  return { speak, voices }
}

function useTranslation() {
  const cache = useRef({})

  const translate = useCallback(async (text, source = "en", target = "pt") => {
    const cacheKey = `${source}:${target}:${text}`

    if (cache.current[cacheKey]) {
      return cache.current[cacheKey]
    }

    try {
      const translated = await translateTextDetailed(text, source, target)
      cache.current[cacheKey] = translated
      return translated
    } catch {
      return null
    }
  }, [])

  return { translate }
}

function useSpeechRecognition(onResult, onListening) {
  const recognitionRef = useRef(null)

  useEffect(() => {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition

    if (!SpeechRecognition) {
      return undefined
    }

    const recognition = new SpeechRecognition()
    recognition.lang = "en-US"

    recognition.onresult = event => {
      onResult(event.results[0][0].transcript)
      onListening(false)
    }

    recognition.onerror = () => onListening(false)
    recognitionRef.current = recognition

    return () => {
      recognition.stop()
    }
  }, [onListening, onResult])

  const start = useCallback(() => {
    if (!recognitionRef.current) {
      alert("Not supported")
      return
    }

    recognitionRef.current.start()
    onListening(true)
  }, [onListening])

  return { start }
}

function StatCard({ label, value, accent }) {
  return (
    <div style={styles.statCard}>
      <span style={styles.statLabel}>{label}</span>
      <strong style={{ ...styles.statValue, color: accent }}>{value}</strong>
    </div>
  )
}

function ActionButton({ label, helper, onClick, primary = false }) {
  return (
    <button
      onClick={onClick}
      style={{
        ...styles.actionButton,
        ...(primary ? styles.actionButtonPrimary : {})
      }}
    >
      <span style={styles.actionButtonLabel}>{label}</span>
      <span style={styles.actionButtonHelper}>{helper}</span>
    </button>
  )
}

function SectionTag({ children }) {
  return <span style={styles.sectionTag}>{children}</span>
}

export default function Reading() {
  const [state, dispatch] = useReducer(reducer, initialState)
  const { isMobile, isTablet } = useResponsive()
  const textCardRef = useRef(null)
  const wordRefs = useRef({})
  const [readingProgress, setReadingProgress] = useState({
    active: false,
    sentenceIndex: -1,
    wordIndex: -1
  })

  useEffect(() => {
    return () => {
      window.speechSynthesis.cancel()
    }
  }, [])

  const { speak, voices } = useSpeech(
    state.speed,
    state.selectedVoice,
    () => dispatch({ type: "INCREMENT_LISTEN" })
  )

  const { translate } = useTranslation()

  const { start } = useSpeechRecognition(
    text => dispatch({ type: "SET_SPOKEN", payload: text }),
    value => dispatch({ type: "SET_LISTENING", payload: value })
  )

  const resetReadingProgress = useCallback(() => {
    setReadingProgress({
      active: false,
      sentenceIndex: -1,
      wordIndex: -1
    })
  }, [])

  const applyTranslationInsights = useCallback((payload = {}) => {
    dispatch({ type: "SET_WORD_TRANSLATION", payload: payload.primaryMeaning || "" })
    dispatch({ type: "SET_WORD_MEANINGS", payload: payload.alternativeMeanings || [] })
    dispatch({ type: "SET_CONTEXT_SENTENCE", payload: payload.contextSentence || "" })
    dispatch({ type: "SET_CONTEXT_TRANSLATION", payload: payload.contextTranslation || "" })
    dispatch({ type: "SET_TRANSLATION_NOTE", payload: payload.translationNote || "" })
  }, [])

  const handleProcess = () => {
    window.speechSynthesis.cancel()
    resetReadingProgress()

    const sentences = splitTextIntoSentences(state.text)

    dispatch({ type: "SET_WORDS", payload: sentences })
  }

  const handleGuidedReading = useCallback(() => {
    const sentences = splitTextIntoSentences(state.text)

    if (!sentences.length) {
      return
    }

    const fullText = sentences.join(" ")
    const timeline = buildReadingTimeline(sentences)

    dispatch({ type: "SET_WORDS", payload: sentences })
    setReadingProgress({
      active: true,
      sentenceIndex: 0,
      wordIndex: 0
    })

    speak(fullText, {
      onBoundary: event => {
        if (typeof event?.charIndex !== "number") {
          return
        }

        const position = resolveReadingPosition(timeline, event.charIndex)

        if (!position) {
          return
        }

        setReadingProgress(previous =>
          previous.sentenceIndex === position.sentenceIndex &&
          previous.wordIndex === position.wordIndex &&
          previous.active
            ? previous
            : {
                active: true,
                sentenceIndex: position.sentenceIndex,
                wordIndex: position.wordIndex
              }
        )
      },
      onEnd: resetReadingProgress,
      onError: resetReadingProgress
    })
  }, [resetReadingProgress, speak, state.text])

  useEffect(() => {
    if (!readingProgress.active || readingProgress.wordIndex < 0) {
      return
    }

    const node = wordRefs.current[`${readingProgress.sentenceIndex}-${readingProgress.wordIndex}`]

    if (!node) {
      return
    }

    node.scrollIntoView({
      block: "nearest",
      inline: "nearest"
    })
  }, [readingProgress])

  const handleWordContextClick = useCallback(async (word, sentence, event) => {
    window.speechSynthesis.cancel()
    resetReadingProgress()
    event.stopPropagation()

    dispatch({ type: "SELECT_WORD", payload: word })
    dispatch({ type: "SET_LOADING", payload: true })

    const [wordResult, sentenceResult] = await Promise.all([
      translate(word),
      sentence ? translate(sentence) : Promise.resolve(null)
    ])

    dispatch({ type: "SET_LOADING", payload: false })

    if (!wordResult) {
      alert("Erro na traducao")
      return
    }

    applyTranslationInsights({
      primaryMeaning: wordResult.translatedText,
      alternativeMeanings: collectAlternativeMeanings(wordResult.translatedText, wordResult.matches),
      contextSentence: sentence || "",
      contextTranslation: sentenceResult?.translatedText || "",
      translationNote: sentence
        ? "O significado principal foi combinado com a frase para reduzir ambiguidades."
        : "Mostrando o significado principal encontrado para o termo selecionado."
    })
    speak(word)
  }, [applyTranslationInsights, resetReadingProgress, speak, translate])

  const handleSentenceClick = useCallback(async (sentence, event) => {
    window.speechSynthesis.cancel()
    resetReadingProgress()
    event.stopPropagation()

    dispatch({ type: "SELECT_WORD", payload: sentence })
    dispatch({ type: "SET_LOADING", payload: true })

    const translated = await translate(sentence)

    dispatch({ type: "SET_LOADING", payload: false })

    if (!translated) {
      alert("Erro na traducao")
      return
    }

    applyTranslationInsights({
      primaryMeaning: translated.translatedText,
      alternativeMeanings: [],
      contextSentence: sentence,
      contextTranslation: translated.translatedText,
      translationNote: "Voce selecionou a frase inteira, entao o painel mostra o sentido completo dela."
    })
    speak(sentence)
  }, [applyTranslationInsights, resetReadingProgress, speak, translate])

  const compareSpeech = () => {
    window.speechSynthesis.cancel()
    resetReadingProgress()

    if (!state.selectedWord) {
      return
    }

    if (state.selectedWord.toLowerCase() === state.spokenText.toLowerCase()) {
      alert("Perfect pronunciation!")
    } else {
      alert(`You said: "${state.spokenText}"`)
    }
  }

  const translationLines = state.translation
    .split(/(?<=[.!?])\s+/)
    .map(line => line.trim())
    .filter(Boolean)

  const sentenceCount = state.words.length
  const englishWordCount = state.text.trim() ? state.text.trim().split(/\s+/).filter(Boolean).length : 0
  const translationReady = state.showTranslation && translationLines.length > 0

  return (
    <div
      style={{
        ...styles.page,
        ...(isMobile ? styles.pageMobile : {})
      }}
    >
      <div style={styles.backgroundGlowTop} />
      <div style={styles.backgroundGlowBottom} />

      <aside
        style={{
          ...styles.sidebar,
          ...(!isMobile ? styles.sidebarFixed : {}),
          ...(isTablet ? styles.sidebarTablet : {}),
          ...(isMobile ? styles.sidebarMobile : {})
        }}
      >
        <button
          onClick={() => window.history.back()}
          style={styles.backBtnSidebar}
        >
          Voltar
        </button>

        <div style={styles.sidebarHero}>
          <span style={styles.sidebarEyebrow}>Reading Lab</span>
          <h2 style={styles.sidebarTitle}>Leitura guiada</h2>
          <p style={styles.sidebarText}>
            Escute, leia, traduza e pratique pronuncia no mesmo fluxo.
          </p>
        </div>

        <div style={styles.quickStats}>
          <StatCard label="Sentencas" value={sentenceCount} accent="#2563eb" />
          <StatCard label="Palavras" value={englishWordCount} accent="#0f766e" />
          <StatCard label="Audios" value={state.listenCount} accent="#7c3aed" />
        </div>

        <div style={styles.sidebarSection}>
          <SectionTag>Acoes rapidas</SectionTag>

          <div style={styles.actionList}>
            <ActionButton
              label="Preparar leitura"
              helper="Separar texto por sentencas"
              onClick={handleProcess}
              primary
            />
            <ActionButton
              label="Ouvir texto"
              helper="Ler e acompanhar no texto"
              onClick={handleGuidedReading}
            />
            <ActionButton
              label={state.showTranslation ? "Ocultar traducao" : "Mostrar traducao"}
              helper="Alternar apoio em portugues"
              onClick={() => dispatch({ type: "TOGGLE_TRANSLATION" })}
            />
            <ActionButton
              label={state.showInput ? "Modo foco" : "Modo edicao"}
              helper="Alternar entre leitura e edicao"
              onClick={() => dispatch({ type: "TOGGLE_INPUT" })}
            />
          </div>
        </div>

        <div style={styles.sidebarSection}>
          <SectionTag>Velocidade</SectionTag>

          <div style={styles.speedGrid}>
            {[0.3, 0.4, 0.5, 0.6, 0.7, 1, 1.3].map(speed => (
              <button
                key={speed}
                style={styles.speedItem(state.speed === speed)}
                onClick={() => dispatch({ type: "SET_SPEED", payload: speed })}
              >
                {speed}x
              </button>
            ))}
          </div>
        </div>

        <div style={styles.sidebarSection}>
          <SectionTag>Voz</SectionTag>

          <select
            value={state.selectedVoice}
            onChange={event =>
              dispatch({ type: "SET_VOICE", payload: event.target.value })
            }
            style={styles.voiceSelect}
          >
            <option value="">Default</option>
            {voices.map((voice, index) => (
              <option key={`${voice.name}-${index}`} value={voice.name}>
                {voice.name}
              </option>
            ))}
          </select>
        </div>
      </aside>

      <main
        style={{
          ...styles.content,
          ...(!isTablet ? styles.contentDesktop : {}),
          ...(!isTablet && state.showInput ? styles.contentDesktopWithEditor : styles.contentDesktopCompact),
          ...(isTablet ? styles.contentTablet : {}),
          ...(isMobile ? styles.contentMobile : {})
        }}
      >
        <section
          style={{
            ...styles.hero,
            ...(!isTablet ? styles.heroDesktop : {}),
            ...(isTablet ? styles.heroTablet : {}),
            ...(isMobile ? styles.heroMobile : {})
          }}
        >
          <div style={styles.heroCopy}>
            <span style={styles.heroEyebrow}>Sessao ativa</span>
            <h1 style={styles.title}>Estudo de reading com apoio completo</h1>
            <p style={styles.subtitle}>
              Toque nas palavras ou nas sentencas para traduzir, ouvir e comparar sua pronuncia.
            </p>
          </div>

          <div
            style={{
              ...styles.heroSummary,
              ...(isMobile ? styles.heroSummaryMobile : {})
            }}
          >
            <div style={styles.heroPill}>
              <span style={styles.heroPillLabel}>Modo</span>
              <strong style={styles.heroPillValue}>
                {state.showInput ? "Edicao" : "Foco"}
              </strong>
            </div>
            <div style={styles.heroPill}>
              <span style={styles.heroPillLabel}>Traducao</span>
              <strong style={styles.heroPillValue}>
                {translationReady ? "Visivel" : "Oculta"}
              </strong>
            </div>
            <div style={styles.heroPill}>
              <span style={styles.heroPillLabel}>Velocidade</span>
              <strong style={styles.heroPillValue}>{state.speed}x</strong>
            </div>
          </div>
        </section>

        {state.showInput && (
          <section
            style={{
              ...styles.editorGrid,
              ...(!isTablet ? styles.editorGridDesktop : {}),
              ...(isTablet ? styles.editorGridTablet : {})
            }}
          >
            <div style={styles.card}>
              <div style={styles.cardHeader}>
                <div>
                  <SectionTag>Texto base</SectionTag>
                  <h3 style={styles.cardTitle}>Ingles</h3>
                </div>
                <span style={styles.cardMeta}>{englishWordCount} palavras</span>
              </div>

              <textarea
                value={state.text}
                onChange={event =>
                  dispatch({ type: "SET_TEXT", payload: event.target.value })
                }
                style={styles.textarea}
                placeholder="Cole aqui o texto em ingles para iniciar o estudo."
              />
            </div>

            <div style={styles.card}>
              <div style={styles.cardHeader}>
                <div>
                  <SectionTag>Apoio</SectionTag>
                  <h3 style={styles.cardTitle}>Portugues</h3>
                </div>
                <span style={styles.cardMeta}>
                  {translationLines.length} blocos
                </span>
              </div>

              <textarea
                value={state.translation}
                onChange={event =>
                  dispatch({ type: "SET_TRANSLATION", payload: event.target.value })
                }
                style={styles.textarea}
                placeholder="Adicione a traducao para revisar frase por frase."
              />
            </div>
          </section>
        )}

        <section
          style={{
            ...styles.studyLayout,
            ...(isTablet ? styles.studyLayoutTablet : {})
          }}
        >
          <div style={styles.readerCard}>
            <div style={styles.readerHeader}>
              <div>
                <SectionTag>Leitura interativa</SectionTag>
                <h3 style={styles.readerTitle}>Texto preparado para estudo</h3>
              </div>
              <span style={styles.readerStatus}>
                {sentenceCount > 0 ? `${sentenceCount} sentencas prontas` : "Aguardando texto"}
              </span>
            </div>

            <div ref={textCardRef} style={styles.textCard}>
              {state.words.length === 0 ? (
                <div style={styles.emptyState}>
                  <strong style={styles.emptyStateTitle}>Pronto para estudar</strong>
                  <p style={styles.emptyStateText}>
                    Cole um texto, clique em preparar leitura e use os toques para explorar vocabulario e pronuncia.
                  </p>
                </div>
              ) : (
                state.words.map((paragraph, index) => {
                  const translation = translationLines[index] || ""
                  const sentenceActive =
                    readingProgress.active && readingProgress.sentenceIndex === index

                  return (
                    <article
                      key={`${paragraph}-${index}`}
                      style={{
                        ...styles.paragraphBlock,
                        ...(sentenceActive ? styles.paragraphBlockActive : {})
                      }}
                    >
                      <p
                        style={{
                          ...styles.sentence,
                          ...(sentenceActive ? styles.sentenceActive : {})
                        }}
                        onClick={event => handleSentenceClick(paragraph, event)}
                      >
                        {paragraph.split(/\s+/).map((word, wordIndex) => {
                          const cleanWord = word.replace(/[^\w']/g, "")
                          const wordActive =
                            sentenceActive && readingProgress.wordIndex === wordIndex

                          return (
                            <span
                              key={`${cleanWord}-${wordIndex}`}
                              ref={node => {
                                if (node) {
                                  wordRefs.current[`${index}-${wordIndex}`] = node
                                }
                              }}
                              style={{
                                ...styles.word,
                                ...(wordActive ? styles.wordActive : {})
                              }}
                              onClick={event => handleWordContextClick(cleanWord, paragraph, event)}
                            >
                              {`${word} `}
                            </span>
                          )
                        })}
                      </p>

                      {state.showTranslation && translation && (
                        <p style={styles.translationLine}>
                          {translation}
                        </p>
                      )}
                    </article>
                  )
                })
              )}
            </div>
          </div>

          <aside style={styles.assistantCard}>
            <div style={styles.assistantHeader}>
              <div>
                <SectionTag>Assistente</SectionTag>
                <h3 style={styles.assistantTitle}>Pronuncia e vocabulario</h3>
              </div>
              <span style={styles.assistantBadge}>
                {state.selectedWord ? "Item ativo" : "Sem selecao"}
              </span>
            </div>

            {state.selectedWord ? (
              <>
                <div style={styles.focusWordCard}>
                  <span style={styles.focusWordLabel}>Selecionado</span>
                  <strong style={styles.focusWordValue}>{state.selectedWord}</strong>
                  <p style={styles.focusWordTranslation}>
                    {state.loading ? "Traduzindo..." : state.wordTranslation || "Sem traducao"}
                  </p>
                </div>

                {state.wordMeanings.length > 0 && (
                  <div style={styles.assistantBlock}>
                    <span style={styles.assistantBlockLabel}>Outros sentidos</span>
                    <div style={styles.meaningList}>
                      {state.wordMeanings.map(item => (
                        <span key={item} style={styles.meaningChip}>
                          {item}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {(state.selectedContextSentence || state.contextTranslation) && (
                  <div style={styles.assistantBlock}>
                    <span style={styles.assistantBlockLabel}>Contexto da frase</span>
                    {state.selectedContextSentence && (
                      <p style={styles.assistantContextSentence}>
                        {state.selectedContextSentence}
                      </p>
                    )}
                    {state.contextTranslation && (
                      <p style={styles.assistantContextTranslation}>
                        {state.contextTranslation}
                      </p>
                    )}
                  </div>
                )}

                {state.translationNote && (
                  <div style={styles.assistantNote}>
                    {state.translationNote}
                  </div>
                )}

                <div style={styles.assistantBlock}>
                  <span style={styles.assistantBlockLabel}>Sua fala</span>
                  <p style={styles.assistantBlockText}>
                    {state.listening ? "Ouvindo..." : state.spokenText || "Clique no microfone para praticar."}
                  </p>
                </div>

                <div style={styles.assistantActions}>
                  <button
                    onClick={() => speak(state.selectedWord)}
                    style={styles.utilityButton}
                  >
                    Ouvir
                  </button>
                  <button onClick={start} style={styles.utilityButton}>
                    Microfone
                  </button>
                  <button
                    onClick={compareSpeech}
                    style={styles.utilityButtonPrimary}
                  >
                    Comparar
                  </button>
                </div>
              </>
            ) : (
              <div style={styles.assistantEmpty}>
                <strong style={styles.assistantEmptyTitle}>Selecione uma palavra</strong>
                <p style={styles.assistantEmptyText}>
                  Toque em qualquer palavra ou sentenca para abrir traducao, audio e treino de pronuncia.
                </p>
              </div>
            )}
          </aside>
        </section>
      </main>
    </div>
  )
}

const styles = {
  page: {
    position: "relative",
    display: "flex",
    height: "calc(100dvh - 40px)",
    maxHeight: "calc(100dvh - 40px)",
    minHeight: 0,
    boxSizing: "border-box",
    background: "linear-gradient(145deg, #eef4ff 0%, #f8fbff 45%, #f5f7fb 100%)",
    color: "#0f172a",
    overflow: "hidden"
  },

  pageMobile: {
    flexDirection: "column",
    height: "auto",
    maxHeight: "none",
    minHeight: "auto",
    overflow: "auto"
  },

  backgroundGlowTop: {
    position: "absolute",
    top: -180,
    right: -90,
    width: 360,
    height: 360,
    borderRadius: "50%",
    background: "rgba(37, 99, 235, 0.16)",
    filter: "blur(24px)",
    pointerEvents: "none"
  },

  backgroundGlowBottom: {
    position: "absolute",
    bottom: -200,
    left: -120,
    width: 420,
    height: 420,
    borderRadius: "50%",
    background: "rgba(15, 118, 110, 0.12)",
    filter: "blur(24px)",
    pointerEvents: "none"
  },

  sidebar: {
    position: "relative",
    zIndex: 1,
    width: 320,
    minWidth: 320,
    height: "100%",
    maxHeight: "100%",
    minHeight: 0,
    flexShrink: 0,
    padding: 20,
    display: "flex",
    flexDirection: "column",
    gap: 16,
    background: "linear-gradient(180deg, #0f172a 0%, #111c39 100%)",
    color: "#e2e8f0",
    borderRight: "1px solid rgba(148, 163, 184, 0.14)",
    boxSizing: "border-box",
    overflow: "hidden"
  },

  sidebarFixed: {
    position: "sticky",
    top: 0,
    alignSelf: "stretch"
  },

  sidebarTablet: {
    width: 270,
    minWidth: 270
  },

  sidebarMobile: {
    width: "100%",
    minWidth: "100%",
    height: "auto",
    padding: 20
  },

  backBtnSidebar: {
    alignSelf: "flex-start",
    border: "1px solid rgba(148, 163, 184, 0.2)",
    background: "rgba(15, 23, 42, 0.45)",
    color: "#f8fafc",
    padding: "10px 16px",
    borderRadius: 999,
    cursor: "pointer",
    fontSize: 13,
    fontWeight: 700
  },

  sidebarHero: {
    display: "flex",
    flexDirection: "column",
    gap: 8
  },

  sidebarEyebrow: {
    fontSize: 11,
    letterSpacing: "0.16em",
    textTransform: "uppercase",
    color: "#60a5fa",
    fontWeight: 800
  },

  sidebarTitle: {
    margin: 0,
    fontSize: 26,
    lineHeight: 1.05,
    color: "#ffffff"
  },

  sidebarText: {
    margin: 0,
    lineHeight: 1.5,
    color: "#cbd5e1",
    fontSize: 13
  },

  quickStats: {
    display: "grid",
    gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
    gap: 10
  },

  statCard: {
    background: "rgba(15, 23, 42, 0.42)",
    border: "1px solid rgba(148, 163, 184, 0.16)",
    borderRadius: 18,
    padding: "12px 10px",
    display: "flex",
    flexDirection: "column",
    gap: 4
  },

  statLabel: {
    fontSize: 11,
    textTransform: "uppercase",
    letterSpacing: "0.08em",
    color: "#94a3b8",
    fontWeight: 700
  },

  statValue: {
    fontSize: 19,
    lineHeight: 1
  },

  sidebarSection: {
    display: "flex",
    flexDirection: "column",
    gap: 10
  },

  sectionTag: {
    display: "inline-flex",
    alignSelf: "flex-start",
    padding: "6px 10px",
    borderRadius: 999,
    background: "rgba(96, 165, 250, 0.14)",
    color: "#2563eb",
    fontSize: 11,
    fontWeight: 800,
    letterSpacing: "0.08em",
    textTransform: "uppercase"
  },

  actionList: {
    display: "flex",
    flexDirection: "column",
    gap: 8
  },

  actionButton: {
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-start",
    gap: 4,
    width: "100%",
    padding: "12px 14px",
    borderRadius: 18,
    border: "1px solid rgba(148, 163, 184, 0.16)",
    background: "rgba(15, 23, 42, 0.46)",
    color: "#f8fafc",
    cursor: "pointer",
    textAlign: "left"
  },

  actionButtonPrimary: {
    background: "linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)",
    border: "1px solid rgba(96, 165, 250, 0.34)"
  },

  actionButtonLabel: {
    fontSize: 13,
    fontWeight: 800
  },

  actionButtonHelper: {
    fontSize: 11,
    color: "#cbd5e1"
  },

  speedGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
    gap: 6
  },

  speedItem: active => ({
    padding: "9px 0",
    borderRadius: 14,
    border: active ? "1px solid rgba(96, 165, 250, 0.45)" : "1px solid rgba(148, 163, 184, 0.18)",
    cursor: "pointer",
    background: active ? "linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)" : "rgba(15, 23, 42, 0.4)",
    color: "#ffffff",
    fontSize: 12,
    fontWeight: 700
  }),

  voiceSelect: {
    width: "100%",
    padding: "12px 14px",
    borderRadius: 16,
    background: "rgba(15, 23, 42, 0.46)",
    color: "#ffffff",
    border: "1px solid rgba(148, 163, 184, 0.16)",
    outline: "none"
  },

  content: {
    position: "relative",
    zIndex: 1,
    flex: 1,
    minHeight: 0,
    padding: 22,
    boxSizing: "border-box",
    overflow: "hidden"
  },

  contentDesktop: {
    display: "grid",
    gap: 12,
    height: "100%",
    padding: 16,
    overflow: "hidden"
  },

  contentDesktopWithEditor: {
    gridTemplateRows: "auto auto minmax(0, 1fr)"
  },

  contentDesktopCompact: {
    gridTemplateRows: "auto minmax(0, 1fr)"
  },

  contentTablet: {
    padding: 22,
    overflowY: "auto"
  },

  contentMobile: {
    padding: 18,
    overflowY: "auto"
  },

  hero: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 20,
    padding: "26px 28px",
    borderRadius: 28,
    background: "linear-gradient(135deg, rgba(255,255,255,0.96) 0%, rgba(241,245,249,0.94) 100%)",
    boxShadow: "0 20px 48px rgba(15, 23, 42, 0.08)",
    border: "1px solid rgba(148, 163, 184, 0.16)",
    marginBottom: 22,
    flexShrink: 0
  },

  heroTablet: {
    flexDirection: "column"
  },

  heroDesktop: {
    padding: "16px 18px",
    marginBottom: 0
  },

  heroMobile: {
    padding: "22px 20px"
  },

  heroCopy: {
    maxWidth: 680
  },

  heroEyebrow: {
    display: "inline-flex",
    marginBottom: 10,
    fontSize: 12,
    textTransform: "uppercase",
    letterSpacing: "0.16em",
    color: "#2563eb",
    fontWeight: 800
  },

  title: {
    margin: 0,
    fontSize: 28,
    lineHeight: 1.05,
    color: "#0f172a"
  },

  subtitle: {
    margin: "8px 0 0",
    color: "#475569",
    fontSize: 13,
    lineHeight: 1.55,
    maxWidth: 620
  },

  heroSummary: {
    display: "grid",
    gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
    gap: 10,
    minWidth: 280
  },

  heroSummaryMobile: {
    minWidth: "100%",
    gridTemplateColumns: "1fr"
  },

  heroPill: {
    display: "flex",
    flexDirection: "column",
    gap: 4,
    padding: "12px 14px",
    borderRadius: 18,
    background: "#ffffff",
    border: "1px solid rgba(148, 163, 184, 0.18)"
  },

  heroPillLabel: {
    fontSize: 11,
    textTransform: "uppercase",
    letterSpacing: "0.08em",
    color: "#64748b",
    fontWeight: 700
  },

  heroPillValue: {
    fontSize: 15,
    color: "#0f172a"
  },

  editorGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
    gap: 18,
    marginBottom: 22,
    flexShrink: 0
  },

  editorGridTablet: {
    gridTemplateColumns: "1fr"
  },

  editorGridDesktop: {
    gap: 12,
    marginBottom: 0
  },

  card: {
    padding: 16,
    borderRadius: 22,
    background: "rgba(255, 255, 255, 0.94)",
    border: "1px solid rgba(148, 163, 184, 0.16)",
    boxShadow: "0 14px 34px rgba(15, 23, 42, 0.06)"
  },

  cardHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 16,
    marginBottom: 12
  },

  cardTitle: {
    margin: "8px 0 0",
    fontSize: 20,
    color: "#0f172a"
  },

  cardMeta: {
    padding: "6px 10px",
    borderRadius: 999,
    background: "#eff6ff",
    color: "#2563eb",
    fontSize: 11,
    fontWeight: 700,
    whiteSpace: "nowrap"
  },

  textarea: {
    width: "100%",
    minHeight: 120,
    height: 120,
    padding: "14px 14px 16px",
    borderRadius: 18,
    border: "1px solid #dbe4f0",
    fontSize: 14,
    lineHeight: 1.6,
    resize: "none",
    outline: "none",
    color: "#0f172a",
    background: "#fbfdff",
    boxSizing: "border-box",
    overflowY: "auto"
  },

  studyLayout: {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1.65fr) minmax(320px, 0.9fr)",
    gap: 12,
    alignItems: "stretch",
    flex: 1,
    minHeight: 0
  },

  studyLayoutTablet: {
    gridTemplateColumns: "1fr"
  },

  readerCard: {
    background: "rgba(255,255,255,0.95)",
    borderRadius: 24,
    border: "1px solid rgba(148, 163, 184, 0.16)",
    boxShadow: "0 18px 42px rgba(15, 23, 42, 0.07)",
    padding: 18,
    display: "flex",
    flexDirection: "column",
    minHeight: 0,
    height: "100%"
  },

  readerHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 16,
    marginBottom: 12,
    flexShrink: 0
  },

  readerTitle: {
    margin: "8px 0 0",
    fontSize: 22,
    color: "#0f172a"
  },

  readerStatus: {
    padding: "6px 10px",
    borderRadius: 999,
    background: "#eff6ff",
    color: "#1d4ed8",
    fontSize: 11,
    fontWeight: 700,
    whiteSpace: "nowrap"
  },

  textCard: {
    background: "linear-gradient(180deg, #fcfdff 0%, #f8fbff 100%)",
    border: "1px solid #e2e8f0",
    borderRadius: 22,
    padding: "18px 18px 6px",
    minHeight: 0,
    flex: 1,
    overflowY: "auto"
  },

  emptyState: {
    minHeight: 300,
    display: "flex",
    flexDirection: "column",
    justifyContent: "center",
    alignItems: "center",
    textAlign: "center",
    gap: 10,
    padding: 20
  },

  emptyStateTitle: {
    fontSize: 22,
    color: "#0f172a"
  },

  emptyStateText: {
    margin: 0,
    color: "#64748b",
    lineHeight: 1.7,
    maxWidth: 420
  },

  paragraphBlock: {
    marginBottom: 14,
    paddingBottom: 14,
    borderBottom: "1px solid rgba(226, 232, 240, 0.9)",
    borderRadius: 18,
    transition: "background 0.2s ease, box-shadow 0.2s ease"
  },

  paragraphBlockActive: {
    background: "linear-gradient(135deg, rgba(219, 234, 254, 0.62) 0%, rgba(239, 246, 255, 0.78) 100%)",
    boxShadow: "inset 0 0 0 1px rgba(96, 165, 250, 0.18)",
    padding: "12px 12px 14px"
  },

  sentence: {
    margin: 0,
    color: "#0f172a",
    lineHeight: 1.72,
    fontSize: 16,
    transition: "color 0.2s ease"
  },

  sentenceActive: {
    color: "#0f172a"
  },

  word: {
    cursor: "pointer",
    padding: "4px 6px",
    borderRadius: 10,
    transition: "background 0.2s ease",
    display: "inline-block"
  },

  wordActive: {
    background: "linear-gradient(135deg, #2563eb 0%, #3b82f6 100%)",
    color: "#ffffff",
    boxShadow: "0 8px 18px rgba(37, 99, 235, 0.24)"
  },

  translationLine: {
    margin: "8px 0 0",
    paddingLeft: 6,
    color: "#64748b",
    fontSize: 14,
    lineHeight: 1.6
  },

  assistantCard: {
    background: "linear-gradient(180deg, #ffffff 0%, #f8fbff 100%)",
    borderRadius: 24,
    border: "1px solid rgba(148, 163, 184, 0.16)",
    boxShadow: "0 18px 42px rgba(15, 23, 42, 0.07)",
    padding: 18,
    display: "flex",
    flexDirection: "column",
    gap: 12,
    minHeight: 0,
    height: "100%",
    overflow: "hidden"
  },

  assistantHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 12
  },

  assistantTitle: {
    margin: "8px 0 0",
    fontSize: 20,
    color: "#0f172a"
  },

  assistantBadge: {
    padding: "6px 10px",
    borderRadius: 999,
    background: "#eef2ff",
    color: "#4338ca",
    fontSize: 11,
    fontWeight: 700,
    whiteSpace: "nowrap"
  },

  focusWordCard: {
    padding: 14,
    borderRadius: 18,
    background: "linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%)",
    border: "1px solid rgba(96, 165, 250, 0.22)",
    display: "flex",
    flexDirection: "column",
    gap: 6
  },

  focusWordLabel: {
    fontSize: 12,
    textTransform: "uppercase",
    letterSpacing: "0.08em",
    color: "#1d4ed8",
    fontWeight: 800
  },

  focusWordValue: {
    fontSize: 21,
    color: "#0f172a",
    lineHeight: 1.2
  },

  focusWordTranslation: {
    margin: 0,
    color: "#334155",
    lineHeight: 1.45,
    fontSize: 13
  },

  assistantBlock: {
    padding: 14,
    borderRadius: 18,
    background: "#f8fafc",
    border: "1px solid #e2e8f0"
  },

  assistantBlockLabel: {
    display: "inline-flex",
    marginBottom: 8,
    fontSize: 12,
    textTransform: "uppercase",
    letterSpacing: "0.08em",
    color: "#64748b",
    fontWeight: 800
  },

  assistantBlockText: {
    margin: 0,
    color: "#0f172a",
    lineHeight: 1.5,
    fontSize: 13
  },

  assistantContextSentence: {
    margin: 0,
    color: "#0f172a",
    lineHeight: 1.55,
    fontSize: 13,
    fontWeight: 600
  },

  assistantContextTranslation: {
    margin: "8px 0 0",
    color: "#475569",
    lineHeight: 1.55,
    fontSize: 13
  },

  meaningList: {
    display: "flex",
    flexWrap: "wrap",
    gap: 8
  },

  meaningChip: {
    display: "inline-flex",
    alignItems: "center",
    padding: "6px 10px",
    borderRadius: 999,
    background: "#eef2ff",
    color: "#4338ca",
    fontSize: 12,
    fontWeight: 700
  },

  assistantNote: {
    padding: "10px 12px",
    borderRadius: 16,
    background: "#eff6ff",
    color: "#1d4ed8",
    fontSize: 12,
    lineHeight: 1.5,
    fontWeight: 600
  },

  assistantActions: {
    display: "grid",
    gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
    gap: 8
  },

  utilityButton: {
    border: "1px solid #cbd5e1",
    background: "#ffffff",
    color: "#0f172a",
    borderRadius: 14,
    padding: "10px 10px",
    cursor: "pointer",
    fontSize: 13,
    fontWeight: 700
  },

  utilityButtonPrimary: {
    border: "1px solid rgba(96, 165, 250, 0.3)",
    background: "linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)",
    color: "#ffffff",
    borderRadius: 14,
    padding: "10px 10px",
    cursor: "pointer",
    fontSize: 13,
    fontWeight: 700
  },

  assistantEmpty: {
    minHeight: 0,
    flex: 1,
    borderRadius: 20,
    border: "1px dashed #cbd5e1",
    background: "#f8fafc",
    display: "flex",
    flexDirection: "column",
    justifyContent: "center",
    alignItems: "center",
    textAlign: "center",
    padding: 18,
    gap: 8
  },

  assistantEmptyTitle: {
    fontSize: 19,
    color: "#0f172a"
  },

  assistantEmptyText: {
    margin: 0,
    color: "#64748b",
    lineHeight: 1.55,
    fontSize: 13
  }
}
