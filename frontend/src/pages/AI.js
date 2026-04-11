import { useState } from "react"
import { BrainCircuit, FileText, Layers3, Sparkles, Wand2 } from "lucide-react"

import { generateAI } from "../services/api"

function AI() {
  const [text, setText] = useState("")
  const [cards, setCards] = useState([])
  const [isGenerating, setIsGenerating] = useState(false)

  async function generate() {
    if (!text.trim() || isGenerating) {
      return
    }

    setIsGenerating(true)

    try {
      const data = await generateAI(text)

      if (data.cards) {
        setCards(data.cards)
      } else {
        setCards([])
      }
    } catch (error) {
      console.error(error)
      setCards([])
    } finally {
      setIsGenerating(false)
    }
  }

  return (
    <div style={styles.page}>
      <div style={styles.pageGlow} />

      <section style={styles.hero}>
        <div style={styles.heroContent}>
          <span style={styles.eyebrow}>AI Generator</span>
          <h1 style={styles.title}>Transforme texto em flashcards prontos para estudo</h1>
          <p style={styles.subtitle}>
            Cole um texto em ingles e gere rapidamente pares de frente e verso para revisar no seu ritmo.
          </p>

          <div style={styles.heroMetrics}>
            <StatCard
              icon={FileText}
              label="Texto recebido"
              value={text.trim() ? `${text.trim().length} caracteres` : "Aguardando"}
            />
            <StatCard
              icon={Layers3}
              label="Cards gerados"
              value={`${cards.length} itens`}
            />
            <StatCard
              icon={BrainCircuit}
              label="Fluxo"
              value={isGenerating ? "Processando" : "Pronto"}
            />
          </div>
        </div>

        <div style={styles.heroAside}>
          <div style={styles.heroAsideCard}>
            <div style={styles.heroAsideIcon}>
              <Wand2 size={18} />
            </div>
            <strong style={styles.heroAsideTitle}>Geracao focada</strong>
            <p style={styles.heroAsideText}>
              O sistema usa o seu texto como base e organiza a saida em cards simples para facilitar a revisao.
            </p>
          </div>

          <div style={styles.helperList}>
            <HelperItem
              title="Melhor resultado"
              text="Cole paragrafos curtos ou textos com vocabulario relevante."
            />
            <HelperItem
              title="Uso ideal"
              text="Depois da geracao, revise os pares e leve os melhores para seus decks."
            />
          </div>
        </div>
      </section>

      <section style={styles.workspace}>
        <div style={styles.editorCard}>
          <div style={styles.sectionHeader}>
            <div>
              <span style={styles.sectionTag}>Entrada</span>
              <h2 style={styles.sectionTitle}>Texto base</h2>
            </div>

            <span style={styles.sectionBadge}>
              {text.trim() ? `${text.trim().split(/\s+/).length} palavras` : "Sem conteudo"}
            </span>
          </div>

          <textarea
            placeholder="Cole aqui um texto em ingles para transformar em flashcards..."
            value={text}
            onChange={event => setText(event.target.value)}
            rows={10}
            style={styles.textarea}
          />

          <div style={styles.editorFooter}>
            <p style={styles.editorHint}>
              Use conteudo curto e claro para gerar cards mais objetivos.
            </p>

            <button
              onClick={generate}
              disabled={!text.trim() || isGenerating}
              style={{
                ...styles.generateButton,
                ...((!text.trim() || isGenerating) ? styles.generateButtonDisabled : {})
              }}
              type="button"
            >
              <Sparkles size={16} />
              {isGenerating ? "Gerando..." : "Gerar flashcards"}
            </button>
          </div>
        </div>

        <div style={styles.resultsCard}>
          <div style={styles.sectionHeader}>
            <div>
              <span style={styles.sectionTag}>Saida</span>
              <h2 style={styles.sectionTitle}>Cards sugeridos</h2>
            </div>

            <span style={styles.sectionBadge}>{cards.length} resultados</span>
          </div>

          {cards.length === 0 ? (
            <div style={styles.emptyState}>
              <div style={styles.emptyIcon}>
                <Layers3 size={22} />
              </div>
              <strong style={styles.emptyTitle}>Nenhum card gerado ainda</strong>
              <p style={styles.emptyText}>
                Cole um texto e execute a geracao para visualizar os pares de estudo aqui.
              </p>
            </div>
          ) : (
            <div style={styles.resultsGrid}>
              {cards.map((card, index) => (
                <article key={index} style={styles.card}>
                  <div style={styles.cardHeader}>
                    <span style={styles.cardIndex}>Card {index + 1}</span>
                  </div>

                  <div style={styles.cardBlock}>
                    <span style={styles.cardLabel}>Front</span>
                    <p style={styles.cardText}>{card.front}</p>
                  </div>

                  <div style={styles.cardDivider} />

                  <div style={styles.cardBlock}>
                    <span style={styles.cardLabel}>Back</span>
                    <p style={styles.cardText}>{card.back}</p>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  )
}

function StatCard({ icon: Icon, label, value }) {
  return (
    <div style={styles.statCard}>
      <div style={styles.statIcon}>
        <Icon size={16} />
      </div>
      <span style={styles.statLabel}>{label}</span>
      <strong style={styles.statValue}>{value}</strong>
    </div>
  )
}

function HelperItem({ title, text }) {
  return (
    <div style={styles.helperItem}>
      <strong style={styles.helperTitle}>{title}</strong>
      <p style={styles.helperText}>{text}</p>
    </div>
  )
}

const styles = {
  page: {
    position: "relative",
    display: "flex",
    flexDirection: "column",
    gap: 24,
    padding: 28
  },

  pageGlow: {
    position: "absolute",
    top: -90,
    right: -60,
    width: 280,
    height: 280,
    borderRadius: "50%",
    background: "radial-gradient(circle, rgba(37,99,235,0.16) 0%, rgba(37,99,235,0) 72%)",
    pointerEvents: "none"
  },

  hero: {
    position: "relative",
    display: "grid",
    gap: 18,
    gridTemplateColumns: "minmax(0, 1.2fr) minmax(280px, 0.8fr)",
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
    fontSize: "clamp(28px, 2.4vw, 40px)",
    lineHeight: 1.05,
    margin: "6px 0 10px"
  },

  subtitle: {
    color: "#475569",
    fontSize: 15,
    lineHeight: 1.65,
    margin: 0,
    maxWidth: 640
  },

  heroMetrics: {
    display: "grid",
    gap: 14,
    gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))"
  },

  statCard: {
    background: "rgba(255,255,255,0.78)",
    border: "1px solid rgba(148,163,184,0.14)",
    borderRadius: 20,
    boxShadow: "0 16px 32px rgba(15,23,42,0.06)",
    minHeight: 108,
    padding: 16
  },

  statIcon: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    width: 34,
    height: 34,
    borderRadius: 12,
    background: "rgba(37,99,235,0.1)",
    color: "#2563eb"
  },

  statLabel: {
    display: "block",
    color: "#64748b",
    fontSize: 12,
    fontWeight: 700,
    letterSpacing: "0.06em",
    marginTop: 12,
    textTransform: "uppercase"
  },

  statValue: {
    display: "block",
    color: "#0f172a",
    fontSize: 22,
    lineHeight: 1.15,
    marginTop: 10
  },

  heroAside: {
    display: "flex",
    flexDirection: "column",
    gap: 14
  },

  heroAsideCard: {
    background: "rgba(15,23,42,0.94)",
    borderRadius: 22,
    boxShadow: "0 20px 44px rgba(15,23,42,0.18)",
    color: "#ffffff",
    minHeight: 150,
    padding: 18
  },

  heroAsideIcon: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    width: 38,
    height: 38,
    borderRadius: 14,
    background: "rgba(59,130,246,0.18)",
    color: "#bfdbfe"
  },

  heroAsideTitle: {
    display: "block",
    fontSize: 22,
    lineHeight: 1.15,
    marginTop: 16
  },

  heroAsideText: {
    color: "#cbd5e1",
    fontSize: 13,
    lineHeight: 1.6,
    margin: "10px 0 0"
  },

  helperList: {
    display: "grid",
    gap: 12
  },

  helperItem: {
    background: "#ffffff",
    border: "1px solid rgba(148,163,184,0.16)",
    borderRadius: 18,
    boxShadow: "0 16px 28px rgba(15,23,42,0.05)",
    padding: 16
  },

  helperTitle: {
    color: "#0f172a",
    display: "block",
    fontSize: 15
  },

  helperText: {
    color: "#64748b",
    fontSize: 13,
    lineHeight: 1.55,
    margin: "8px 0 0"
  },

  workspace: {
    display: "grid",
    gap: 20,
    gridTemplateColumns: "minmax(0, 0.95fr) minmax(0, 1.05fr)"
  },

  editorCard: {
    background: "#ffffff",
    border: "1px solid rgba(148,163,184,0.16)",
    borderRadius: 26,
    boxShadow: "0 18px 40px rgba(15,23,42,0.06)",
    padding: 22
  },

  resultsCard: {
    background: "#ffffff",
    border: "1px solid rgba(148,163,184,0.16)",
    borderRadius: 26,
    boxShadow: "0 18px 40px rgba(15,23,42,0.06)",
    padding: 22
  },

  sectionHeader: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16,
    marginBottom: 16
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
    padding: "8px 12px",
    whiteSpace: "nowrap"
  },

  textarea: {
    width: "100%",
    minHeight: 280,
    resize: "vertical",
    borderRadius: 20,
    border: "1px solid #dbe4f0",
    background: "linear-gradient(180deg, #ffffff 0%, #f8fafc 100%)",
    color: "#0f172a",
    fontSize: 15,
    lineHeight: 1.7,
    outline: "none",
    padding: 18
  },

  editorFooter: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 14,
    marginTop: 16
  },

  editorHint: {
    color: "#64748b",
    fontSize: 13,
    lineHeight: 1.5,
    margin: 0,
    maxWidth: 360
  },

  generateButton: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    minWidth: 190,
    background: "linear-gradient(135deg, #2563eb 0%, #0ea5e9 100%)",
    border: "none",
    borderRadius: 16,
    boxShadow: "0 18px 28px rgba(37,99,235,0.18)",
    color: "#ffffff",
    cursor: "pointer",
    fontSize: 14,
    fontWeight: 700,
    minHeight: 52,
    padding: "0 22px"
  },

  generateButtonDisabled: {
    cursor: "not-allowed",
    opacity: 0.6,
    boxShadow: "none"
  },

  emptyState: {
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    justifyContent: "center",
    textAlign: "center",
    minHeight: 320,
    borderRadius: 22,
    border: "1px dashed rgba(148,163,184,0.26)",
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

  resultsGrid: {
    display: "grid",
    gap: 14,
    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))"
  },

  card: {
    background: "linear-gradient(180deg, #ffffff 0%, #f8fafc 100%)",
    border: "1px solid rgba(148,163,184,0.16)",
    borderRadius: 20,
    boxShadow: "0 16px 28px rgba(15,23,42,0.05)",
    padding: 18
  },

  cardHeader: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14
  },

  cardIndex: {
    background: "#eff6ff",
    borderRadius: 999,
    color: "#1d4ed8",
    fontSize: 12,
    fontWeight: 700,
    padding: "6px 10px"
  },

  cardBlock: {
    display: "flex",
    flexDirection: "column",
    gap: 8
  },

  cardLabel: {
    color: "#64748b",
    fontSize: 11,
    fontWeight: 800,
    letterSpacing: "0.08em",
    textTransform: "uppercase"
  },

  cardText: {
    color: "#0f172a",
    fontSize: 15,
    lineHeight: 1.55,
    margin: 0
  },

  cardDivider: {
    height: 1,
    background: "rgba(148,163,184,0.2)",
    margin: "14px 0"
  }
}

export default AI
