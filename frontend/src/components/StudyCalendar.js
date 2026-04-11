import { useEffect, useMemo, useRef, useState } from "react"
import Calendar from "react-calendar"
import "react-calendar/dist/Calendar.css"

import {
  createLessonSchedule,
  deleteLessonSchedule,
  getAdminUsers,
  getLessonSchedules,
  getMe,
  getUpcomingLessonSchedules
} from "../services/api"
import useResponsive from "../hooks/useResponsive"

function StudyCalendar() {
  const { isMobile } = useResponsive()
  const [selectedDate, setSelectedDate] = useState(null)
  const [activeMonth, setActiveMonth] = useState(getMonthKey(new Date()))
  const [isAdmin, setIsAdmin] = useState(false)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [users, setUsers] = useState([])
  const [schedules, setSchedules] = useState([])
  const [selectedUserId, setSelectedUserId] = useState("")
  const [selectedTime, setSelectedTime] = useState("19:00")
  const [reminderLeadMinutes, setReminderLeadMinutes] = useState(() => loadReminderLeadMinutes())
  const [reminder, setReminder] = useState(null)

  const notifiedScheduleIdsRef = useRef(new Set())
  const selectedUserIdRef = useRef("")
  const playedReminderIdRef = useRef(null)

  useEffect(() => {
    selectedUserIdRef.current = selectedUserId
  }, [selectedUserId])

  useEffect(() => {
    window.localStorage.setItem("lessonReminderLeadMinutes", String(reminderLeadMinutes))
  }, [reminderLeadMinutes])

  useEffect(() => {
    if (!isAdmin || !reminder?.id || playedReminderIdRef.current === reminder.id) {
      return
    }

    playedReminderIdRef.current = reminder.id
    playReminderTone()
  }, [isAdmin, reminder])

  useEffect(() => {
    let active = true

    async function loadProfile() {
      try {
        const profile = await getMe()

        if (!active) {
          return
        }

        setIsAdmin(Boolean(profile?.is_admin))
      } catch (profileError) {
        console.error("StudyCalendar profile error:", profileError)
        if (active) {
          setIsAdmin(false)
        }
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }

    loadProfile()

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (!isAdmin) {
      return undefined
    }

    let active = true

    async function loadCalendarData() {
      try {
        setError("")

        const [adminUsers, monthSchedules] = await Promise.all([
          getAdminUsers(),
          getLessonSchedules(activeMonth)
        ])

        if (!active) {
          return
        }

        const normalizedUsers = Array.isArray(adminUsers) ? adminUsers : []
        const normalizedSchedules = Array.isArray(monthSchedules) ? monthSchedules : []

        setUsers(normalizedUsers)
        setSchedules(normalizedSchedules)

        if (!selectedUserIdRef.current && normalizedUsers.length > 0) {
          setSelectedUserId(String(normalizedUsers[0].id))
        }
      } catch (loadError) {
        console.error("StudyCalendar admin load error:", loadError)
        if (active) {
          setError("Nao foi possivel carregar os agendamentos.")
        }
      }
    }

    loadCalendarData()

    return () => {
      active = false
    }
  }, [activeMonth, isAdmin])

  useEffect(() => {
    if (!isAdmin) {
      return undefined
    }

    if ("Notification" in window && Notification.permission === "default") {
      Notification.requestPermission().catch(requestError => {
        console.error("Notification permission error:", requestError)
      })
    }

    let cancelled = false

    async function checkUpcomingSchedules() {
      try {
        const upcomingSchedules = await getUpcomingLessonSchedules(reminderLeadMinutes)

        if (cancelled || !Array.isArray(upcomingSchedules) || upcomingSchedules.length === 0) {
          return
        }

        const nextSchedule = upcomingSchedules.find(schedule => (
          schedule?.id && !notifiedScheduleIdsRef.current.has(schedule.id)
        ))

        if (!nextSchedule) {
          return
        }

        notifiedScheduleIdsRef.current.add(nextSchedule.id)
        setReminder(nextSchedule)

        if ("Notification" in window && Notification.permission === "granted") {
          new Notification("Aula proxima", {
            body: `A aula do usuario ${nextSchedule.username} vai comecar em menos de ${reminderLeadMinutes} minutos.`
          })
        }
      } catch (reminderError) {
        console.error("StudyCalendar reminder error:", reminderError)
      }
    }

    checkUpcomingSchedules()

    const intervalId = window.setInterval(checkUpcomingSchedules, 30000)

    return () => {
      cancelled = true
      window.clearInterval(intervalId)
    }
  }, [isAdmin, reminderLeadMinutes])

  const schedulesByDate = useMemo(() => {
    const grouped = new Map()

    schedules.forEach(schedule => {
      const key = getDateKey(schedule.scheduled_for)
      const list = grouped.get(key) || []
      list.push(schedule)
      grouped.set(key, list)
    })

    return grouped
  }, [schedules])

  const selectedDateKey = selectedDate ? getDateKey(selectedDate) : ""
  const selectedDateSchedules = schedulesByDate.get(selectedDateKey) || []

  async function refreshSchedules(monthKey = activeMonth) {
    try {
      const monthSchedules = await getLessonSchedules(monthKey)
      setSchedules(Array.isArray(monthSchedules) ? monthSchedules : [])
    } catch (refreshError) {
      console.error("StudyCalendar refresh error:", refreshError)
      setError("Nao foi possivel atualizar os agendamentos.")
    }
  }

  async function handleCreateSchedule(event) {
    event.preventDefault()

    if (!selectedUserId || !selectedTime) {
      setError("Escolha um usuario e um horario.")
      return
    }

    try {
      setSaving(true)
      setError("")

      const localDateTime = new Date(`${selectedDateKey}T${selectedTime}:00`)

      if (Number.isNaN(localDateTime.getTime())) {
        setError("Horario invalido.")
        return
      }

      await createLessonSchedule({
        user_id: Number(selectedUserId),
        scheduled_for: localDateTime.toISOString()
      })

      await refreshSchedules()
      setReminder(null)
    } catch (saveError) {
      console.error("StudyCalendar create error:", saveError)
      setError("Nao foi possivel salvar a aula.")
    } finally {
      setSaving(false)
    }
  }

  async function handleDeleteSchedule(scheduleId) {
    try {
      setError("")
      await deleteLessonSchedule(scheduleId)
      await refreshSchedules()
      setReminder(currentReminder => (
        currentReminder?.id === scheduleId ? null : currentReminder
      ))
      notifiedScheduleIdsRef.current.delete(scheduleId)
    } catch (deleteError) {
      console.error("StudyCalendar delete error:", deleteError)
      setError("Nao foi possivel remover a aula.")
    }
  }

  function handleMonthChange({ activeStartDate }) {
    if (!activeStartDate) {
      return
    }

    setActiveMonth(getMonthKey(activeStartDate))
  }

  function handleReminderLeadMinutesChange(event) {
    const rawValue = Number(event.target.value)

    if (!Number.isFinite(rawValue)) {
      setReminderLeadMinutes(1)
      return
    }

    setReminderLeadMinutes(Math.min(120, Math.max(1, Math.round(rawValue))))
  }

  function renderTileContent({ date, view }) {
    if (!isAdmin || view !== "month") {
      return null
    }

    const count = (schedulesByDate.get(getDateKey(date)) || []).length

    if (!count) {
      return null
    }

    return (
      <div style={styles.tileBadge}>
        {count}
      </div>
    )
  }

  return (
    <div
      style={{
        ...styles.wrapper,
        ...(isMobile ? styles.wrapperMobile : {})
      }}
    >
      <div
        style={{
          ...styles.header,
          ...(isMobile ? styles.headerMobile : {})
        }}
      >
        <div>
          <span style={styles.eyebrow}>Planejamento</span>
          <h3 style={styles.title}>Calendario de estudo</h3>
        </div>

        <span style={styles.headerBadge}>
          {isAdmin ? "Modo admin" : "Visualizacao"}
        </span>
      </div>

      <p style={styles.subtitle}>
        {isAdmin
          ? `Clique em uma data para agendar a aula de um usuario e receber aviso ${reminderLeadMinutes} minutos antes.`
          : "Acompanhe as datas do seu cronograma de estudo."}
      </p>

      {isAdmin && (
        <div
          style={{
            ...styles.reminderSettings,
            ...(isMobile ? styles.reminderSettingsMobile : {})
          }}
        >
          <label style={styles.reminderField}>
            <span style={styles.fieldLabel}>Avisar com antecedencia</span>
            <div style={styles.reminderInputWrap}>
              <input
                min="1"
                max="120"
                onChange={handleReminderLeadMinutesChange}
                style={styles.input}
                type="number"
                value={reminderLeadMinutes}
              />
              <span style={styles.reminderSuffix}>min</span>
            </div>
          </label>

          <span style={styles.reminderHint}>
            O aviso aparece apenas para administrador.
          </span>
        </div>
      )}

      {reminder && isAdmin && (
        <div style={styles.reminderOverlay}>
          <div
            style={{
              ...styles.reminderCard,
              ...(isMobile ? styles.reminderCardMobile : {})
            }}
          >
            <div style={styles.reminderIcon}>A</div>

            <div style={styles.reminderContent}>
              <strong style={styles.reminderTitle}>Aula proxima</strong>
              <p style={styles.reminderText}>
                A aula do usuario {reminder.username} vai comecar as {formatTime(reminder.scheduled_for)}.
              </p>
              <p style={styles.reminderMeta}>
                Aviso configurado para {reminderLeadMinutes} min antes.
              </p>
            </div>

            <button onClick={() => setReminder(null)} style={styles.dismissButton}>
              Fechar
            </button>
          </div>
        </div>
      )}

      <Calendar
        onChange={setSelectedDate}
        onActiveStartDateChange={handleMonthChange}
        tileContent={renderTileContent}
        value={selectedDate}
        locale="pt-BR"
      />

      {!selectedDate ? (
        <div style={styles.hintPanel}>
          Clique em uma data do calendario para abrir as opcoes.
        </div>
      ) : (
        <div style={styles.detailsPanel}>
          <div
            style={{
              ...styles.detailsHeader,
              ...(isMobile ? styles.detailsHeaderMobile : {})
            }}
          >
            <div>
              <span style={styles.panelEyebrow}>Data selecionada</span>
              <h4 style={styles.panelTitle}>{formatDate(selectedDate)}</h4>
            </div>

            <span style={styles.countBadge}>
              {selectedDateSchedules.length} aula{selectedDateSchedules.length === 1 ? "" : "s"}
            </span>
          </div>

          {loading ? (
            <p style={styles.infoText}>Carregando calendario...</p>
          ) : !isAdmin ? (
            <p style={styles.infoText}>
              O agendamento de aulas e os avisos antecipados ficam disponiveis apenas para administradores.
            </p>
          ) : (
            <>
              <form
                onSubmit={handleCreateSchedule}
                style={{
                  ...styles.form,
                  ...(isMobile ? styles.formMobile : {})
                }}
              >
                <label style={styles.field}>
                  <span style={styles.fieldLabel}>Usuario</span>
                  <select
                    onChange={event => setSelectedUserId(event.target.value)}
                    style={styles.select}
                    value={selectedUserId}
                  >
                    <option value="">Selecione um usuario</option>
                    {users.map(user => (
                      <option key={user.id} value={user.id}>
                        {user.username}
                      </option>
                    ))}
                  </select>
                </label>

                <label style={styles.field}>
                  <span style={styles.fieldLabel}>Hora da aula</span>
                  <input
                    onChange={event => setSelectedTime(event.target.value)}
                    style={styles.input}
                    type="time"
                    value={selectedTime}
                  />
                </label>

                <button disabled={saving} style={styles.saveButton} type="submit">
                  {saving ? "Salvando..." : "Adicionar aula"}
                </button>
              </form>

              {error && (
                <p style={styles.errorText}>{error}</p>
              )}

              <div style={styles.scheduleList}>
                {selectedDateSchedules.length === 0 ? (
                  <div style={styles.emptyCard}>
                    Nenhuma aula agendada para esta data.
                  </div>
                ) : (
                  selectedDateSchedules.map(schedule => (
                    <div
                      key={schedule.id}
                      style={{
                        ...styles.scheduleCard,
                        ...(isMobile ? styles.scheduleCardMobile : {})
                      }}
                    >
                      <div>
                        <strong style={styles.scheduleName}>{schedule.username}</strong>
                        <p style={styles.scheduleTime}>
                          Aula as {formatTime(schedule.scheduled_for)}
                        </p>
                      </div>

                      <button
                        onClick={() => handleDeleteSchedule(schedule.id)}
                        style={styles.deleteButton}
                        type="button"
                      >
                        Remover
                      </button>
                    </div>
                  ))
                )}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  )
}

function getMonthKey(date) {
  const current = new Date(date)
  const year = current.getFullYear()
  const month = String(current.getMonth() + 1).padStart(2, "0")
  return `${year}-${month}`
}

function getDateKey(value) {
  const current = value instanceof Date ? value : new Date(value)
  const year = current.getFullYear()
  const month = String(current.getMonth() + 1).padStart(2, "0")
  const day = String(current.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

function formatDate(value) {
  return new Date(value).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "long",
    year: "numeric"
  })
}

function formatTime(value) {
  return new Date(value).toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit"
  })
}

function loadReminderLeadMinutes() {
  const storedValue = Number(window.localStorage.getItem("lessonReminderLeadMinutes") || 6)

  if (!Number.isFinite(storedValue)) {
    return 6
  }

  return Math.min(120, Math.max(1, Math.round(storedValue)))
}

function playReminderTone() {
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext

    if (!AudioContextClass) {
      return
    }

    const audioContext = new AudioContextClass()
    const startAt = audioContext.currentTime + 0.05
    const pattern = [0, 0.3, 0.6]

    pattern.forEach((offset, index) => {
      const oscillator = audioContext.createOscillator()
      const gainNode = audioContext.createGain()

      oscillator.type = "sine"
      oscillator.frequency.setValueAtTime(index === pattern.length - 1 ? 1046 : 880, startAt + offset)

      gainNode.gain.setValueAtTime(0.0001, startAt + offset)
      gainNode.gain.exponentialRampToValueAtTime(0.18, startAt + offset + 0.02)
      gainNode.gain.exponentialRampToValueAtTime(0.0001, startAt + offset + 0.22)

      oscillator.connect(gainNode)
      gainNode.connect(audioContext.destination)
      oscillator.start(startAt + offset)
      oscillator.stop(startAt + offset + 0.24)
    })

    window.setTimeout(() => {
      audioContext.close().catch(() => {})
    }, 1400)
  } catch (soundError) {
    console.error("StudyCalendar reminder tone error:", soundError)
  }
}

const styles = {
  wrapper: {
    background: "linear-gradient(135deg, #ffffff 0%, #f8fbff 100%)",
    border: "1px solid rgba(148,163,184,0.18)",
    borderRadius: 22,
    boxShadow: "0 18px 34px rgba(15,23,42,0.08)",
    padding: 20
  },

  wrapperMobile: {
    padding: 16
  },

  header: {
    alignItems: "center",
    display: "flex",
    justifyContent: "space-between",
    gap: 16
  },

  headerMobile: {
    alignItems: "flex-start",
    flexDirection: "column"
  },

  eyebrow: {
    color: "#2563eb",
    display: "block",
    fontSize: 11,
    fontWeight: 800,
    letterSpacing: "0.08em",
    textTransform: "uppercase"
  },

  title: {
    color: "#0f172a",
    fontSize: 20,
    margin: "6px 0 0"
  },

  headerBadge: {
    background: "#eff6ff",
    borderRadius: 999,
    color: "#1d4ed8",
    fontSize: 12,
    fontWeight: 700,
    padding: "8px 12px"
  },

  subtitle: {
    color: "#64748b",
    fontSize: 14,
    lineHeight: 1.6,
    margin: "10px 0 16px"
  },

  reminderSettings: {
    alignItems: "end",
    background: "#ffffff",
    border: "1px solid rgba(148,163,184,0.16)",
    borderRadius: 18,
    display: "flex",
    gap: 16,
    justifyContent: "space-between",
    marginBottom: 16,
    padding: 14
  },

  reminderSettingsMobile: {
    alignItems: "stretch",
    flexDirection: "column"
  },

  reminderField: {
    display: "flex",
    flexDirection: "column",
    gap: 8,
    maxWidth: 220
  },

  reminderInputWrap: {
    alignItems: "center",
    display: "flex",
    gap: 10
  },

  reminderSuffix: {
    color: "#64748b",
    fontSize: 13,
    fontWeight: 700
  },

  reminderHint: {
    color: "#64748b",
    fontSize: 13,
    lineHeight: 1.5
  },

  reminderOverlay: {
    alignItems: "center",
    background: "rgba(15,23,42,0.26)",
    borderRadius: 22,
    display: "flex",
    inset: 0,
    justifyContent: "center",
    marginBottom: 16,
    padding: 16
  },

  reminderCard: {
    alignItems: "center",
    background: "linear-gradient(135deg, #fff7ed 0%, #ffedd5 100%)",
    border: "1px solid rgba(249,115,22,0.22)",
    borderRadius: 24,
    boxShadow: "0 22px 42px rgba(249,115,22,0.18)",
    color: "#7c2d12",
    display: "flex",
    gap: 16,
    justifyContent: "space-between",
    maxWidth: 720,
    padding: 20,
    width: "100%"
  },

  reminderCardMobile: {
    alignItems: "stretch",
    flexDirection: "column"
  },

  reminderIcon: {
    alignItems: "center",
    background: "linear-gradient(135deg, #f97316 0%, #fb923c 100%)",
    borderRadius: 18,
    color: "#ffffff",
    display: "inline-flex",
    fontSize: 24,
    fontWeight: 800,
    height: 56,
    justifyContent: "center",
    minWidth: 56
  },

  reminderContent: {
    display: "flex",
    flex: 1,
    flexDirection: "column",
    gap: 6
  },

  reminderTitle: {
    color: "#c2410c",
    fontSize: 18
  },

  reminderText: {
    color: "#7c2d12",
    fontSize: 15,
    lineHeight: 1.5,
    margin: 0
  },

  reminderMeta: {
    color: "#9a3412",
    fontSize: 13,
    fontWeight: 700,
    margin: 0
  },

  dismissButton: {
    background: "#ffffff",
    border: "1px solid rgba(249,115,22,0.24)",
    borderRadius: 12,
    color: "#c2410c",
    cursor: "pointer",
    fontSize: 13,
    fontWeight: 700,
    minHeight: 44,
    padding: "10px 14px"
  },

  detailsPanel: {
    background: "#ffffff",
    border: "1px solid rgba(148,163,184,0.16)",
    borderRadius: 18,
    marginTop: 16,
    padding: 16
  },

  hintPanel: {
    background: "#ffffff",
    border: "1px dashed rgba(148,163,184,0.3)",
    borderRadius: 18,
    color: "#64748b",
    marginTop: 16,
    padding: 16,
    textAlign: "center"
  },

  detailsHeader: {
    alignItems: "center",
    display: "flex",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 14
  },

  detailsHeaderMobile: {
    alignItems: "flex-start",
    flexDirection: "column"
  },

  panelEyebrow: {
    color: "#64748b",
    display: "block",
    fontSize: 11,
    fontWeight: 800,
    letterSpacing: "0.08em",
    textTransform: "uppercase"
  },

  panelTitle: {
    color: "#0f172a",
    fontSize: 18,
    margin: "6px 0 0"
  },

  countBadge: {
    background: "#f8fafc",
    borderRadius: 999,
    color: "#334155",
    fontSize: 12,
    fontWeight: 700,
    padding: "8px 12px"
  },

  infoText: {
    color: "#475569",
    margin: 0
  },

  form: {
    alignItems: "end",
    display: "grid",
    gap: 12,
    gridTemplateColumns: "minmax(0, 1.3fr) minmax(130px, 0.7fr) auto"
  },

  formMobile: {
    alignItems: "stretch",
    gridTemplateColumns: "1fr"
  },

  field: {
    display: "flex",
    flexDirection: "column",
    gap: 8
  },

  fieldLabel: {
    color: "#334155",
    fontSize: 13,
    fontWeight: 700
  },

  select: {
    background: "#f8fafc",
    border: "1px solid rgba(148,163,184,0.22)",
    borderRadius: 12,
    color: "#0f172a",
    fontSize: 14,
    minHeight: 44,
    padding: "0 12px"
  },

  input: {
    background: "#f8fafc",
    border: "1px solid rgba(148,163,184,0.22)",
    borderRadius: 12,
    color: "#0f172a",
    fontSize: 14,
    minHeight: 44,
    padding: "0 12px"
  },

  saveButton: {
    background: "linear-gradient(135deg, #2563eb 0%, #0ea5e9 100%)",
    border: "none",
    borderRadius: 12,
    color: "#ffffff",
    cursor: "pointer",
    fontSize: 14,
    fontWeight: 700,
    minHeight: 44,
    padding: "0 16px"
  },

  errorText: {
    color: "#b91c1c",
    margin: "12px 0 0"
  },

  scheduleList: {
    display: "flex",
    flexDirection: "column",
    gap: 10,
    marginTop: 16
  },

  emptyCard: {
    background: "#f8fafc",
    borderRadius: 14,
    color: "#64748b",
    padding: 14
  },

  scheduleCard: {
    alignItems: "center",
    background: "#f8fafc",
    border: "1px solid rgba(148,163,184,0.12)",
    borderRadius: 16,
    display: "flex",
    justifyContent: "space-between",
    gap: 14,
    padding: 14
  },

  scheduleCardMobile: {
    alignItems: "stretch",
    flexDirection: "column"
  },

  scheduleName: {
    color: "#0f172a",
    display: "block"
  },

  scheduleTime: {
    color: "#64748b",
    fontSize: 13,
    margin: "6px 0 0"
  },

  deleteButton: {
    background: "#ffffff",
    border: "1px solid rgba(239,68,68,0.18)",
    borderRadius: 10,
    color: "#dc2626",
    cursor: "pointer",
    fontSize: 12,
    fontWeight: 700,
    padding: "8px 12px"
  },

  tileBadge: {
    alignItems: "center",
    background: "#2563eb",
    borderRadius: 999,
    color: "#ffffff",
    display: "inline-flex",
    fontSize: 10,
    fontWeight: 700,
    height: 18,
    justifyContent: "center",
    margin: "4px auto 0",
    minWidth: 18
  }
}

export default StudyCalendar
