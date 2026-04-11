import { useCallback, useEffect, useState } from "react"
import { FileUp, Layers3, PencilLine, PlusCircle, UploadCloud } from "lucide-react"

import { createCard, getDecks } from "../services/api"

function CreateCard() {
  const [verb, setVerb] = useState("")
  const [example, setExample] = useState("")
  const [translation, setTranslation] = useState("")
  const [deckId, setDeckId] = useState("")
  const [decks, setDecks] = useState([])

  const [bulk, setBulk] = useState("")
  const [preview, setPreview] = useState([])

  const loadDecks = useCallback(async () => {
    try {
      const data = await getDecks()

      if (!data) {
        alert("Session expired. Please login again.")
        setDecks([])
        return
      }

      const safeDecks = Array.isArray(data)
        ? data
        : Array.isArray(data.decks)
          ? data.decks
          : []

      setDecks(safeDecks)
    } catch (err) {
      console.error("Erro ao carregar decks:", err)
      setDecks([])
    }
  }, [])

  useEffect(() => {
    async function load() {
      await loadDecks()
    }

    load()
  }, [loadDecks])

  async function handleSave() {
    if (!verb || !translation || !deckId) {
      alert("Fill all fields")
      return
    }

    await createCard({
      verb,
      example,
      translation,
      deck_id: deckId
    })

    setVerb("")
    setExample("")
    setTranslation("")
  }

  function handlePreview() {
    const lines = bulk.split("\n").filter(Boolean)

    const parsed = lines.map(line => {
      const [parsedVerb = "", parsedExample = "", parsedTranslation = ""] = line.split("\t")

      return {
        verb: parsedVerb,
        example: parsedExample,
        translation: parsedTranslation
      }
    })

    setPreview(parsed)
  }

  function handleFileUpload(event) {
    const file = event.target.files[0]

    if (!file) {
      return
    }

    const reader = new FileReader()

    reader.onload = loadEvent => {
      setBulk(loadEvent.target?.result || "")
    }

    reader.readAsText(file)
  }

  async function handleImport() {
    if (!deckId) {
      alert("Select a deck first")
      return
    }

    if (preview.length === 0) {
      alert("Preview first")
      return
    }

    for (const item of preview) {
      await createCard({
        verb: item.verb,
        example: item.example,
        translation: item.translation,
        deck_id: deckId
      })
    }

    alert("Imported successfully")
    setPreview([])
    setBulk("")
  }

  return (
    <div style={styles.page}>
      <div style={styles.pageGlow} />

      <section style={styles.hero}>
        <div style={styles.heroContent}>
          <span style={styles.eyebrow}>Create cards</span>
          <h1 style={styles.title}>Cadastre cards individuais ou importe varios de uma vez</h1>
          <p style={styles.subtitle}>
            Escolha um deck, preencha os campos principais e mantenha sua base de estudo sempre organizada.
          </p>

          <div style={styles.heroMetrics}>
            <Metric icon={Layers3} label="Decks disponiveis" value={decks.length} />
            <Metric icon={PencilLine} label="Preview atual" value={preview.length} />
            <Metric icon={UploadCloud} label="Modo de entrada" value={bulk.trim() ? "Lote" : "Manual"} />
          </div>
        </div>

        <div style={styles.heroAside}>
          <div style={styles.heroAsideIcon}>
            <PlusCircle size={18} />
          </div>
          <strong style={styles.heroAsideTitle}>Fluxo de cadastro</strong>
          <p style={styles.heroAsideText}>
            Use o formulario para cards pontuais e a importacao para acelerar o preenchimento do deck.
          </p>
        </div>
      </section>

      <section style={styles.grid}>
        <div style={styles.cardBox}>
          <div style={styles.sectionHeader}>
            <div>
              <span style={styles.sectionTag}>Manual</span>
              <h2 style={styles.sectionTitle}>Criar card individual</h2>
            </div>

            <span style={styles.sectionBadge}>Rapido</span>
          </div>

          <input
            placeholder="Verb"
            value={verb}
            onChange={event => setVerb(event.target.value)}
            style={styles.input}
          />

          <textarea
            placeholder="Example sentence"
            value={example}
            onChange={event => setExample(event.target.value)}
            style={styles.textarea}
          />

          <textarea
            placeholder="Translation"
            value={translation}
            onChange={event => setTranslation(event.target.value)}
            style={styles.textarea}
          />

          <div style={styles.inlineRow}>
            <select
              value={deckId}
              onChange={event => setDeckId(event.target.value)}
              style={styles.input}
            >
              <option value="">Select deck</option>
              {Array.isArray(decks) && decks.map(deck => (
                <option key={deck.id} value={deck.id}>
                  {deck.name}
                </option>
              ))}
            </select>

            <button onClick={handleSave} style={styles.primaryButton} type="button">
              Save card
            </button>
          </div>
        </div>

        <div style={styles.cardBox}>
          <div style={styles.sectionHeader}>
            <div>
              <span style={styles.sectionTag}>Importacao</span>
              <h2 style={styles.sectionTitle}>Adicionar varios cards</h2>
            </div>

            <span style={styles.sectionBadge}>{preview.length} no preview</span>
          </div>

          <p style={styles.helperText}>
            Cole linhas no formato verbo, exemplo e traducao separados por tabulacao, ou carregue um arquivo CSV/TSV.
          </p>

          <textarea
            placeholder="Verb    Example    Translation"
            value={bulk}
            onChange={event => setBulk(event.target.value)}
            style={styles.bulkTextarea}
          />

          <div style={styles.inlineRow}>
            <button onClick={handlePreview} style={styles.secondaryButton} type="button">
              <FileUp size={15} />
              Preview
            </button>

            <div style={styles.fileField}>
              <input
                type="file"
                accept=".csv,.tsv"
                onChange={handleFileUpload}
                style={styles.fileInput}
              />
            </div>

            <button style={styles.primaryButton} onClick={handleImport} type="button">
              Import
            </button>
          </div>

          <div style={styles.previewList}>
            {preview.length === 0 ? (
              <div style={styles.previewEmpty}>
                Nenhum item no preview ainda.
              </div>
            ) : (
              preview.map((item, index) => (
                <div key={`${item.verb}-${index}`} style={styles.previewItem}>
                  <strong style={styles.previewVerb}>{item.verb}</strong>
                  <p style={styles.previewExample}>{item.example}</p>
                  <span style={styles.previewTranslation}>{item.translation}</span>
                </div>
              ))
            )}
          </div>
        </div>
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

  heroAside: {
    background: "rgba(15,23,42,0.95)",
    borderRadius: 24,
    boxShadow: "0 24px 44px rgba(15,23,42,0.18)",
    color: "#ffffff",
    display: "flex",
    flexDirection: "column",
    justifyContent: "center",
    gap: 14,
    padding: 20
  },

  heroAsideIcon: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    width: 40,
    height: 40,
    borderRadius: 14,
    background: "rgba(59,130,246,0.18)",
    color: "#bfdbfe"
  },

  heroAsideTitle: {
    display: "block",
    fontSize: 22
  },

  heroAsideText: {
    color: "#cbd5e1",
    fontSize: 13,
    lineHeight: 1.6,
    margin: 0
  },

  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
    gap: 20
  },

  cardBox: {
    background: "#ffffff",
    border: "1px solid rgba(148,163,184,0.16)",
    borderRadius: 26,
    boxShadow: "0 18px 40px rgba(15,23,42,0.06)",
    display: "flex",
    flexDirection: "column",
    gap: 14,
    padding: 22
  },

  sectionHeader: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16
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
    fontSize: 24,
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

  helperText: {
    color: "#64748b",
    fontSize: 14,
    lineHeight: 1.6,
    margin: 0
  },

  input: {
    width: "100%",
    minHeight: 52,
    border: "1px solid #dbe4f0",
    borderRadius: 16,
    color: "#0f172a",
    fontSize: 14,
    outline: "none",
    padding: "0 16px"
  },

  textarea: {
    width: "100%",
    minHeight: 96,
    resize: "vertical",
    border: "1px solid #dbe4f0",
    borderRadius: 16,
    color: "#0f172a",
    fontSize: 14,
    lineHeight: 1.6,
    outline: "none",
    padding: 16
  },

  bulkTextarea: {
    width: "100%",
    minHeight: 180,
    resize: "vertical",
    border: "1px solid #dbe4f0",
    borderRadius: 16,
    color: "#0f172a",
    fontSize: 14,
    lineHeight: 1.6,
    outline: "none",
    padding: 16
  },

  inlineRow: {
    display: "flex",
    gap: 12,
    alignItems: "center",
    flexWrap: "wrap"
  },

  primaryButton: {
    minHeight: 50,
    background: "linear-gradient(135deg, #2563eb 0%, #0ea5e9 100%)",
    border: "none",
    borderRadius: 16,
    boxShadow: "0 16px 24px rgba(37,99,235,0.16)",
    color: "#ffffff",
    cursor: "pointer",
    fontSize: 14,
    fontWeight: 700,
    padding: "0 18px"
  },

  secondaryButton: {
    display: "inline-flex",
    alignItems: "center",
    gap: 8,
    minHeight: 50,
    background: "#0f172a",
    border: "none",
    borderRadius: 16,
    color: "#ffffff",
    cursor: "pointer",
    fontSize: 14,
    fontWeight: 700,
    padding: "0 18px"
  },

  fileField: {
    flex: 1,
    minWidth: 180
  },

  fileInput: {
    width: "100%",
    color: "#475569",
    fontSize: 13
  },

  previewList: {
    maxHeight: 260,
    overflowY: "auto",
    border: "1px solid rgba(148,163,184,0.16)",
    borderRadius: 18,
    background: "linear-gradient(180deg, #f8fafc 0%, #ffffff 100%)",
    padding: 14
  },

  previewEmpty: {
    color: "#64748b",
    fontSize: 14,
    padding: 10
  },

  previewItem: {
    borderBottom: "1px solid rgba(148,163,184,0.16)",
    display: "flex",
    flexDirection: "column",
    gap: 6,
    paddingBottom: 12,
    marginBottom: 12
  },

  previewVerb: {
    color: "#0f172a",
    fontSize: 15
  },

  previewExample: {
    color: "#475569",
    fontSize: 14,
    lineHeight: 1.55,
    margin: 0
  },

  previewTranslation: {
    color: "#2563eb",
    fontSize: 13,
    fontWeight: 700
  }
}

export default CreateCard
