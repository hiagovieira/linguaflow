import { useCallback, useEffect, useState } from "react"
import { useNavigate } from "react-router-dom"
import { BookOpen, FolderPlus, Layers3, Plus, Trash2 } from "lucide-react"

import { createDeck, deleteDeck, getDecks } from "../services/api"

function Decks() {
  const navigate = useNavigate()

  const [decks, setDecks] = useState([])
  const [name, setName] = useState("")
  const [creating, setCreating] = useState(false)

  const loadDecks = useCallback(async () => {
    try {
      const data = await getDecks()
      setDecks(data?.decks || data || [])
    } catch (err) {
      console.error(err)
      setDecks([])
    }
  }, [])

  useEffect(() => {
    async function load() {
      await loadDecks()
    }

    load()
  }, [loadDecks])

  async function handleCreate() {
    if (!name.trim() || creating) {
      if (!name.trim()) {
        alert("Enter deck name")
      }

      return
    }

    setCreating(true)

    try {
      await createDeck({ name })
      setName("")
      await loadDecks()
    } finally {
      setCreating(false)
    }
  }

  async function removeDeck(id) {
    if (!window.confirm("Delete this deck?")) {
      return
    }

    await deleteDeck(id)
    await loadDecks()
  }

  const totalDecks = decks.length

  return (
    <div style={styles.page}>
      <div style={styles.pageGlow} />

      <section style={styles.hero}>
        <div style={styles.heroContent}>
          <span style={styles.eyebrow}>Deck manager</span>
          <h1 style={styles.title}>Organize seus decks com mais clareza</h1>
          <p style={styles.subtitle}>
            Crie novas colecoes, acesse rapidamente o estudo e mantenha seus cards separados por tema, objetivo ou nivel.
          </p>

          <div style={styles.metricsRow}>
            <Metric icon={Layers3} label="Decks ativos" value={totalDecks} />
            <Metric
              icon={BookOpen}
              label="Pronto para estudar"
              value={totalDecks > 0 ? "Sim" : "Crie o primeiro"}
            />
          </div>
        </div>

        <div style={styles.createCard}>
          <div style={styles.createHeader}>
            <div style={styles.createIcon}>
              <FolderPlus size={18} />
            </div>

            <div>
              <strong style={styles.createTitle}>Novo deck</strong>
              <p style={styles.createText}>Adicione uma nova colecao sem sair desta tela.</p>
            </div>
          </div>

          <div style={styles.createRow}>
            <input
              placeholder="New deck name"
              value={name}
              onChange={event => setName(event.target.value)}
              style={styles.input}
            />

            <button onClick={handleCreate} style={styles.createBtn} type="button">
              <Plus size={16} />
              {creating ? "Creating..." : "Create deck"}
            </button>
          </div>
        </div>
      </section>

      <section style={styles.contentCard}>
        <div style={styles.sectionHeader}>
          <div>
            <span style={styles.sectionTag}>Biblioteca</span>
            <h2 style={styles.sectionTitle}>Seus decks</h2>
          </div>

          <span style={styles.sectionBadge}>{totalDecks} colecoes</span>
        </div>

        {totalDecks === 0 ? (
          <div style={styles.emptyState}>
            <div style={styles.emptyIcon}>
              <Layers3 size={22} />
            </div>
            <strong style={styles.emptyTitle}>Nenhum deck cadastrado</strong>
            <p style={styles.emptyText}>
              Comece criando uma colecao para organizar seus cards e seguir com estudo ou importacao.
            </p>
          </div>
        ) : (
          <div style={styles.grid}>
            {Array.isArray(decks) && decks.map(deck => (
              <article key={deck.id} style={styles.deckCard}>
                <div style={styles.deckCardTop}>
                  <div style={styles.deckIcon}>
                    <BookOpen size={18} />
                  </div>

                  <span style={styles.deckBadge}>Deck #{deck.id}</span>
                </div>

                <h3 style={styles.deckTitle}>{deck.name}</h3>
                <p style={styles.deckDescription}>
                  Acesse este deck para revisar cards ou adicionar novos itens ao seu fluxo de estudo.
                </p>

                <div style={styles.actionRow}>
                  <button
                    onClick={() => navigate(`/study/${deck.id}`)}
                    style={styles.studyBtn}
                    type="button"
                  >
                    Study
                  </button>

                  <button
                    onClick={() => navigate(`/create?deck=${deck.id}`)}
                    style={styles.addBtn}
                    type="button"
                  >
                    Add card
                  </button>

                  <button
                    onClick={() => removeDeck(deck.id)}
                    style={styles.deleteBtn}
                    type="button"
                  >
                    <Trash2 size={14} />
                    Delete
                  </button>
                </div>
              </article>
            ))}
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
    background: "radial-gradient(circle, rgba(59,130,246,0.15) 0%, rgba(59,130,246,0) 72%)",
    pointerEvents: "none"
  },

  hero: {
    display: "grid",
    gap: 18,
    gridTemplateColumns: "minmax(0, 1.15fr) minmax(300px, 0.85fr)",
    background: "linear-gradient(135deg, #ffffff 0%, #f8fbff 50%, #eef5ff 100%)",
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

  metricsRow: {
    display: "grid",
    gap: 14,
    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))"
  },

  metricCard: {
    background: "rgba(255,255,255,0.82)",
    border: "1px solid rgba(148,163,184,0.14)",
    borderRadius: 20,
    boxShadow: "0 16px 32px rgba(15,23,42,0.06)",
    minHeight: 104,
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

  createCard: {
    background: "rgba(15,23,42,0.95)",
    borderRadius: 24,
    boxShadow: "0 24px 44px rgba(15,23,42,0.18)",
    color: "#ffffff",
    display: "flex",
    flexDirection: "column",
    gap: 16,
    padding: 20
  },

  createHeader: {
    display: "flex",
    alignItems: "flex-start",
    gap: 14
  },

  createIcon: {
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

  createTitle: {
    display: "block",
    fontSize: 20
  },

  createText: {
    color: "#cbd5e1",
    fontSize: 13,
    lineHeight: 1.55,
    margin: "6px 0 0"
  },

  createRow: {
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

  createBtn: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    minHeight: 52,
    background: "linear-gradient(135deg, #2563eb 0%, #0ea5e9 100%)",
    border: "none",
    borderRadius: 16,
    boxShadow: "0 16px 26px rgba(37,99,235,0.2)",
    color: "#ffffff",
    cursor: "pointer",
    fontSize: 14,
    fontWeight: 700,
    minWidth: 150,
    padding: "0 20px"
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
    gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
    gap: 18
  },

  deckCard: {
    background: "linear-gradient(180deg, #ffffff 0%, #f8fafc 100%)",
    border: "1px solid rgba(148,163,184,0.16)",
    borderRadius: 22,
    boxShadow: "0 18px 30px rgba(15,23,42,0.05)",
    padding: 18
  },

  deckCardTop: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 16
  },

  deckIcon: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    width: 40,
    height: 40,
    borderRadius: 14,
    background: "rgba(37,99,235,0.08)",
    color: "#2563eb"
  },

  deckBadge: {
    background: "#f8fafc",
    border: "1px solid rgba(148,163,184,0.14)",
    borderRadius: 999,
    color: "#475569",
    fontSize: 12,
    fontWeight: 700,
    padding: "7px 10px"
  },

  deckTitle: {
    color: "#0f172a",
    fontSize: 22,
    margin: 0
  },

  deckDescription: {
    color: "#64748b",
    fontSize: 14,
    lineHeight: 1.6,
    margin: "10px 0 0"
  },

  actionRow: {
    display: "flex",
    gap: 10,
    marginTop: 18,
    flexWrap: "wrap"
  },

  studyBtn: {
    background: "linear-gradient(135deg, #16a34a 0%, #22c55e 100%)",
    color: "#ffffff",
    border: "none",
    borderRadius: 14,
    cursor: "pointer",
    fontSize: 14,
    fontWeight: 700,
    minHeight: 44,
    padding: "0 16px"
  },

  addBtn: {
    background: "linear-gradient(135deg, #2563eb 0%, #0ea5e9 100%)",
    color: "#ffffff",
    border: "none",
    borderRadius: 14,
    cursor: "pointer",
    fontSize: 14,
    fontWeight: 700,
    minHeight: 44,
    padding: "0 16px"
  },

  deleteBtn: {
    display: "inline-flex",
    alignItems: "center",
    gap: 8,
    background: "#fff1f2",
    color: "#dc2626",
    border: "1px solid rgba(239,68,68,0.18)",
    borderRadius: 14,
    cursor: "pointer",
    fontSize: 14,
    fontWeight: 700,
    minHeight: 44,
    padding: "0 16px"
  }
}

export default Decks
