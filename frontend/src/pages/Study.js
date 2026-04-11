import { useEffect, useMemo, useState } from "react"
import { useNavigate } from "react-router-dom"
import { BookOpen, CheckCircle2, Clock3, Layers3 } from "lucide-react"

import { getCards, getDecks } from "../services/api"

function Study() {
  const navigate = useNavigate()

  const [decks, setDecks] = useState([])
  const [stats, setStats] = useState({})
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function load() {
      try {
        const decksData = await getDecks()

        const decksList = Array.isArray(decksData?.decks)
          ? decksData.decks
          : Array.isArray(decksData)
            ? decksData
            : []

        setDecks(decksList)

        const today = new Date()
        const statsEntries = await Promise.all(
          decksList.map(async deck => {
            const response = await getCards(deck.id)
            const cards = response?.cards || response || []

            const due = cards.filter(card => {
              if (!card.due_date) {
                return true
              }

              return new Date(card.due_date) <= today
            })

            return [
              deck.id,
              {
                total: cards.length,
                due: due.length
              }
            ]
          })
        )

        setStats(Object.fromEntries(statsEntries))
      } catch (err) {
        console.error("LOAD ERROR:", err)
        setDecks([])
        setStats({})
      } finally {
        setLoading(false)
      }
    }

    load()
  }, [])

  const summary = useMemo(() => {
    return decks.reduce((accumulator, deck) => {
      const deckStats = stats[deck.id] || { total: 0, due: 0 }

      return {
        totalDecks: accumulator.totalDecks + 1,
        totalCards: accumulator.totalCards + deckStats.total,
        dueCards: accumulator.dueCards + deckStats.due
      }
    }, {
      totalDecks: 0,
      totalCards: 0,
      dueCards: 0
    })
  }, [decks, stats])

  const completedCards = Math.max(0, summary.totalCards - summary.dueCards)

  return (
    <div style={styles.page}>
      <div style={styles.pageGlow} />

      <section style={styles.hero}>
        <div style={styles.heroContent}>
          <span style={styles.eyebrow}>Study hub</span>
          <h1 style={styles.title}>Escolha o deck certo para continuar estudando</h1>
          <p style={styles.subtitle}>
            Veja rapidamente o que esta pronto para revisao, acompanhe o progresso por deck e entre direto no fluxo de estudo.
          </p>

          <div style={styles.heroMetrics}>
            <SummaryCard icon={Layers3} label="Decks disponiveis" value={summary.totalDecks} />
            <SummaryCard icon={Clock3} label="Cards para hoje" value={summary.dueCards} />
            <SummaryCard icon={CheckCircle2} label="Ja em dia" value={completedCards} />
          </div>
        </div>

        <div style={styles.heroAside}>
          <div style={styles.heroAsideHeader}>
            <span style={styles.heroAsideTag}>Foco do dia</span>
            <strong style={styles.heroAsideValue}>
              {summary.dueCards > 0 ? `${summary.dueCards} revisoes aguardando` : "Tudo em ordem"}
            </strong>
          </div>

          <p style={styles.heroAsideText}>
            {summary.dueCards > 0
              ? "Comece pelos decks com maior numero de cards pendentes para manter o ritmo."
              : "Seu estudo esta organizado. Aproveite para adicionar novos cards ou revisar outro modulo."}
          </p>

          <div style={styles.heroAsideMiniGrid}>
            <MiniStat label="Base total" value={summary.totalCards} />
            <MiniStat
              label="Cobertura"
              value={summary.totalCards > 0 ? `${Math.round((completedCards / summary.totalCards) * 100)}%` : "0%"}
            />
          </div>
        </div>
      </section>

      <section style={styles.contentCard}>
        <div style={styles.sectionHeader}>
          <div>
            <span style={styles.sectionTag}>Lista de estudo</span>
            <h2 style={styles.sectionTitle}>Decks prontos para revisao</h2>
          </div>

          <span style={styles.sectionBadge}>
            {loading ? "Carregando" : `${summary.totalDecks} decks`}
          </span>
        </div>

        {loading && (
          <div style={styles.loadingState}>Loading decks...</div>
        )}

        {!loading && decks.length === 0 && (
          <div style={styles.emptyState}>
            <div style={styles.emptyIcon}>
              <BookOpen size={22} />
            </div>
            <strong style={styles.emptyTitle}>Nenhum deck encontrado</strong>
            <p style={styles.emptyText}>
              Assim que voce criar um deck, ele vai aparecer aqui para iniciar ou retomar os estudos.
            </p>
          </div>
        )}

        {!loading && decks.length > 0 && (
          <div style={styles.grid}>
            {decks.map(deck => {
              const deckStats = stats[deck.id] || { total: 0, due: 0 }
              const progress = Math.max(
                0,
                Math.min(
                  100,
                  deckStats.total === 0
                    ? 0
                    : ((deckStats.total - deckStats.due) / deckStats.total) * 100
                )
              )

              return (
                <article
                  key={deck.id}
                  style={styles.card}
                  onClick={() => navigate(`/study/${deck.id}`)}
                >
                  <div style={styles.cardTop}>
                    <div style={styles.cardIcon}>
                      <BookOpen size={18} />
                    </div>

                    <span style={styles.cardBadge}>Deck #{deck.id}</span>
                  </div>

                  <h3 style={styles.cardTitle}>{deck.name}</h3>
                  <p style={styles.cardText}>
                    {deckStats.total} cards cadastrados e {deckStats.due} prontos para revisar hoje.
                  </p>

                  <div style={styles.statRow}>
                    <DeckPill label="Total" value={deckStats.total} tone="neutral" />
                    <DeckPill label="Hoje" value={deckStats.due} tone={deckStats.due > 0 ? "warning" : "success"} />
                  </div>

                  <div style={styles.progressBlock}>
                    <div style={styles.progressLabelRow}>
                      <span style={styles.progressLabel}>Progresso do deck</span>
                      <strong style={styles.progressValue}>{Math.round(progress)}%</strong>
                    </div>

                    <div style={styles.progressBar}>
                      <div
                        style={{
                          ...styles.progressFill,
                          width: `${progress}%`
                        }}
                      />
                    </div>
                  </div>

                  <button style={styles.studyBtn} type="button">
                    Continue study
                  </button>
                </article>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}

function SummaryCard({ icon: Icon, label, value }) {
  return (
    <div style={styles.summaryCard}>
      <div style={styles.summaryIcon}>
        <Icon size={16} />
      </div>
      <span style={styles.summaryLabel}>{label}</span>
      <strong style={styles.summaryValue}>{value}</strong>
    </div>
  )
}

function MiniStat({ label, value }) {
  return (
    <div style={styles.miniStat}>
      <span style={styles.miniStatLabel}>{label}</span>
      <strong style={styles.miniStatValue}>{value}</strong>
    </div>
  )
}

function DeckPill({ label, value, tone }) {
  const toneStyle = pillTones[tone] || pillTones.neutral

  return (
    <div
      style={{
        ...styles.deckPill,
        ...toneStyle
      }}
    >
      <span style={styles.deckPillLabel}>{label}</span>
      <strong style={styles.deckPillValue}>{value}</strong>
    </div>
  )
}

const pillTones = {
  neutral: {
    background: "#f8fafc",
    borderColor: "rgba(148,163,184,0.16)",
    color: "#0f172a"
  },
  warning: {
    background: "#fff7ed",
    borderColor: "rgba(249,115,22,0.18)",
    color: "#c2410c"
  },
  success: {
    background: "#ecfdf5",
    borderColor: "rgba(34,197,94,0.18)",
    color: "#15803d"
  }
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
    top: -100,
    right: -70,
    width: 280,
    height: 280,
    borderRadius: "50%",
    background: "radial-gradient(circle, rgba(37,99,235,0.14) 0%, rgba(37,99,235,0) 72%)",
    pointerEvents: "none"
  },

  hero: {
    display: "grid",
    gap: 18,
    gridTemplateColumns: "minmax(0, 1.18fr) minmax(280px, 0.82fr)",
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

  heroMetrics: {
    display: "grid",
    gap: 14,
    gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))"
  },

  summaryCard: {
    background: "rgba(255,255,255,0.82)",
    border: "1px solid rgba(148,163,184,0.14)",
    borderRadius: 20,
    boxShadow: "0 16px 32px rgba(15,23,42,0.06)",
    minHeight: 106,
    padding: 16
  },

  summaryIcon: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    width: 34,
    height: 34,
    borderRadius: 12,
    background: "rgba(37,99,235,0.1)",
    color: "#2563eb"
  },

  summaryLabel: {
    display: "block",
    color: "#64748b",
    fontSize: 12,
    fontWeight: 700,
    letterSpacing: "0.06em",
    marginTop: 12,
    textTransform: "uppercase"
  },

  summaryValue: {
    display: "block",
    color: "#0f172a",
    fontSize: 22,
    lineHeight: 1.15,
    marginTop: 10
  },

  heroAside: {
    background: "rgba(15,23,42,0.95)",
    borderRadius: 24,
    boxShadow: "0 24px 44px rgba(15,23,42,0.18)",
    color: "#ffffff",
    display: "flex",
    flexDirection: "column",
    gap: 16,
    padding: 20
  },

  heroAsideHeader: {
    display: "flex",
    flexDirection: "column",
    gap: 10
  },

  heroAsideTag: {
    color: "#93c5fd",
    fontSize: 12,
    fontWeight: 800,
    letterSpacing: "0.08em",
    textTransform: "uppercase"
  },

  heroAsideValue: {
    display: "block",
    fontSize: 24,
    lineHeight: 1.15
  },

  heroAsideText: {
    color: "#cbd5e1",
    fontSize: 13,
    lineHeight: 1.6,
    margin: 0
  },

  heroAsideMiniGrid: {
    display: "grid",
    gap: 12,
    gridTemplateColumns: "repeat(2, minmax(0, 1fr))"
  },

  miniStat: {
    background: "rgba(255,255,255,0.08)",
    border: "1px solid rgba(255,255,255,0.08)",
    borderRadius: 18,
    padding: 14
  },

  miniStatLabel: {
    color: "#cbd5e1",
    display: "block",
    fontSize: 11,
    fontWeight: 700,
    letterSpacing: "0.08em",
    textTransform: "uppercase"
  },

  miniStatValue: {
    display: "block",
    fontSize: 22,
    lineHeight: 1.15,
    marginTop: 10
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

  loadingState: {
    color: "#475569",
    fontSize: 15,
    padding: "24px 0"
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
    maxWidth: 380
  },

  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
    gap: 18
  },

  card: {
    background: "linear-gradient(180deg, #ffffff 0%, #f8fafc 100%)",
    border: "1px solid rgba(148,163,184,0.16)",
    borderRadius: 22,
    boxShadow: "0 18px 30px rgba(15,23,42,0.05)",
    cursor: "pointer",
    padding: 18
  },

  cardTop: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 16
  },

  cardIcon: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    width: 40,
    height: 40,
    borderRadius: 14,
    background: "rgba(37,99,235,0.08)",
    color: "#2563eb"
  },

  cardBadge: {
    background: "#f8fafc",
    border: "1px solid rgba(148,163,184,0.14)",
    borderRadius: 999,
    color: "#475569",
    fontSize: 12,
    fontWeight: 700,
    padding: "7px 10px"
  },

  cardTitle: {
    color: "#0f172a",
    fontSize: 22,
    margin: 0
  },

  cardText: {
    color: "#64748b",
    fontSize: 14,
    lineHeight: 1.6,
    margin: "10px 0 0"
  },

  statRow: {
    display: "flex",
    gap: 10,
    flexWrap: "wrap",
    marginTop: 16
  },

  deckPill: {
    alignItems: "center",
    border: "1px solid rgba(148,163,184,0.16)",
    borderRadius: 999,
    display: "inline-flex",
    gap: 8,
    minHeight: 34,
    padding: "0 12px"
  },

  deckPillLabel: {
    fontSize: 12,
    fontWeight: 700,
    opacity: 0.78
  },

  deckPillValue: {
    fontSize: 13,
    fontWeight: 800
  },

  progressBlock: {
    marginTop: 18
  },

  progressLabelRow: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 10
  },

  progressLabel: {
    color: "#64748b",
    fontSize: 12,
    fontWeight: 700,
    letterSpacing: "0.05em",
    textTransform: "uppercase"
  },

  progressValue: {
    color: "#0f172a",
    fontSize: 13
  },

  progressBar: {
    height: 10,
    background: "#e2e8f0",
    borderRadius: 999,
    overflow: "hidden"
  },

  progressFill: {
    height: "100%",
    background: "linear-gradient(135deg, #2563eb 0%, #0ea5e9 100%)",
    borderRadius: 999
  },

  studyBtn: {
    marginTop: 18,
    width: "100%",
    minHeight: 48,
    background: "linear-gradient(135deg, #2563eb 0%, #0ea5e9 100%)",
    border: "none",
    borderRadius: 16,
    boxShadow: "0 16px 24px rgba(37,99,235,0.16)",
    color: "#ffffff",
    cursor: "pointer",
    fontSize: 14,
    fontWeight: 700
  }
}

export default Study
