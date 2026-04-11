import { useEffect, useState } from "react"

import DashboardStats from "../components/DashboardStats"
import RushTodayCard from "../components/RushTodayCard"
import StudyCalendar from "../components/StudyCalendar"
import useResponsive from "../hooks/useResponsive"
import { getMe, getStats } from "../services/api"
import Chat from "./Chat"

function Dashboard() {
  const { isMobile, isTablet } = useResponsive()
  const [stats, setStats] = useState(null)
  const [user, setUser] = useState(null)
  const [activeTab, setActiveTab] = useState("dashboard")

  useEffect(() => {
    if (!localStorage.getItem("token")) {
      window.location.href = "/login"
    }
  }, [])

  useEffect(() => {
    async function loadStats() {
      try {
        const data = await getStats()
        setStats(data)
      } catch (error) {
        console.error(error)
        setStats(null)
      }
    }

    loadStats()
  }, [])

  useEffect(() => {
    async function loadUser() {
      try {
        const data = await getMe()
        setUser(data)
      } catch (error) {
        console.error(error)
        setUser(null)
      }
    }

    loadUser()
  }, [])

  if (!stats) {
    return <div style={styles.loading}>Carregando dashboard...</div>
  }

  return (
    <div
      style={{
        ...styles.page,
        ...(!isMobile ? styles.pageFit : {}),
        ...(isMobile ? styles.pageMobile : {})
      }}
    >
      <div style={styles.pageGlow} />

      <section style={styles.sectionShell}>
        <div style={styles.tabSection}>
          <div
            style={{
              ...styles.tabTop,
              ...(isMobile ? styles.tabTopMobile : {})
            }}
          >
            <div>
              <span style={styles.surfaceTag}>Navegacao</span>
              <h3 style={styles.surfaceTitle}>Areas do painel</h3>
            </div>

            <div
              style={{
                ...styles.tabList,
                ...(isMobile ? styles.tabListMobile : {})
              }}
            >
              <DashboardTab
                active={activeTab === "dashboard"}
                label="Dashboard"
                onClick={() => setActiveTab("dashboard")}
              />
              <DashboardTab
                active={activeTab === "calendar"}
                label="Calendario"
                onClick={() => setActiveTab("calendar")}
              />
              <DashboardTab
                active={activeTab === "chat"}
                label="Chat"
                onClick={() => setActiveTab("chat")}
              />
            </div>
          </div>

          <div style={styles.tabBody}>
            <div
              style={{
                ...styles.tabPanel,
                ...(activeTab === "dashboard"
                  ? (isMobile ? styles.tabPanelDashboardMobile : styles.tabPanelDashboard)
                  : {}),
                ...(activeTab === "calendar" ? styles.tabPanelCalendar : {}),
                ...(activeTab === "chat" ? styles.tabPanelChat : {})
              }}
            >
              {activeTab === "dashboard" ? (
                <>
                  <section
                    style={{
                      ...styles.hero,
                      ...(isTablet ? styles.heroCompact : {})
                    }}
                  >
                    <div style={styles.heroContent}>
                      <div>
                        <span style={styles.eyebrow}>Painel principal</span>
                        <h1 style={styles.title}>Painel de estudo</h1>
                        <p style={styles.subtitle}>
                          Uma visao clara do seu ritmo de estudo, progresso atual e atividades mais importantes do dia.
                        </p>
                      </div>

                      <div
                        style={{
                          ...styles.heroHighlights,
                          ...(isMobile ? styles.heroHighlightsMobile : {})
                        }}
                      >
                        <HighlightChip label="Sequencia ativa" value={`${stats.streak} dias`} tone="blue" />
                        <HighlightChip label="Pendencias de hoje" value={stats.due_today} tone="amber" />
                        <HighlightChip label="Base total" value={stats.total_cards} tone="cyan" />
                      </div>
                    </div>

                    <div
                      style={{
                        ...styles.heroAside,
                        ...(isMobile ? styles.heroAsideMobile : {})
                      }}
                    >
                      <div style={styles.heroAsideCard}>
                        <span style={styles.heroAsideLabel}>Hoje em foco</span>
                        <strong style={styles.heroAsideTitle}>
                          {stats.due_today > 0 ? `${stats.due_today} revisoes esperando` : "Dia em dia"}
                        </strong>
                        <p style={styles.heroAsideText}>
                          {stats.due_today > 0
                            ? "Priorize os cartoes vencidos e mantenha a sequencia."
                            : "Seu painel esta organizado. Aproveite para avancar em grammar ou Rush."}
                        </p>
                      </div>

                      <div
                        style={{
                          ...styles.heroBadges,
                          ...(isMobile ? styles.heroBadgesMobile : {})
                        }}
                      >
                        <HeroBadge label="Sequencia" value={`${stats.streak} dias`} />
                        <HeroBadge label="Vencem hoje" value={stats.due_today} />
                        <HeroBadge label="Total" value={stats.total_cards} />
                      </div>
                    </div>
                  </section>

                  <section style={styles.sectionShell}>
                    <SectionHeader
                      title="Resumo rapido"
                      subtitle="Seus indicadores principais, incluindo grammar e modo Rush."
                    />

                    <div
                      style={{
                        ...styles.summaryGrid,
                        ...(isTablet ? styles.summaryGridCompact : {})
                      }}
                    >
                      <div style={styles.summaryPanel}>
                        <div
                          style={{
                            ...styles.cards,
                            ...(isMobile ? styles.cardsMobile : {})
                          }}
                        >
                          <MetricCard
                            title="Sequencia de estudos"
                            value={`${stats.streak} dias`}
                            accent="blue"
                          />
                          <MetricCard
                            title="Cartoes vencem hoje"
                            value={stats.due_today}
                            accent="amber"
                          />
                          <MetricCard
                            title="Total de cartoes"
                            value={stats.total_cards}
                            accent="cyan"
                          />
                          <RushTodayCard />
                          <DashboardStats inline />
                        </div>
                      </div>

                      <div style={styles.sideSummary}>
                        <div style={styles.sideSummaryCard}>
                          <span style={styles.sideSummaryLabel}>Organizacao</span>
                          <strong style={styles.sideSummaryValue}>
                            {stats.total_cards > 0
                              ? `${Math.round(((stats.total_cards - stats.due_today) / stats.total_cards) * 100)}% em dia`
                              : "Sem dados"}
                          </strong>
                          <p style={styles.sideSummaryText}>
                            {stats.due_today > 0
                              ? "Seu proximo melhor passo e limpar as revisoes vencidas."
                              : "Otimo momento para revisar grammar, conversar no chat ou planejar novas aulas."}
                          </p>
                        </div>

                        <div style={styles.sideSummaryCardMuted}>
                          <span style={styles.sideSummaryLabel}>Sessao</span>
                          <strong style={styles.sideSummaryValue}>{user?.username || "Carregando..."}</strong>
                          <p style={styles.sideSummaryText}>
                            {user ? "Tudo pronto para seguir com estudo, agenda e comunicacao." : "Buscando dados da sua conta."}
                          </p>
                        </div>
                      </div>
                    </div>
                  </section>
                </>
              ) : activeTab === "calendar" ? (
                <StudyCalendar />
              ) : activeTab === "chat" ? (
                <div
                  style={{
                    ...styles.chatPanel,
                    ...(isMobile ? styles.chatPanelMobile : {})
                  }}
                >
                  <div style={styles.chatPanelHeader}>
                    <div>
                      <span style={styles.surfaceTag}>Conexao</span>
                      <h3 style={styles.surfaceTitle}>Chat rapido</h3>
                    </div>

                    <span style={styles.chatStatus}>
                      {user ? "Sessao ativa" : "Carregando"}
                    </span>
                  </div>

                  <div style={styles.chatBody}>
                    {user ? <Chat userId={user.id} /> : <p>Carregando chat...</p>}
                  </div>
                </div>
              ) : (
                <div style={styles.surfaceCard}>
                  <div style={styles.surfaceHeader}>
                    <div>
                      <span style={styles.surfaceTag}>Dashboard</span>
                      <h3 style={styles.surfaceTitle}>Resumo rapido do painel</h3>
                    </div>

                    <span style={styles.surfaceMeta}>Hoje</span>
                  </div>

                  <div
                    style={{
                      ...styles.dashboardPreviewGrid,
                      ...(isMobile ? styles.dashboardPreviewGridMobile : {})
                    }}
                  >
                    <div style={styles.dashboardPreviewCard}>
                      <span style={styles.dashboardPreviewLabel}>Sequencia</span>
                      <strong style={styles.dashboardPreviewValue}>{stats.streak} dias</strong>
                    </div>

                    <div style={styles.dashboardPreviewCard}>
                      <span style={styles.dashboardPreviewLabel}>Vencem hoje</span>
                      <strong style={styles.dashboardPreviewValue}>{stats.due_today}</strong>
                    </div>

                    <div style={styles.dashboardPreviewCard}>
                      <span style={styles.dashboardPreviewLabel}>Total</span>
                      <strong style={styles.dashboardPreviewValue}>{stats.total_cards}</strong>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}

function HeroBadge({ label, value }) {
  return (
    <div style={styles.heroBadge}>
      <span style={styles.heroBadgeLabel}>{label}</span>
      <strong style={styles.heroBadgeValue}>{value}</strong>
    </div>
  )
}

function DashboardTab({ active, label, onClick }) {
  return (
    <button
      onClick={onClick}
      style={{
        ...styles.tabButton,
        ...(active ? styles.tabButtonActive : {})
      }}
      type="button"
    >
      {label}
    </button>
  )
}

function HighlightChip({ label, value, tone }) {
  const toneStyle = highlightTones[tone] || highlightTones.blue

  return (
    <div
      style={{
        ...styles.highlightChip,
        ...toneStyle
      }}
    >
      <span style={styles.highlightChipLabel}>{label}</span>
      <strong style={styles.highlightChipValue}>{value}</strong>
    </div>
  )
}

function SectionHeader({ title, subtitle }) {
  return (
    <div style={styles.sectionHeader}>
      <div>
        <h2 style={styles.sectionTitle}>{title}</h2>
        <p style={styles.sectionSubtitle}>{subtitle}</p>
      </div>
    </div>
  )
}

function MetricCard({ title, value, accent }) {
  const accentStyle = metricAccents[accent] || metricAccents.blue

  return (
    <div
      style={{
        ...styles.metricCard,
        ...accentStyle.card
      }}
    >
      <span style={{ ...styles.metricAccent, background: accentStyle.accent }} />
      <h4 style={styles.metricTitle}>{title}</h4>
      <p style={styles.metricValue}>{value}</p>
    </div>
  )
}

const metricAccents = {
  blue: {
    accent: "linear-gradient(135deg, #2563eb 0%, #38bdf8 100%)",
    card: {
      borderColor: "rgba(37,99,235,0.18)"
    }
  },
  amber: {
    accent: "linear-gradient(135deg, #f59e0b 0%, #f97316 100%)",
    card: {
      borderColor: "rgba(245,158,11,0.2)"
    }
  },
  cyan: {
    accent: "linear-gradient(135deg, #06b6d4 0%, #3b82f6 100%)",
    card: {
      borderColor: "rgba(6,182,212,0.2)"
    }
  }
}

const highlightTones = {
  blue: {
    background: "rgba(37,99,235,0.08)",
    borderColor: "rgba(37,99,235,0.14)"
  },
  amber: {
    background: "rgba(245,158,11,0.1)",
    borderColor: "rgba(245,158,11,0.16)"
  },
  cyan: {
    background: "rgba(6,182,212,0.1)",
    borderColor: "rgba(6,182,212,0.16)"
  }
}

const styles = {
  page: {
    position: "relative",
    width: "100%",
    maxWidth: 1500,
    margin: "0 auto",
    minHeight: 0,
    display: "flex",
    flexDirection: "column",
    gap: 16,
    overflow: "hidden",
    paddingBottom: 0
  },

  pageFit: {
    height: "calc(100dvh - 40px)"
  },

  pageMobile: {
    gap: 14,
    height: "auto",
    overflow: "visible",
    paddingBottom: 8
  },

  pageGlow: {
    position: "absolute",
    top: -120,
    right: -120,
    width: 320,
    height: 320,
    borderRadius: "50%",
    background: "radial-gradient(circle, rgba(59,130,246,0.14) 0%, rgba(59,130,246,0) 72%)",
    pointerEvents: "none"
  },

  loading: {
    color: "#334155",
    padding: 40
  },

  hero: {
    background: "linear-gradient(135deg, #ffffff 0%, #f8fbff 52%, #eef6ff 100%)",
    border: "1px solid rgba(148,163,184,0.18)",
    borderRadius: 24,
    boxShadow: "0 24px 60px rgba(15,23,42,0.08)",
    display: "grid",
    gap: 16,
    gridTemplateColumns: "minmax(340px, 1.25fr) minmax(300px, 0.75fr)",
    padding: 20
  },

  heroCompact: {
    gridTemplateColumns: "1fr",
    padding: 18
  },

  heroContent: {
    display: "flex",
    flexDirection: "column",
    gap: 16
  },

  eyebrow: {
    color: "#2563eb",
    display: "block",
    fontSize: 12,
    fontWeight: 800,
    letterSpacing: "0.12em",
    textTransform: "uppercase"
  },

  title: {
    color: "#0f172a",
    fontSize: "clamp(24px, 2.3vw, 34px)",
    lineHeight: 1.05,
    margin: "8px 0 10px"
  },

  subtitle: {
    color: "#475569",
    fontSize: 14,
    lineHeight: 1.55,
    maxWidth: 620
  },

  heroHighlights: {
    display: "grid",
    gap: 12,
    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))"
  },

  heroHighlightsMobile: {
    gridTemplateColumns: "1fr"
  },

  highlightChip: {
    border: "1px solid rgba(148,163,184,0.14)",
    borderRadius: 18,
    padding: "14px 16px"
  },

  highlightChipLabel: {
    color: "#475569",
    display: "block",
    fontSize: 12,
    fontWeight: 700,
    letterSpacing: "0.04em",
    textTransform: "uppercase"
  },

  highlightChipValue: {
    color: "#0f172a",
    display: "block",
    fontSize: 24,
    lineHeight: 1.1,
    marginTop: 10
  },

  heroAside: {
    display: "flex",
    flexDirection: "column",
    gap: 14
  },

  heroAsideMobile: {
    gap: 12
  },

  heroAsideCard: {
    background: "rgba(15,23,42,0.92)",
    borderRadius: 22,
    boxShadow: "0 20px 40px rgba(15,23,42,0.18)",
    color: "#ffffff",
    minHeight: 136,
    padding: 16
  },

  heroAsideLabel: {
    color: "#93c5fd",
    display: "block",
    fontSize: 12,
    fontWeight: 800,
    letterSpacing: "0.08em",
    textTransform: "uppercase"
  },

  heroAsideTitle: {
    display: "block",
    fontSize: 24,
    lineHeight: 1.15,
    marginTop: 10
  },

  heroAsideText: {
    color: "#cbd5e1",
    fontSize: 13,
    lineHeight: 1.5,
    margin: "10px 0 0"
  },

  heroBadges: {
    display: "grid",
    gap: 14,
    gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))"
  },

  heroBadgesMobile: {
    gridTemplateColumns: "1fr"
  },

  heroBadge: {
    background: "rgba(255,255,255,0.86)",
    border: "1px solid rgba(148,163,184,0.16)",
    borderRadius: 18,
    boxShadow: "0 14px 28px rgba(15,23,42,0.06)",
    minHeight: 94,
    padding: 14
  },

  heroBadgeLabel: {
    color: "#64748b",
    display: "block",
    fontSize: 12,
    fontWeight: 700,
    letterSpacing: "0.06em",
    textTransform: "uppercase"
  },

  heroBadgeValue: {
    color: "#0f172a",
    display: "block",
    fontSize: 24,
    lineHeight: 1.15,
    marginTop: 10
  },

  metricsSection: {
    display: "flex",
    flexDirection: "column",
    gap: 14
  },

  sectionShell: {
    display: "flex",
    flexDirection: "column",
    flex: 1,
    gap: 12,
    minHeight: 0
  },

  sectionHeader: {
    display: "flex",
    justifyContent: "space-between",
    gap: 16
  },

  sectionTitle: {
    color: "#0f172a",
    fontSize: 20,
    margin: 0
  },

  sectionSubtitle: {
    color: "#64748b",
    fontSize: 13,
    lineHeight: 1.45,
    marginTop: 4
  },

  cards: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
    gap: 16
  },

  cardsMobile: {
    gridTemplateColumns: "1fr"
  },

  summaryGrid: {
    display: "grid",
    gap: 14,
    gridTemplateColumns: "minmax(0, 1.35fr) minmax(260px, 0.65fr)",
    alignItems: "start"
  },

  summaryGridCompact: {
    gridTemplateColumns: "1fr"
  },

  summaryPanel: {
    background: "linear-gradient(180deg, rgba(255,255,255,0.98) 0%, rgba(248,250,252,0.96) 100%)",
    border: "1px solid rgba(148,163,184,0.16)",
    borderRadius: 24,
    boxShadow: "0 18px 34px rgba(15,23,42,0.06)",
    padding: 14
  },

  sideSummary: {
    display: "grid",
    gap: 16
  },

  sideSummaryCard: {
    background: "linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%)",
    border: "1px solid rgba(37,99,235,0.16)",
    borderRadius: 22,
    padding: 16
  },

  sideSummaryCardMuted: {
    background: "#ffffff",
    border: "1px solid rgba(148,163,184,0.16)",
    borderRadius: 22,
    boxShadow: "0 18px 34px rgba(15,23,42,0.06)",
    padding: 16
  },

  sideSummaryLabel: {
    color: "#2563eb",
    display: "block",
    fontSize: 12,
    fontWeight: 800,
    letterSpacing: "0.08em",
    textTransform: "uppercase"
  },

  sideSummaryValue: {
    color: "#0f172a",
    display: "block",
    fontSize: 24,
    lineHeight: 1.15,
    marginTop: 10
  },

  sideSummaryText: {
    color: "#475569",
    fontSize: 13,
    lineHeight: 1.5,
    margin: "10px 0 0"
  },

  metricCard: {
    position: "relative",
    background: "#ffffff",
    minHeight: 92,
    padding: 14,
    borderRadius: 18,
    border: "1px solid rgba(148,163,184,0.18)",
    boxShadow: "0 18px 32px rgba(15,23,42,0.08)",
    overflow: "hidden"
  },

  metricAccent: {
    display: "block",
    width: 42,
    height: 5,
    borderRadius: 999,
    marginBottom: 10
  },

  metricTitle: {
    color: "#475569",
    fontSize: 13,
    fontWeight: 600,
    margin: 0
  },

  metricValue: {
    color: "#0f172a",
    fontSize: 26,
    fontWeight: 700,
    lineHeight: 1.1,
    margin: "10px 0 0"
  },

  surfaceCard: {
    background: "#ffffff",
    border: "1px solid rgba(148,163,184,0.18)",
    borderRadius: 22,
    boxShadow: "0 18px 34px rgba(15,23,42,0.08)",
    minHeight: 0,
    padding: 20
  },

  surfaceHeader: {
    alignItems: "center",
    display: "flex",
    justifyContent: "space-between",
    gap: 16,
    marginBottom: 12
  },

  surfaceTag: {
    color: "#2563eb",
    display: "block",
    fontSize: 12,
    fontWeight: 800,
    letterSpacing: "0.08em",
    textTransform: "uppercase"
  },

  surfaceTitle: {
    color: "#0f172a",
    fontSize: 18,
    margin: "6px 0 0"
  },

  surfaceMeta: {
    background: "#eff6ff",
    borderRadius: 999,
    color: "#1d4ed8",
    fontSize: 12,
    fontWeight: 700,
    padding: "8px 12px"
  },

  tabSection: {
    background: "linear-gradient(180deg, #ffffff 0%, #f8fafc 100%)",
    border: "1px solid rgba(148,163,184,0.16)",
    borderRadius: 24,
    boxShadow: "0 18px 34px rgba(15,23,42,0.06)",
    display: "flex",
    flex: 1,
    flexDirection: "column",
    minHeight: 0,
    padding: 14
  },

  tabTop: {
    alignItems: "center",
    display: "flex",
    justifyContent: "space-between",
    gap: 16,
    marginBottom: 12
  },

  tabTopMobile: {
    alignItems: "stretch",
    flexDirection: "column"
  },

  tabList: {
    alignItems: "center",
    background: "#f8fafc",
    border: "1px solid rgba(148,163,184,0.14)",
    borderRadius: 16,
    display: "flex",
    gap: 8,
    padding: 6
  },

  tabListMobile: {
    width: "100%",
    overflowX: "auto"
  },

  tabButton: {
    background: "transparent",
    border: "1px solid transparent",
    borderRadius: 12,
    color: "#475569",
    cursor: "pointer",
    fontSize: 13,
    fontWeight: 700,
    minHeight: 40,
    minWidth: 128,
    padding: "0 16px",
    transition: "all 0.2s ease",
    whiteSpace: "nowrap"
  },

  tabButtonActive: {
    background: "linear-gradient(135deg, #2563eb 0%, #0ea5e9 100%)",
    borderColor: "rgba(37,99,235,0.18)",
    boxShadow: "0 12px 22px rgba(37,99,235,0.16)",
    color: "#ffffff"
  },

  tabBody: {
    flex: 1,
    minHeight: 0,
    overflow: "hidden"
  },

  tabPanel: {
    height: "100%",
    minHeight: 0
  },

  tabPanelDashboard: {
    display: "flex",
    flexDirection: "column",
    gap: 16,
    overflow: "hidden"
  },

  tabPanelDashboardMobile: {
    display: "flex",
    flexDirection: "column",
    gap: 16
  },

  tabPanelCalendar: {
    display: "flex",
    flexDirection: "column",
    height: "100%",
    overflow: "auto"
  },

  tabPanelChat: {
    height: "100%",
    minHeight: 0,
    overflow: "hidden"
  },

  dashboardPreviewGrid: {
    display: "grid",
    gap: 14,
    gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
    marginBottom: 18
  },

  dashboardPreviewGridMobile: {
    gridTemplateColumns: "1fr"
  },

  dashboardPreviewCard: {
    background: "linear-gradient(180deg, #ffffff 0%, #f8fafc 100%)",
    border: "1px solid rgba(148,163,184,0.16)",
    borderRadius: 18,
    padding: 16
  },

  dashboardPreviewLabel: {
    color: "#64748b",
    display: "block",
    fontSize: 12,
    fontWeight: 700,
    letterSpacing: "0.06em",
    textTransform: "uppercase"
  },

  dashboardPreviewValue: {
    color: "#0f172a",
    display: "block",
    fontSize: 26,
    lineHeight: 1.1,
    marginTop: 10
  },

  chatPanel: {
    background: "#ffffff",
    border: "1px solid rgba(148,163,184,0.18)",
    borderRadius: 22,
    boxShadow: "0 18px 34px rgba(15,23,42,0.08)",
    display: "flex",
    flexDirection: "column",
    height: "100%",
    minHeight: 320,
    overflow: "hidden"
  },

  chatPanelMobile: {
    minHeight: 560
  },

  chatPanelHeader: {
    alignItems: "center",
    background: "linear-gradient(180deg, #ffffff 0%, #f8fafc 100%)",
    borderBottom: "1px solid rgba(148,163,184,0.16)",
    display: "flex",
    justifyContent: "space-between",
    gap: 16,
    padding: "18px 20px"
  },

  chatStatus: {
    background: "#ecfdf5",
    borderRadius: 999,
    color: "#166534",
    fontSize: 12,
    fontWeight: 700,
    padding: "8px 12px"
  },

  chatBody: {
    flex: 1,
    minHeight: 0
  }
}

export default Dashboard
