import { useEffect, useState } from "react"

import { apiGet } from "../services/api"

function DashboardStats({ inline = false }) {
  const [stats, setStats] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  useEffect(() => {
    let isMounted = true

    async function loadDashboardStats() {
      try {
        setLoading(true)
        setError("")

        const data = await apiGet("/dashboard/stats")

        if (!isMounted) {
          return
        }

        if (!data) {
          setError("Nao foi possivel carregar o progresso.")
          return
        }

        setStats({
          completed: Number(data.completed || 0),
          remaining: Number(data.remaining || 0),
          total: Number(data.total || 0),
          progress: Number(data.progress || 0)
        })
      } catch (err) {
        console.error("DashboardStats error:", err)

        if (isMounted) {
          setError("Erro ao buscar estatisticas do dashboard.")
        }
      } finally {
        if (isMounted) {
          setLoading(false)
        }
      }
    }

    loadDashboardStats()

    return () => {
      isMounted = false
    }
  }, [])

  if (loading) {
    return (
      <section style={inline ? styles.inlineWrapper : styles.wrapper}>
        <p style={styles.statusText}>Carregando progresso...</p>
      </section>
    )
  }

  if (error) {
    return (
      <section style={inline ? styles.inlineWrapper : styles.wrapper}>
        <p style={styles.errorText}>{error}</p>
      </section>
    )
  }

  if (!stats) {
    return null
  }

  if (inline) {
    return (
      <>
        <StatCard label="Grammar concluida" value={stats.completed} compact />
        <StatCard label="Grammar restante" value={stats.remaining} compact />
        <StatCard label="Progresso grammar" value={`${stats.progress}%`} compact />

        <div style={styles.inlineProgressCard}>
          <div style={styles.progressLabels}>
            <span>Resumo do progresso de grammar</span>
            <span>{stats.completed} de {stats.total}</span>
          </div>

          <div style={styles.progressTrack}>
            <div
              style={{
                ...styles.progressFill,
                width: `${Math.min(Math.max(stats.progress, 0), 100)}%`
              }}
            />
          </div>
        </div>
      </>
    )
  }

  return (
    <section style={styles.wrapper}>
      <div style={styles.header}>
        <div>
          <span style={styles.eyebrow}>Progresso do usuario</span>
          <h3 style={styles.title}>Resumo geral do estudo</h3>
        </div>

        <strong style={styles.progressValue}>{stats.progress}%</strong>
      </div>

      <div style={styles.cardsGrid}>
        <StatCard label="Atividades de grammar concluidas" value={stats.completed} />
        <StatCard label="Atividades de grammar restantes" value={stats.remaining} />
        <StatCard label="Total de atividades de grammar" value={stats.total} />
      </div>

      <div style={styles.progressSection}>
        <div style={styles.progressLabels}>
          <span>Resumo do progresso de grammar</span>
          <span>{stats.completed} de {stats.total}</span>
        </div>

        <div style={styles.progressTrack}>
          <div
            style={{
              ...styles.progressFill,
              width: `${Math.min(Math.max(stats.progress, 0), 100)}%`
            }}
          />
        </div>
      </div>
    </section>
  )
}

function StatCard({ label, value, compact = false }) {
  return (
    <article style={compact ? styles.compactCard : styles.card}>
      <span style={compact ? styles.compactCardLabel : styles.cardLabel}>{label}</span>
      <strong style={compact ? styles.compactCardValue : styles.cardValue}>{value}</strong>
    </article>
  )
}

const styles = {
  wrapper: {
    background: "linear-gradient(135deg, #ffffff 0%, #f4f8ff 100%)",
    border: "1px solid #dbe7ff",
    borderRadius: 18,
    boxShadow: "0 14px 32px rgba(15, 23, 42, 0.08)",
    marginTop: 24,
    padding: 24
  },

  inlineWrapper: {
    background: "#ffffff",
    border: "1px solid rgba(148,163,184,0.18)",
    borderRadius: 18,
    boxShadow: "0 18px 32px rgba(15,23,42,0.08)",
    padding: 14
  },

  header: {
    alignItems: "center",
    display: "flex",
    gap: 16,
    justifyContent: "space-between",
    marginBottom: 20
  },

  eyebrow: {
    color: "#4f46e5",
    display: "block",
    fontSize: 12,
    fontWeight: 700,
    letterSpacing: "0.08em",
    textTransform: "uppercase"
  },

  title: {
    color: "#0f172a",
    fontSize: 24,
    margin: "6px 0 0"
  },

  progressValue: {
    color: "#1d4ed8",
    fontSize: 28
  },

  cardsGrid: {
    display: "grid",
    gap: 16,
    gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))"
  },

  card: {
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: 14,
    padding: 18
  },

  compactCard: {
    background: "#ffffff",
    border: "1px solid rgba(148,163,184,0.18)",
    borderRadius: 18,
    minHeight: 92,
    padding: 14
  },

  cardLabel: {
    color: "#475569",
    display: "block",
    fontSize: 14,
    marginBottom: 8
  },

  cardValue: {
    color: "#0f172a",
    fontSize: 30,
    lineHeight: 1
  },

  compactCardLabel: {
    color: "#475569",
    display: "block",
    fontSize: 11,
    fontWeight: 700,
    letterSpacing: "0.04em",
    lineHeight: 1.3,
    marginBottom: 6
  },

  compactCardValue: {
    color: "#0f172a",
    fontSize: 24,
    fontWeight: 700,
    lineHeight: 1
  },

  inlineProgressCard: {
    background: "#ffffff",
    border: "1px solid rgba(148,163,184,0.18)",
    borderRadius: 18,
    display: "flex",
    flexDirection: "column",
    gap: 8,
    gridColumn: "1 / -1",
    padding: 14
  },

  progressSection: {
    marginTop: 24
  },

  progressLabels: {
    color: "#334155",
    display: "flex",
    fontSize: 12,
    justifyContent: "space-between",
    marginBottom: 8
  },

  progressTrack: {
    background: "#e2e8f0",
    borderRadius: 999,
    height: 10,
    overflow: "hidden",
    width: "100%"
  },

  progressFill: {
    background: "linear-gradient(90deg, #2563eb 0%, #06b6d4 100%)",
    borderRadius: 999,
    height: "100%",
    transition: "width 0.3s ease"
  },

  statusText: {
    color: "#334155",
    margin: 0
  },

  errorText: {
    color: "#b91c1c",
    margin: 0
  }
}

export default DashboardStats

// Exemplo de plug-in sem mudar a logica existente:
// import DashboardStats from "../components/DashboardStats"
// <DashboardStats inline />
