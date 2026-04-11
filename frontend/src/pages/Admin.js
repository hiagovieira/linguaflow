import { useCallback, useEffect, useMemo, useState } from "react"

import {
  approveSignupRequest,
  getAdminUserStudyPanel,
  getMe,
  getAdminUsers,
  getSignupRequests,
  grantAdminAccess,
  rejectSignupRequest
  ,
  revokeAdminAccess
} from "../services/api"

export default function Admin() {
  const [users, setUsers] = useState([])
  const [requests, setRequests] = useState([])
  const [busyId, setBusyId] = useState(null)
  const [currentUser, setCurrentUser] = useState(null)
  const [selectedUserPanel, setSelectedUserPanel] = useState(null)
  const [panelLoadingId, setPanelLoadingId] = useState(null)

  const loadAdminData = useCallback(async () => {
    try {
      const [usersData, requestsData, meData] = await Promise.all([
        getAdminUsers(),
        getSignupRequests(),
        getMe()
      ])

      setUsers(Array.isArray(usersData) ? usersData : [])
      setRequests(Array.isArray(requestsData) ? requestsData : [])
      setCurrentUser(meData?.id ? meData : null)
    } catch (error) {
      console.error(error)
      setUsers([])
      setRequests([])
      setCurrentUser(null)
    }
  }, [])

  useEffect(() => {
    loadAdminData()
  }, [loadAdminData])

  async function handleRequestAction(requestId, action) {
    setBusyId(requestId)

    try {
      if (action === "approve") {
        await approveSignupRequest(requestId)
      } else {
        await rejectSignupRequest(requestId)
      }

      await loadAdminData()
    } catch (error) {
      console.error(error)
      alert("Nao foi possivel concluir esta acao.")
    } finally {
      setBusyId(null)
    }
  }

  async function handleAdminToggle(user, nextIsAdmin) {
    setBusyId(`user-${user.id}`)

    try {
      if (nextIsAdmin) {
        await grantAdminAccess(user.id)
      } else {
        await revokeAdminAccess(user.id)
      }

      await loadAdminData()
    } catch (error) {
      console.error(error)
      alert("Nao foi possivel atualizar esta permissao.")
    } finally {
      setBusyId(null)
    }
  }

  async function openStudyPanel(user) {
    setPanelLoadingId(user.id)

    try {
      const panel = await getAdminUserStudyPanel(user.id)
      setSelectedUserPanel(panel)
    } catch (error) {
      console.error(error)
      alert("Nao foi possivel carregar o painel de estudo deste usuario.")
    } finally {
      setPanelLoadingId(null)
    }
  }

  const totalUsers = users.length
  const totalDecks = users.reduce((acc, user) => acc + user.decks, 0)
  const totalCards = users.reduce((acc, user) => acc + user.cards, 0)
  const totalAdmins = users.filter(user => user.is_admin).length

  const pendingRequests = useMemo(
    () => requests.filter(request => request.status === "pending"),
    [requests]
  )

  return (
    <div style={styles.container}>
      <h1 style={styles.title}>Admin Dashboard</h1>

      <div style={styles.topStats}>
        <div style={styles.topCard}>
          <h2>{totalUsers}</h2>
          <p>Users</p>
        </div>

        <div style={styles.topCard}>
          <h2>{totalDecks}</h2>
          <p>Decks</p>
        </div>

        <div style={styles.topCard}>
          <h2>{totalCards}</h2>
          <p>Cards</p>
        </div>

        <div style={styles.topCard}>
          <h2>{pendingRequests.length}</h2>
          <p>Pending Requests</p>
        </div>

        <div style={styles.topCard}>
          <h2>{totalAdmins}</h2>
          <p>Admins</p>
        </div>
      </div>

      <section style={styles.section}>
        <div style={styles.sectionHeader}>
          <h2 style={styles.sectionTitle}>Solicitacoes de cadastro</h2>
          <span style={styles.sectionSub}>Aprove ou recuse novos acessos</span>
        </div>

        {pendingRequests.length === 0 ? (
          <div style={styles.emptyState}>Nenhuma solicitacao pendente no momento.</div>
        ) : (
          <div style={styles.requestsGrid}>
            {pendingRequests.map(request => (
              <div key={request.id} style={styles.requestCard}>
                <div style={styles.requestHeader}>
                  <div style={styles.requestAvatar}>
                    {request.username?.charAt(0).toUpperCase()}
                  </div>

                  <div>
                    <h3 style={styles.requestName}>{request.username}</h3>
                    <p style={styles.requestMeta}>{request.email}</p>
                    <p style={styles.requestMeta}>
                      Solicitado em {new Date(request.created_at).toLocaleString()}
                    </p>
                  </div>
                </div>

                <div style={styles.requestActions}>
                  <button
                    onClick={() => handleRequestAction(request.id, "reject")}
                    disabled={busyId === request.id}
                    style={styles.rejectButton}
                  >
                    Recusar
                  </button>

                  <button
                    onClick={() => handleRequestAction(request.id, "approve")}
                    disabled={busyId === request.id}
                    style={styles.approveButton}
                  >
                    {busyId === request.id ? "Processando..." : "Aprovar"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section style={styles.section}>
        <div style={styles.sectionHeader}>
          <h2 style={styles.sectionTitle}>Usuarios ativos</h2>
          <span style={styles.sectionSub}>Visao geral da base atual</span>
        </div>

        <div style={styles.grid}>
          {users.map(user => (
            <div
              key={user.id}
              style={styles.card}
              onClick={() => openStudyPanel(user)}
            >
              <div style={styles.header}>
                <div style={styles.avatar}>
                  {user.username?.charAt(0).toUpperCase()}
                </div>

                <div>
                  <h2 style={styles.name}>{user.username}</h2>
                  <span style={styles.sub}>ID: {user.id}</span>
                  <div style={user.is_admin ? styles.adminBadge : styles.userBadge}>
                    {user.is_admin ? "Administrador" : "Usuario"}
                  </div>
                </div>
              </div>

              <div style={styles.divider} />

              <div style={styles.stats}>
                <div style={styles.stat}>
                  <span style={styles.statNumber}>{user.decks}</span>
                  <span style={styles.statLabel}>Decks</span>
                </div>

                <div style={styles.stat}>
                  <span style={styles.statNumber}>{user.cards}</span>
                  <span style={styles.statLabel}>Cards</span>
                </div>
              </div>

              <div style={styles.userActions}>
                {user.is_admin ? (
                  <button
                    onClick={event => {
                      event.stopPropagation()
                      handleAdminToggle(user, false)
                    }}
                    disabled={busyId === `user-${user.id}` || currentUser?.id === user.id}
                    style={{
                      ...styles.permissionButton,
                      ...styles.demoteButton,
                      ...(currentUser?.id === user.id ? styles.disabledButton : {})
                    }}
                  >
                    {currentUser?.id === user.id
                      ? "Seu acesso admin"
                      : busyId === `user-${user.id}`
                        ? "Atualizando..."
                        : "Remover admin"}
                  </button>
                ) : (
                  <button
                    onClick={event => {
                      event.stopPropagation()
                      handleAdminToggle(user, true)
                    }}
                    disabled={busyId === `user-${user.id}` || panelLoadingId === user.id}
                    style={{ ...styles.permissionButton, ...styles.promoteButton }}
                  >
                    {busyId === `user-${user.id}`
                      ? "Atualizando..."
                      : panelLoadingId === user.id
                        ? "Abrindo painel..."
                        : "Tornar admin"}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {selectedUserPanel ? (
        <div style={styles.overlay} onClick={() => setSelectedUserPanel(null)}>
          <div style={styles.studyPanel} onClick={event => event.stopPropagation()}>
            <div style={styles.studyPanelHeader}>
              <div>
                <h2 style={styles.studyPanelTitle}>
                  Painel de estudo: {selectedUserPanel.user.username}
                </h2>
                <p style={styles.studyPanelSub}>
                  XP {selectedUserPanel.user.xp} • Streak {selectedUserPanel.user.streak}
                </p>
              </div>

              <button
                onClick={() => setSelectedUserPanel(null)}
                style={styles.closeButton}
              >
                Fechar
              </button>
            </div>

            <div style={styles.studyStatsGrid}>
              <StudyStat label="Decks" value={selectedUserPanel.study.total_decks} />
              <StudyStat label="Cards" value={selectedUserPanel.study.total_cards} />
              <StudyStat label="Vencem hoje" value={selectedUserPanel.study.due_today} />
              <StudyStat label="Novos" value={selectedUserPanel.study.new_cards} />
              <StudyStat label="Revisados" value={selectedUserPanel.study.reviewed_cards} />
              <StudyStat label="Grammar" value={selectedUserPanel.study.grammar_units_started} />
            </div>

            <div style={styles.studyMeta}>
              <span>Unidade atual: {selectedUserPanel.study.current_unit || 0}</span>
            </div>

            <div style={styles.studyDecksSection}>
              <h3 style={styles.studyDecksTitle}>Decks do usuario</h3>

              {selectedUserPanel.decks.length === 0 ? (
                <div style={styles.emptyDecks}>Esse usuario ainda nao criou decks.</div>
              ) : (
                <div style={styles.studyDecksGrid}>
                  {selectedUserPanel.decks.map(deck => (
                    <div key={deck.id} style={styles.studyDeckCard}>
                      <strong style={styles.studyDeckName}>{deck.name}</strong>
                      <span style={styles.studyDeckMeta}>Cards: {deck.total_cards}</span>
                      <span style={styles.studyDeckMeta}>Vencem hoje: {deck.due_today}</span>
                      <span style={styles.studyDeckMeta}>Novos: {deck.new_cards}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}

function StudyStat({ label, value }) {
  return (
    <div style={styles.studyStatCard}>
      <span style={styles.studyStatLabel}>{label}</span>
      <strong style={styles.studyStatValue}>{value}</strong>
    </div>
  )
}

const styles = {
  container: {
    padding: 40,
    background: "radial-gradient(circle at top, #1e293b, #020617)",
    minHeight: "100vh",
    color: "#fff"
  },

  title: {
    fontSize: 28,
    marginBottom: 30,
    fontWeight: 600
  },

  topStats: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
    gap: 20,
    marginBottom: 30
  },

  topCard: {
    background: "linear-gradient(145deg, #1e293b, #0f172a)",
    padding: 20,
    borderRadius: 16,
    textAlign: "center",
    boxShadow: "0 10px 30px rgba(0,0,0,0.4)",
    border: "1px solid rgba(255,255,255,0.05)"
  },

  section: {
    marginTop: 28
  },

  sectionHeader: {
    alignItems: "baseline",
    display: "flex",
    gap: 12,
    marginBottom: 18
  },

  sectionTitle: {
    fontSize: 22
  },

  sectionSub: {
    color: "rgba(255,255,255,0.65)",
    fontSize: 13
  },

  emptyState: {
    background: "linear-gradient(145deg, #1e293b, #0f172a)",
    border: "1px solid rgba(255,255,255,0.05)",
    borderRadius: 18,
    color: "rgba(255,255,255,0.72)",
    padding: 24
  },

  requestsGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))",
    gap: 20
  },

  requestCard: {
    background: "linear-gradient(145deg, #1e293b, #0f172a)",
    border: "1px solid rgba(255,255,255,0.05)",
    borderRadius: 20,
    boxShadow: "0 20px 40px rgba(0,0,0,0.35)",
    padding: 22
  },

  requestHeader: {
    display: "flex",
    gap: 14
  },

  requestAvatar: {
    width: 52,
    height: 52,
    borderRadius: "50%",
    background: "linear-gradient(135deg, #f59e0b, #f97316)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontWeight: "bold",
    fontSize: 18
  },

  requestName: {
    margin: 0,
    fontSize: 18
  },

  requestMeta: {
    color: "rgba(255,255,255,0.7)",
    fontSize: 13,
    marginTop: 6
  },

  requestActions: {
    display: "flex",
    gap: 10,
    marginTop: 18
  },

  approveButton: {
    flex: 1,
    background: "#22c55e",
    border: "none",
    borderRadius: 12,
    color: "#fff",
    cursor: "pointer",
    fontWeight: 700,
    minHeight: 44,
    padding: "0 14px"
  },

  rejectButton: {
    flex: 1,
    background: "#ef4444",
    border: "none",
    borderRadius: 12,
    color: "#fff",
    cursor: "pointer",
    fontWeight: 700,
    minHeight: 44,
    padding: "0 14px"
  },

  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))",
    gap: 25,
    maxWidth: "1200px"
  },

  card: {
    background: "linear-gradient(145deg, #1e293b, #0f172a)",
    borderRadius: 20,
    padding: 20,
    boxShadow: "0 20px 40px rgba(0,0,0,0.5)",
    border: "1px solid rgba(255,255,255,0.05)",
    cursor: "pointer"
  },

  header: {
    display: "flex",
    alignItems: "center",
    gap: 12
  },

  avatar: {
    width: 50,
    height: 50,
    borderRadius: "50%",
    background: "linear-gradient(135deg, #6366f1, #8b5cf6)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontWeight: "bold",
    fontSize: 18,
    boxShadow: "0 0 15px rgba(99,102,241,0.6)"
  },

  name: {
    margin: 0,
    fontSize: 18
  },

  sub: {
    fontSize: 12,
    opacity: 0.6
  },

  adminBadge: {
    display: "inline-flex",
    marginTop: 8,
    padding: "6px 10px",
    borderRadius: 999,
    background: "rgba(34,197,94,0.16)",
    color: "#86efac",
    fontSize: 12,
    fontWeight: 700
  },

  userBadge: {
    display: "inline-flex",
    marginTop: 8,
    padding: "6px 10px",
    borderRadius: 999,
    background: "rgba(59,130,246,0.16)",
    color: "#93c5fd",
    fontSize: 12,
    fontWeight: 700
  },

  divider: {
    height: 1,
    background: "#334155",
    margin: "15px 0"
  },

  stats: {
    display: "flex",
    justifyContent: "space-between"
  },

  stat: {
    textAlign: "center"
  },

  statNumber: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#38bdf8"
  },

  statLabel: {
    fontSize: 12,
    opacity: 0.6
  },

  userActions: {
    marginTop: 18
  },

  permissionButton: {
    width: "100%",
    border: "none",
    borderRadius: 12,
    color: "#fff",
    cursor: "pointer",
    fontWeight: 700,
    minHeight: 44,
    padding: "0 14px"
  },

  promoteButton: {
    background: "#2563eb"
  },

  demoteButton: {
    background: "#f59e0b"
  },

  disabledButton: {
    cursor: "not-allowed",
    opacity: 0.65
  },

  overlay: {
    position: "fixed",
    inset: 0,
    background: "rgba(2, 6, 23, 0.72)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    zIndex: 40
  },

  studyPanel: {
    width: "min(980px, 100%)",
    maxHeight: "90vh",
    overflowY: "auto",
    background: "linear-gradient(180deg, #0f172a 0%, #111827 100%)",
    border: "1px solid rgba(255,255,255,0.08)",
    borderRadius: 24,
    boxShadow: "0 30px 80px rgba(0,0,0,0.45)",
    padding: 24
  },

  studyPanelHeader: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16,
    marginBottom: 22
  },

  studyPanelTitle: {
    fontSize: 24,
    margin: 0
  },

  studyPanelSub: {
    color: "rgba(255,255,255,0.72)",
    fontSize: 14,
    marginTop: 8
  },

  closeButton: {
    background: "#1d4ed8",
    border: "none",
    borderRadius: 12,
    color: "#fff",
    cursor: "pointer",
    fontWeight: 700,
    minHeight: 42,
    padding: "0 16px"
  },

  studyStatsGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
    gap: 14
  },

  studyStatCard: {
    background: "rgba(255,255,255,0.04)",
    border: "1px solid rgba(255,255,255,0.05)",
    borderRadius: 16,
    minHeight: 96,
    padding: 16
  },

  studyStatLabel: {
    color: "rgba(255,255,255,0.65)",
    display: "block",
    fontSize: 12,
    marginBottom: 10,
    textTransform: "uppercase"
  },

  studyStatValue: {
    color: "#fff",
    fontSize: 26
  },

  studyMeta: {
    marginTop: 18,
    color: "#cbd5e1",
    fontSize: 14
  },

  studyDecksSection: {
    marginTop: 24
  },

  studyDecksTitle: {
    fontSize: 18,
    marginBottom: 14
  },

  emptyDecks: {
    background: "rgba(255,255,255,0.04)",
    border: "1px solid rgba(255,255,255,0.05)",
    borderRadius: 16,
    color: "rgba(255,255,255,0.74)",
    padding: 18
  },

  studyDecksGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
    gap: 14
  },

  studyDeckCard: {
    background: "rgba(255,255,255,0.04)",
    border: "1px solid rgba(255,255,255,0.05)",
    borderRadius: 16,
    display: "flex",
    flexDirection: "column",
    gap: 8,
    padding: 16
  },

  studyDeckName: {
    fontSize: 16
  },

  studyDeckMeta: {
    color: "rgba(255,255,255,0.72)",
    fontSize: 13
  }
}
