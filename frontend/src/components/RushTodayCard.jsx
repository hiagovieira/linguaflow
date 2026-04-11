import { useEffect, useState } from "react"

import { getRushStats } from "../services/api"

function RushTodayCard() {
  const [stats, setStats] = useState({
    sessions_today: 0,
    combo: 0
  })

  useEffect(() => {
    let isMounted = true

    async function loadRushStats() {
      try {
        const data = await getRushStats()

        if (!isMounted || !data) {
          return
        }

        setStats({
          sessions_today: Number(data.sessions_today || 0),
          combo: Number(data.combo || 0)
        })
      } catch (err) {
        console.error("RushTodayCard error:", err)
      }
    }

    loadRushStats()

    return () => {
      isMounted = false
    }
  }, [])

  return (
    <div style={styles.card}>
      <span style={styles.accent} />
      <h4 style={styles.title}>Modo Rush hoje</h4>

      <div style={styles.row}>
        <span style={styles.label}>Sessoes</span>
        <strong style={styles.value}>{stats.sessions_today}</strong>
      </div>

      <div style={styles.row}>
        <span style={styles.label}>Combo</span>
        <strong style={styles.value}>{stats.combo}</strong>
      </div>
    </div>
  )
}

const styles = {
  card: {
    position: "relative",
    background: "#fff",
    padding: 14,
    borderRadius: 18,
    border: "1px solid rgba(16,185,129,0.18)",
    boxShadow: "0 18px 32px rgba(15,23,42,0.08)",
    minHeight: 92,
    overflow: "hidden"
  },

  accent: {
    display: "block",
    width: 42,
    height: 5,
    borderRadius: 999,
    background: "linear-gradient(135deg, #10b981 0%, #22c55e 100%)",
    marginBottom: 10
  },

  title: {
    color: "#475569",
    fontSize: 13,
    fontWeight: 600,
    marginBottom: 8
  },

  row: {
    alignItems: "center",
    display: "flex",
    justifyContent: "space-between",
    marginTop: 6
  },

  label: {
    color: "#64748b",
    fontSize: 13
  },

  value: {
    color: "#0f172a",
    fontSize: 20
  }
}

export default RushTodayCard
