import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Languages, PlayCircle, Plus, Subtitles, Trash2, Video as VideoIcon } from "lucide-react"

import { createVideo, deleteVideo, getVideos, translateText } from "../services/api"

function Videos() {
  const [videos, setVideos] = useState([])
  const [url, setUrl] = useState("")
  const [selected, setSelected] = useState(null)
  const [currentSubtitle, setCurrentSubtitle] = useState("")
  const [currentIndex, setCurrentIndex] = useState(-1)

  const playerRef = useRef(null)
  const intervalRef = useRef(null)
  const cacheRef = useRef({})

  function parseSRT(data) {
    const blocks = data.trim().split("\n\n")

    return blocks
      .map(block => {
        const lines = block.split("\n")

        if (lines.length < 3) {
          return null
        }

        const time = lines[1]
        const text = lines.slice(2).join(" ")
        const [start, end] = time.split(" --> ")

        function toSeconds(value) {
          const [hours, minutes, seconds] = value.split(":")
          const [wholeSeconds, milliseconds] = seconds.split(",")

          return (+hours) * 3600 + (+minutes) * 60 + (+wholeSeconds) + (+milliseconds) / 1000
        }

        return {
          start: toSeconds(start),
          end: toSeconds(end),
          text
        }
      })
      .filter(Boolean)
  }

  const subtitles = useMemo(() => parseSRT(`1
00:00:00,000 --> 00:00:03,000
Mary is in the kitchen

2
00:00:03,000 --> 00:00:06,000
preparing a snack for everyone

3
00:00:06,000 --> 00:00:09,000
She is very happy today`), [])

  function getYoutubeId(link) {
    try {
      const parsedUrl = new URL(link)

      if (parsedUrl.pathname.includes("shorts/")) {
        return parsedUrl.pathname.split("shorts/")[1]
      }

      if (parsedUrl.searchParams.get("v")) {
        return parsedUrl.searchParams.get("v")
      }

      if (parsedUrl.hostname === "youtu.be") {
        return parsedUrl.pathname.slice(1)
      }

      return link
    } catch {
      return link
    }
  }

  useEffect(() => {
    async function loadVideos() {
      try {
        const data = await getVideos()
        setVideos(Array.isArray(data) ? data : data?.videos || [])
      } catch {
        setVideos([])
      }
    }

    loadVideos()
  }, [])

  useEffect(() => {
    if (window.YT) {
      return
    }

    const tag = document.createElement("script")
    tag.src = "https://www.youtube.com/iframe_api"
    document.body.appendChild(tag)
  }, [])

  const startSync = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current)
    }

    intervalRef.current = setInterval(() => {
      if (!playerRef.current) {
        return
      }

      const currentTime = playerRef.current.getCurrentTime?.()

      if (typeof currentTime !== "number") {
        return
      }

      const index = subtitles.findIndex(subtitle =>
        currentTime >= subtitle.start && currentTime < subtitle.end
      )

      if (index !== -1) {
        setCurrentSubtitle(subtitles[index].text)
        setCurrentIndex(index)
      } else {
        setCurrentSubtitle("")
        setCurrentIndex(-1)
      }
    }, 200)
  }, [subtitles])

  const onPlayerReady = useCallback(event => {
    event.target.playVideo()
  }, [])

  useEffect(() => {
    if (!selected) {
      return undefined
    }

    function createPlayer() {
      if (playerRef.current) {
        playerRef.current.loadVideoById(getYoutubeId(selected.url))
        return
      }

      playerRef.current = new window.YT.Player("yt-player", {
        videoId: getYoutubeId(selected.url),
        events: {
          onReady: onPlayerReady,
          onStateChange: event => {
            if (event.data === window.YT.PlayerState.PLAYING) {
              startSync()
            }

            if (event.data === window.YT.PlayerState.PAUSED && intervalRef.current) {
              clearInterval(intervalRef.current)
            }
          }
        }
      })
    }

    if (window.YT && window.YT.Player) {
      createPlayer()
    } else {
      window.onYouTubeIframeAPIReady = createPlayer
    }

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current)
      }
    }
  }, [onPlayerReady, selected, startSync])

  async function addVideo() {
    if (!url) {
      return
    }

    try {
      const data = await createVideo({ url })
      const newVideo = data?.video || data

      setVideos(prev => [newVideo, ...prev])
      setUrl("")
    } catch {
      setVideos(prev => [{ id: Date.now(), url }, ...prev])
      setUrl("")
    }
  }

  async function removeVideo(id) {
    try {
      await deleteVideo(id)
    } catch (err) {
      console.error(err)
    }

    setVideos(prev => prev.filter(video => video.id !== id))
  }

  async function handleWordClick(word) {
    const cleanWord = word.replace(/[.,!?]/g, "")

    if (!cleanWord) {
      return
    }

    if (cacheRef.current[cleanWord]) {
      alert(`${cleanWord} = ${cacheRef.current[cleanWord]}`)
      return
    }

    const translated = await translateText(cleanWord)
    cacheRef.current[cleanWord] = translated

    alert(`${cleanWord} = ${translated}`)
    speechSynthesis.speak(new SpeechSynthesisUtterance(cleanWord))
  }

  const words = useMemo(() => currentSubtitle.match(/\b[\w']+\b|[.,!?]/g) || [], [currentSubtitle])

  return (
    <div style={styles.page}>
      <div style={styles.pageGlow} />

      <section style={styles.hero}>
        <div style={styles.heroContent}>
          <span style={styles.eyebrow}>Video lab</span>
          <h1 style={styles.title}>Estude com videos, legenda e traducao por palavra</h1>
          <p style={styles.subtitle}>
            Adicione links do YouTube, abra o player no modo de estudo e toque nas palavras da legenda para ouvir e traduzir rapidamente.
          </p>

          <div style={styles.metricGrid}>
            <Metric icon={VideoIcon} label="Videos salvos" value={videos.length} />
            <Metric icon={Subtitles} label="Legenda ativa" value={currentSubtitle ? "Sim" : "Aguardando"} />
            <Metric icon={Languages} label="Traducao instantanea" value="Disponivel" />
          </div>
        </div>

        <div style={styles.addCard}>
          <div style={styles.addCardTop}>
            <div style={styles.addIcon}>
              <Plus size={18} />
            </div>

            <div>
              <strong style={styles.addTitle}>Novo video</strong>
              <p style={styles.addText}>Cole um link do YouTube para adicionar ao seu painel.</p>
            </div>
          </div>

          <div style={styles.form}>
            <input
              placeholder="Cole link do YouTube"
              value={url}
              onChange={event => setUrl(event.target.value)}
              style={styles.input}
            />

            <button onClick={addVideo} style={styles.addBtn} type="button">
              Add video
            </button>
          </div>
        </div>
      </section>

      {selected && (
        <div style={styles.modal} onClick={() => setSelected(null)}>
          <div style={styles.playerBox} onClick={event => event.stopPropagation()}>
            <div style={styles.playerTop}>
              <div>
                <span style={styles.modalTag}>Player ativo</span>
                <h2 style={styles.modalTitle}>Modo de estudo com legenda</h2>
              </div>

              <button onClick={() => setSelected(null)} style={styles.close} type="button">
                Close
              </button>
            </div>

            <div id="yt-player" style={styles.player} />

            <div style={styles.studyPanel}>
              <div style={styles.subtitleCard}>
                <div style={styles.subtitleHeader}>
                  <span style={styles.subtitleTag}>Legenda atual</span>
                  <span style={styles.subtitleBadge}>
                    {currentIndex >= 0 ? `Bloco ${currentIndex + 1}` : "Aguardando"}
                  </span>
                </div>

                <div style={styles.subtitlePanel}>
                  {words.length === 0 ? (
                    <p style={styles.subtitlePlaceholder}>
                      Dê play no video para começar a acompanhar o trecho atual.
                    </p>
                  ) : (
                    words.map((word, index) => (
                      <span
                        key={`${word}-${index}`}
                        style={styles.word}
                        onClick={() => handleWordClick(word)}
                      >
                        {`${word} `}
                      </span>
                    ))
                  )}
                </div>
              </div>

              <div style={styles.progressWrap}>
                <div style={styles.progressHeader}>
                  <span style={styles.progressTitle}>Linha da legenda</span>
                  <span style={styles.progressMeta}>{subtitles.length} blocos</span>
                </div>

                <div style={styles.progress}>
                  {subtitles.map((subtitle, index) => (
                    <div
                      key={`${subtitle.start}-${index}`}
                      onClick={() => playerRef.current?.seekTo(subtitle.start)}
                      style={{
                        ...styles.segment,
                        background: index === currentIndex
                          ? "linear-gradient(135deg, #2563eb 0%, #0ea5e9 100%)"
                          : "#cbd5e1",
                        cursor: "pointer"
                      }}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <section style={styles.contentCard}>
        <div style={styles.sectionHeader}>
          <div>
            <span style={styles.sectionTag}>Biblioteca</span>
            <h2 style={styles.sectionTitle}>Videos adicionados</h2>
          </div>

          <span style={styles.sectionBadge}>{videos.length} itens</span>
        </div>

        {videos.length === 0 ? (
          <div style={styles.emptyState}>
            <div style={styles.emptyIcon}>
              <PlayCircle size={22} />
            </div>
            <strong style={styles.emptyTitle}>Nenhum video salvo ainda</strong>
            <p style={styles.emptyText}>
              Adicione um link do YouTube para montar sua biblioteca de estudo com video e legenda.
            </p>
          </div>
        ) : (
          <div style={styles.grid}>
            {Array.isArray(videos) && videos.map(video => {
              const videoId = getYoutubeId(video.url)

              return (
                <article key={video.id} style={styles.card}>
                  <div style={styles.thumbnailWrap}>
                    <img
                      src={`https://img.youtube.com/vi/${videoId}/hqdefault.jpg`}
                      alt="Video thumbnail"
                      style={styles.thumbnail}
                      onClick={() => setSelected(video)}
                    />

                    <button
                      style={styles.playButton}
                      onClick={() => setSelected(video)}
                      type="button"
                    >
                      <PlayCircle size={18} />
                      Open study mode
                    </button>
                  </div>

                  <div style={styles.cardFooter}>
                    <div>
                      <strong style={styles.videoTitle}>Video pronto para estudo</strong>
                      <p style={styles.videoText}>Clique para abrir player, legenda e traducao rapida.</p>
                    </div>

                    <button
                      style={styles.deleteBtn}
                      onClick={() => removeVideo(video.id)}
                      type="button"
                    >
                      <Trash2 size={14} />
                      Delete
                    </button>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}

function Metric({ icon: Icon, label, value }) {
  return (
    <div style={styles.metricCard}>
      <div style={styles.metricIcon}>
        <Icon size={16} />
      </div>
      <span style={styles.metricLabel}>{label}</span>
      <strong style={styles.metricValue}>{value}</strong>
    </div>
  )
}

const styles = {
  page: {
    position: "relative",
    display: "flex",
    flexDirection: "column",
    gap: 22,
    padding: 28
  },

  pageGlow: {
    position: "absolute",
    top: -110,
    right: -70,
    width: 280,
    height: 280,
    borderRadius: "50%",
    background: "radial-gradient(circle, rgba(37,99,235,0.15) 0%, rgba(37,99,235,0) 72%)",
    pointerEvents: "none"
  },

  hero: {
    display: "grid",
    gap: 18,
    gridTemplateColumns: "minmax(0, 1.18fr) minmax(300px, 0.82fr)",
    background: "linear-gradient(135deg, #ffffff 0%, #f8fbff 52%, #eef6ff 100%)",
    border: "1px solid rgba(148,163,184,0.16)",
    borderRadius: 28,
    boxShadow: "0 24px 60px rgba(15,23,42,0.08)",
    padding: 24
  },

  heroContent: {
    display: "flex",
    flexDirection: "column",
    gap: 18
  },

  eyebrow: {
    color: "#2563eb",
    fontSize: 12,
    fontWeight: 800,
    letterSpacing: "0.14em",
    textTransform: "uppercase"
  },

  title: {
    color: "#0f172a",
    fontSize: "clamp(28px, 2.3vw, 38px)",
    lineHeight: 1.08,
    margin: "6px 0 10px"
  },

  subtitle: {
    color: "#475569",
    fontSize: 15,
    lineHeight: 1.6,
    margin: 0,
    maxWidth: 640
  },

  metricGrid: {
    display: "grid",
    gap: 14,
    gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))"
  },

  metricCard: {
    background: "rgba(255,255,255,0.82)",
    border: "1px solid rgba(148,163,184,0.14)",
    borderRadius: 20,
    boxShadow: "0 16px 32px rgba(15,23,42,0.06)",
    minHeight: 106,
    padding: 16
  },

  metricIcon: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    width: 34,
    height: 34,
    borderRadius: 12,
    background: "rgba(37,99,235,0.1)",
    color: "#2563eb"
  },

  metricLabel: {
    display: "block",
    color: "#64748b",
    fontSize: 12,
    fontWeight: 700,
    letterSpacing: "0.06em",
    marginTop: 12,
    textTransform: "uppercase"
  },

  metricValue: {
    display: "block",
    color: "#0f172a",
    fontSize: 22,
    lineHeight: 1.15,
    marginTop: 10
  },

  addCard: {
    background: "rgba(15,23,42,0.95)",
    borderRadius: 24,
    boxShadow: "0 24px 44px rgba(15,23,42,0.18)",
    color: "#ffffff",
    display: "flex",
    flexDirection: "column",
    gap: 16,
    padding: 20
  },

  addCardTop: {
    display: "flex",
    alignItems: "flex-start",
    gap: 14
  },

  addIcon: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    width: 40,
    height: 40,
    borderRadius: 14,
    background: "rgba(59,130,246,0.18)",
    color: "#bfdbfe",
    flexShrink: 0
  },

  addTitle: {
    display: "block",
    fontSize: 20
  },

  addText: {
    color: "#cbd5e1",
    fontSize: 13,
    lineHeight: 1.55,
    margin: "6px 0 0"
  },

  form: {
    display: "flex",
    gap: 12
  },

  input: {
    flex: 1,
    minHeight: 52,
    background: "rgba(255,255,255,0.98)",
    border: "1px solid rgba(255,255,255,0.12)",
    borderRadius: 16,
    color: "#0f172a",
    fontSize: 14,
    outline: "none",
    padding: "0 16px"
  },

  addBtn: {
    minHeight: 52,
    background: "linear-gradient(135deg, #2563eb 0%, #0ea5e9 100%)",
    border: "none",
    borderRadius: 16,
    boxShadow: "0 16px 24px rgba(37,99,235,0.18)",
    color: "#ffffff",
    cursor: "pointer",
    fontSize: 14,
    fontWeight: 700,
    minWidth: 132,
    padding: "0 18px"
  },

  contentCard: {
    background: "#ffffff",
    border: "1px solid rgba(148,163,184,0.16)",
    borderRadius: 28,
    boxShadow: "0 18px 40px rgba(15,23,42,0.06)",
    padding: 22
  },

  sectionHeader: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16,
    marginBottom: 18
  },

  sectionTag: {
    color: "#2563eb",
    display: "block",
    fontSize: 12,
    fontWeight: 800,
    letterSpacing: "0.1em",
    textTransform: "uppercase"
  },

  sectionTitle: {
    color: "#0f172a",
    fontSize: 26,
    margin: "6px 0 0"
  },

  sectionBadge: {
    background: "#eff6ff",
    borderRadius: 999,
    color: "#1d4ed8",
    fontSize: 12,
    fontWeight: 700,
    padding: "8px 12px"
  },

  emptyState: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    textAlign: "center",
    minHeight: 280,
    borderRadius: 22,
    border: "1px dashed rgba(148,163,184,0.24)",
    background: "linear-gradient(180deg, #f8fafc 0%, #ffffff 100%)",
    padding: 24
  },

  emptyIcon: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    width: 54,
    height: 54,
    borderRadius: 18,
    background: "rgba(37,99,235,0.08)",
    color: "#2563eb"
  },

  emptyTitle: {
    color: "#0f172a",
    fontSize: 22,
    marginTop: 16
  },

  emptyText: {
    color: "#64748b",
    fontSize: 14,
    lineHeight: 1.6,
    margin: "10px 0 0",
    maxWidth: 360
  },

  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
    gap: 18
  },

  card: {
    background: "linear-gradient(180deg, #ffffff 0%, #f8fafc 100%)",
    border: "1px solid rgba(148,163,184,0.16)",
    borderRadius: 22,
    boxShadow: "0 18px 30px rgba(15,23,42,0.05)",
    overflow: "hidden"
  },

  thumbnailWrap: {
    position: "relative"
  },

  thumbnail: {
    display: "block",
    width: "100%",
    aspectRatio: "16 / 9",
    objectFit: "cover",
    cursor: "pointer"
  },

  playButton: {
    position: "absolute",
    left: 16,
    bottom: 16,
    display: "inline-flex",
    alignItems: "center",
    gap: 8,
    minHeight: 40,
    background: "rgba(15,23,42,0.86)",
    border: "1px solid rgba(255,255,255,0.12)",
    borderRadius: 14,
    color: "#ffffff",
    cursor: "pointer",
    fontSize: 13,
    fontWeight: 700,
    padding: "0 14px"
  },

  cardFooter: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16,
    padding: 16
  },

  videoTitle: {
    color: "#0f172a",
    display: "block",
    fontSize: 16
  },

  videoText: {
    color: "#64748b",
    fontSize: 13,
    lineHeight: 1.55,
    margin: "6px 0 0"
  },

  deleteBtn: {
    display: "inline-flex",
    alignItems: "center",
    gap: 8,
    minHeight: 40,
    background: "#fff1f2",
    border: "1px solid rgba(239,68,68,0.18)",
    borderRadius: 14,
    color: "#dc2626",
    cursor: "pointer",
    fontSize: 13,
    fontWeight: 700,
    padding: "0 14px"
  },

  modal: {
    position: "fixed",
    inset: 0,
    background: "rgba(15,23,42,0.74)",
    backdropFilter: "blur(10px)",
    display: "flex",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
    zIndex: 1000
  },

  playerBox: {
    width: "min(1100px, 100%)",
    maxHeight: "90vh",
    overflowY: "auto",
    background: "linear-gradient(180deg, #ffffff 0%, #f8fafc 100%)",
    border: "1px solid rgba(148,163,184,0.16)",
    borderRadius: 28,
    boxShadow: "0 30px 70px rgba(15,23,42,0.24)",
    padding: 22
  },

  playerTop: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16,
    marginBottom: 18
  },

  modalTag: {
    color: "#2563eb",
    display: "block",
    fontSize: 12,
    fontWeight: 800,
    letterSpacing: "0.1em",
    textTransform: "uppercase"
  },

  modalTitle: {
    color: "#0f172a",
    fontSize: 28,
    margin: "6px 0 0"
  },

  close: {
    minHeight: 42,
    background: "#0f172a",
    border: "none",
    borderRadius: 14,
    color: "#ffffff",
    cursor: "pointer",
    fontSize: 13,
    fontWeight: 700,
    padding: "0 16px"
  },

  player: {
    width: "100%",
    height: 480,
    borderRadius: 22,
    overflow: "hidden"
  },

  studyPanel: {
    display: "grid",
    gap: 16,
    gridTemplateColumns: "1fr",
    marginTop: 18
  },

  subtitleCard: {
    background: "#ffffff",
    border: "1px solid rgba(148,163,184,0.16)",
    borderRadius: 22,
    padding: 18
  },

  subtitleHeader: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16,
    marginBottom: 12
  },

  subtitleTag: {
    color: "#2563eb",
    fontSize: 12,
    fontWeight: 800,
    letterSpacing: "0.1em",
    textTransform: "uppercase"
  },

  subtitleBadge: {
    background: "#eff6ff",
    borderRadius: 999,
    color: "#1d4ed8",
    fontSize: 12,
    fontWeight: 700,
    padding: "8px 12px"
  },

  subtitlePanel: {
    background: "#0f172a",
    borderRadius: 20,
    color: "#ffffff",
    fontSize: 22,
    lineHeight: 1.8,
    minHeight: 110,
    padding: 18,
    textAlign: "center"
  },

  subtitlePlaceholder: {
    color: "#cbd5e1",
    fontSize: 16,
    lineHeight: 1.6,
    margin: 0
  },

  word: {
    cursor: "pointer",
    padding: "3px 4px",
    borderRadius: 8,
    transition: "background 0.2s ease"
  },

  progressWrap: {
    background: "#ffffff",
    border: "1px solid rgba(148,163,184,0.16)",
    borderRadius: 22,
    padding: 18
  },

  progressHeader: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16,
    marginBottom: 12
  },

  progressTitle: {
    color: "#0f172a",
    fontSize: 14,
    fontWeight: 700
  },

  progressMeta: {
    color: "#64748b",
    fontSize: 12,
    fontWeight: 700
  },

  progress: {
    display: "flex",
    gap: 6
  },

  segment: {
    flex: 1,
    height: 8,
    borderRadius: 999
  }
}

export default Videos
