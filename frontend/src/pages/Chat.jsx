import { useEffect, useRef, useState } from "react"

import {
  createChatSocket,
  getMessages,
  getOnlineUsers,
  getUsers,
  sendPresenceHeartbeat
} from "../services/api"
import useResponsive from "../hooks/useResponsive"

function Chat({ userId }) {
  const { isMobile } = useResponsive()
  const [users, setUsers] = useState([])
  const [selectedUser, setSelectedUser] = useState(null)
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState("")
  const [onlineUsers, setOnlineUsers] = useState([])
  const [typingUser, setTypingUser] = useState(null)

  const bottomRef = useRef(null)
  const socketRef = useRef(null)
  const typingTimeoutRef = useRef(null)
  const reconnectTimeoutRef = useRef(null)
  const heartbeatIntervalRef = useRef(null)
  const onlinePollIntervalRef = useRef(null)
  const connectTimeoutRef = useRef(null)
  const outgoingCallRef = useRef(null)
  const callWindowRef = useRef(null)

  function openCallTarget(url) {
    if (callWindowRef.current && !callWindowRef.current.closed) {
      callWindowRef.current.location.href = url
      callWindowRef.current.focus?.()
      return
    }

    const openedWindow = window.open(url, "_blank")

    if (openedWindow) {
      callWindowRef.current = openedWindow
      return
    }

    window.location.href = url
  }

  useEffect(() => {
    async function loadUsers() {
      try {
        const data = await getUsers()
        setUsers(Array.isArray(data) ? data : [])
      } catch (err) {
        console.error(err)
        setUsers([])
      }
    }

    loadUsers()
  }, [])

  useEffect(() => {
    if (!userId) {
      return undefined
    }

    let cancelled = false

    async function syncOnlineUsers() {
      try {
        const data = await getOnlineUsers()

        if (cancelled) {
          return
        }

        setOnlineUsers(normalizeOnlineUsers(data?.online))
      } catch (error) {
        console.error("Chat online status error:", error)
      }
    }

    async function sendHeartbeat() {
      try {
        const data = await sendPresenceHeartbeat()

        if (cancelled) {
          return
        }

        if (Array.isArray(data?.online)) {
          setOnlineUsers(normalizeOnlineUsers(data.online))
        }
      } catch (error) {
        console.error("Chat heartbeat error:", error)
      }
    }

    function connectSocket() {
      const socket = createChatSocket(userId)
      socketRef.current = socket

      socket.onopen = () => {
        sendHeartbeat()
        syncOnlineUsers()
      }

      socket.onmessage = event => {
        const data = JSON.parse(event.data)

        if (data.type === "message") {
          setMessages(prev => [...prev, data])
        }

        if (data.type === "status") {
          setOnlineUsers(normalizeOnlineUsers(data.online))
        }

        if (data.type === "typing") {
          setTypingUser(data.from)
          clearTimeout(typingTimeoutRef.current)
          typingTimeoutRef.current = setTimeout(() => {
            setTypingUser(null)
          }, 1500)
        }

        if (data.type === "call") {
          const accept = window.confirm("Chamada recebida. Aceitar?")
          const roomId = String(data.room || "")

          if (socket.readyState === WebSocket.OPEN) {
            socket.send(JSON.stringify({
              type: "call-response",
              to: data.from,
              accepted: accept,
              room: roomId
            }))
          }

          if (accept && roomId) {
            openCallTarget(`/call?user=${data.from}&mode=callee&self=${userId}&room=${encodeURIComponent(roomId)}`)
          }
        }

        if (data.type === "call-response") {
          const outgoingCall = outgoingCallRef.current
          const requestedUserId = outgoingCall?.userId
          const requestedRoomId = outgoingCall?.roomId

          if (!requestedUserId || Number(data.from) !== Number(requestedUserId)) {
            return
          }

          if (data.accepted) {
            outgoingCallRef.current = null
            const roomId = String(data.room || requestedRoomId || "")

            if (!roomId) {
              window.alert("A chamada foi aceita, mas a sala nao foi criada corretamente.")
              return
            }

            openCallTarget(`/call?user=${data.from}&mode=caller&self=${userId}&room=${encodeURIComponent(roomId)}`)
            return
          }

          outgoingCallRef.current = null
          if (callWindowRef.current && !callWindowRef.current.closed) {
            callWindowRef.current.close()
            callWindowRef.current = null
          }
          window.alert("A outra pessoa recusou a chamada.")
        }
      }

      socket.onerror = error => {
        console.error("Chat socket error:", error)
      }

      socket.onclose = () => {
        socketRef.current = null

        if (!cancelled) {
          reconnectTimeoutRef.current = window.setTimeout(connectSocket, 2500)
        }
      }
    }

    connectTimeoutRef.current = window.setTimeout(connectSocket, 80)
    sendHeartbeat()
    syncOnlineUsers()

    heartbeatIntervalRef.current = window.setInterval(sendHeartbeat, 15000)
    onlinePollIntervalRef.current = window.setInterval(syncOnlineUsers, 5000)

    return () => {
      cancelled = true
      clearTimeout(typingTimeoutRef.current)
      window.clearTimeout(connectTimeoutRef.current)
      window.clearTimeout(reconnectTimeoutRef.current)
      window.clearInterval(heartbeatIntervalRef.current)
      window.clearInterval(onlinePollIntervalRef.current)
      if (socketRef.current?.readyState === WebSocket.OPEN) {
        socketRef.current.close()
      } else if (socketRef.current) {
        socketRef.current.onopen = null
        socketRef.current.onmessage = null
        socketRef.current.onerror = null
        socketRef.current.onclose = null
      }
      socketRef.current = null
    }
  }, [userId])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages])

  async function selectUser(user) {
    setSelectedUser(user)

    try {
      const data = await getMessages(userId, user.id)
      setMessages(Array.isArray(data) ? data : [])
    } catch (err) {
      console.error(err)
      setMessages([])
    }
  }

  function sendMessage() {
    const socket = socketRef.current

    if (!selectedUser || !input || !socket || socket.readyState !== WebSocket.OPEN) {
      return
    }

    socket.send(JSON.stringify({
      type: "message",
      to: selectedUser.id,
      message: input
    }))

    setInput("")
  }

  function openCall() {
    const socket = socketRef.current

    if (!selectedUser || !socket || socket.readyState !== WebSocket.OPEN) {
      return
    }

    if (outgoingCallRef.current === selectedUser.id) {
      return
    }

    if (!callWindowRef.current || callWindowRef.current.closed) {
      callWindowRef.current = window.open("", "_blank")

      if (callWindowRef.current) {
        callWindowRef.current.document.write(`
          <html>
            <head>
              <title>LinguaFlow Call</title>
              <style>
                body {
                  margin: 0;
                  min-height: 100vh;
                  display: flex;
                  align-items: center;
                  justify-content: center;
                  background: linear-gradient(135deg, #0f172a 0%, #1d4ed8 100%);
                  color: #ffffff;
                  font-family: Arial, sans-serif;
                  text-align: center;
                  padding: 24px;
                  box-sizing: border-box;
                }
                .card {
                  max-width: 420px;
                }
                h1 {
                  font-size: 26px;
                  margin-bottom: 10px;
                }
                p {
                  line-height: 1.6;
                  margin: 0;
                  color: rgba(255,255,255,0.84);
                }
              </style>
            </head>
            <body>
              <div class="card">
                <h1>Aguardando aceite...</h1>
                <p>A janela da chamada vai abrir automaticamente assim que o outro usuario aceitar.</p>
              </div>
            </body>
          </html>
        `)
        callWindowRef.current.document.close()
      }
    }

    const roomId = buildCallRoomId(userId, selectedUser.id)

    outgoingCallRef.current = {
      userId: selectedUser.id,
      roomId
    }
    socket.send(JSON.stringify({
      type: "call",
      to: selectedUser.id,
      room: roomId
    }))
  }

  function handleInputChange(event) {
    const socket = socketRef.current
    setInput(event.target.value)

    if (!socket || !selectedUser || socket.readyState !== WebSocket.OPEN) {
      return
    }

    socket.send(JSON.stringify({
      type: "typing",
      to: selectedUser.id
    }))
  }

  const visibleUsers = users.filter(user => Number(user.id) !== Number(userId))
  const selectedUserOnline = selectedUser ? onlineUsers.includes(Number(selectedUser.id)) : false

  return (
    <div
      style={{
        ...styles.container,
        ...(isMobile ? styles.containerMobile : {})
      }}
    >
      <aside
        style={{
          ...styles.users,
          ...(isMobile ? styles.usersMobile : {})
        }}
      >
        <div style={styles.sidebarHeader}>
          <div>
            <span style={styles.sidebarEyebrow}>Mensagens</span>
            <h4 style={styles.sidebarTitle}>Conversas</h4>
          </div>

          <span style={styles.sidebarBadge}>{visibleUsers.length}</span>
        </div>

        <p style={styles.sidebarText}>
          Escolha um usuario para conversar em tempo real.
        </p>

        <div
          style={{
            ...styles.userList,
            ...(isMobile ? styles.userListMobile : {})
          }}
        >
          {visibleUsers.map(user => {
            const online = onlineUsers.includes(Number(user.id))
            const selected = selectedUser?.id === user.id

            return (
              <div
                key={user.id}
                onClick={() => selectUser(user)}
                style={{
                  ...styles.user,
                  ...(isMobile ? styles.userMobile : {}),
                  ...(selected ? styles.userSelected : {})
                }}
              >
                <div style={styles.userAvatar}>
                  {getInitials(user.username)}
                </div>

                <div style={styles.userMeta}>
                  <strong style={styles.userName}>{user.username}</strong>
                  <span style={styles.userStatus}>
                    <span
                      style={{
                        ...styles.dot,
                        background: online ? "#22c55e" : "#94a3b8"
                      }}
                    />
                    {online ? "Online" : "Offline"}
                  </span>
                </div>
              </div>
            )
          })}
        </div>
      </aside>

      <div
        style={{
          ...styles.chat,
          ...(isMobile ? styles.chatMobile : {})
        }}
      >
        <div
          style={{
            ...styles.header,
            ...(isMobile ? styles.headerMobile : {})
          }}
        >
          <div>
            <span style={styles.headerEyebrow}>Chat</span>
            <div style={styles.headerTitleRow}>
              <strong style={styles.headerTitle}>
                {selectedUser
                  ? typingUser === selectedUser.id
                    ? `${selectedUser.username} digitando...`
                    : selectedUser.username
                  : "Selecione um usuario"}
              </strong>
              {selectedUser && (
                <span
                  style={{
                    ...styles.headerStatus,
                    color: selectedUserOnline ? "#166534" : "#475569",
                    background: selectedUserOnline ? "#ecfdf5" : "#f1f5f9"
                  }}
                >
                  {selectedUserOnline ? "Online agora" : "Ausente"}
                </span>
              )}
            </div>
          </div>

          {selectedUser && (
            <button style={styles.callBtn} onClick={openCall}>
              Ligar
            </button>
          )}
        </div>

        <div
          style={{
            ...styles.messages,
            ...(isMobile ? styles.messagesMobile : {})
          }}
        >
          {!selectedUser ? (
            <div style={styles.emptyState}>
              <div style={styles.emptyIcon}>?</div>
              <strong style={styles.emptyTitle}>Nenhuma conversa selecionada</strong>
              <p style={styles.emptyText}>
                Escolha um contato na lateral para abrir o chat.
              </p>
            </div>
          ) : messages.length === 0 ? (
            <div style={styles.emptyState}>
              <div style={styles.emptyIcon}>{getInitials(selectedUser.username)}</div>
              <strong style={styles.emptyTitle}>Comece a conversa</strong>
              <p style={styles.emptyText}>
                Envie a primeira mensagem para iniciar o atendimento.
              </p>
            </div>
          ) : messages.map(message => {
            const isMe = message.from === userId

            return (
              <div
                key={message.id ?? `${message.from}-${message.to}-${message.message}`}
                style={{
                  ...styles.messageRow,
                  justifyContent: isMe ? "flex-end" : "flex-start"
                }}
              >
                <div
                  style={{
                    ...styles.message,
                    ...(isMe ? styles.messageMe : styles.messageOther)
                  }}
                >
                  {message.message}
                </div>
              </div>
            )
          })}

          <div ref={bottomRef} />
        </div>

        <div
          style={{
            ...styles.inputBox,
            ...(isMobile ? styles.inputBoxMobile : {})
          }}
        >
          <input
            value={input}
            onChange={handleInputChange}
            placeholder="Digite uma mensagem..."
            style={styles.input}
          />

          <button onClick={sendMessage} style={styles.sendBtn}>
            Enviar
          </button>
        </div>
      </div>
    </div>
  )
}

function getInitials(name = "") {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map(part => part[0]?.toUpperCase() || "")
    .join("")
}

function normalizeOnlineUsers(values) {
  if (!Array.isArray(values)) {
    return []
  }

  return values
    .map(value => Number(value))
    .filter(value => Number.isFinite(value))
}

function buildCallRoomId(userId, targetUserId) {
  const participants = [Number(userId), Number(targetUserId)]
    .filter(value => Number.isFinite(value))
    .sort((left, right) => left - right)

  return `call-${participants.join("-")}-${Date.now()}`
}

const styles = {
  container: {
    display: "grid",
    gridTemplateColumns: "minmax(220px, 280px) minmax(0, 1fr)",
    height: "100%",
    borderRadius: 20,
    overflow: "hidden",
    background: "#f8fafc"
  },

  containerMobile: {
    gridTemplateColumns: "1fr",
    gridTemplateRows: "auto minmax(0, 1fr)",
    height: "100%"
  },

  users: {
    display: "flex",
    flexDirection: "column",
    gap: 14,
    background: "linear-gradient(180deg, #ffffff 0%, #f8fafc 100%)",
    borderRight: "1px solid rgba(148,163,184,0.16)",
    padding: 18
  },

  usersMobile: {
    borderRight: "none",
    borderBottom: "1px solid rgba(148,163,184,0.16)",
    padding: 14
  },

  sidebarHeader: {
    alignItems: "center",
    display: "flex",
    justifyContent: "space-between",
    gap: 12
  },

  sidebarEyebrow: {
    color: "#2563eb",
    display: "block",
    fontSize: 11,
    fontWeight: 800,
    letterSpacing: "0.1em",
    textTransform: "uppercase"
  },

  sidebarTitle: {
    color: "#0f172a",
    fontSize: 20,
    margin: "6px 0 0"
  },

  sidebarBadge: {
    alignItems: "center",
    background: "#eff6ff",
    borderRadius: 999,
    color: "#1d4ed8",
    display: "inline-flex",
    fontSize: 12,
    fontWeight: 700,
    height: 32,
    justifyContent: "center",
    minWidth: 32,
    padding: "0 10px"
  },

  sidebarText: {
    color: "#64748b",
    fontSize: 13,
    lineHeight: 1.5,
    margin: 0
  },

  userList: {
    display: "flex",
    flexDirection: "column",
    gap: 10,
    overflowY: "auto",
    paddingRight: 4
  },

  userListMobile: {
    flexDirection: "row",
    overflowX: "auto",
    overflowY: "hidden",
    paddingRight: 0
  },

  user: {
    alignItems: "center",
    background: "#ffffff",
    border: "1px solid rgba(148,163,184,0.14)",
    borderRadius: 16,
    cursor: "pointer",
    display: "flex",
    gap: 12,
    padding: 12,
    transition: "background 0.2s ease, border-color 0.2s ease, transform 0.2s ease"
  },

  userMobile: {
    flex: "0 0 220px"
  },

  userSelected: {
    background: "#eff6ff",
    borderColor: "rgba(37,99,235,0.24)"
  },

  userAvatar: {
    alignItems: "center",
    background: "linear-gradient(135deg, #dbeafe 0%, #bfdbfe 100%)",
    borderRadius: 14,
    color: "#1d4ed8",
    display: "inline-flex",
    fontSize: 13,
    fontWeight: 800,
    height: 42,
    justifyContent: "center",
    minWidth: 42
  },

  userMeta: {
    display: "flex",
    flexDirection: "column",
    gap: 4,
    minWidth: 0
  },

  userName: {
    color: "#0f172a",
    fontSize: 14,
    lineHeight: 1.2
  },

  userStatus: {
    alignItems: "center",
    color: "#64748b",
    display: "flex",
    fontSize: 12,
    gap: 6
  },

  dot: {
    width: 8,
    height: 8,
    borderRadius: "50%"
  },

  chat: {
    flex: 1,
    display: "flex",
    flexDirection: "column",
    minWidth: 0,
    background: "linear-gradient(180deg, #ffffff 0%, #f8fafc 100%)"
  },

  chatMobile: {
    minHeight: 420
  },

  header: {
    alignItems: "center",
    background: "linear-gradient(180deg, #ffffff 0%, #f8fafc 100%)",
    borderBottom: "1px solid rgba(148,163,184,0.16)",
    color: "#0f172a",
    display: "flex",
    justifyContent: "space-between",
    gap: 16,
    padding: "18px 20px"
  },

  headerMobile: {
    alignItems: "flex-start",
    flexDirection: "column"
  },

  headerEyebrow: {
    color: "#2563eb",
    display: "block",
    fontSize: 11,
    fontWeight: 800,
    letterSpacing: "0.08em",
    textTransform: "uppercase"
  },

  headerTitleRow: {
    alignItems: "center",
    display: "flex",
    flexWrap: "wrap",
    gap: 10,
    marginTop: 6
  },

  headerTitle: {
    color: "#0f172a",
    fontSize: 18,
    fontWeight: 700
  },

  headerStatus: {
    borderRadius: 999,
    fontSize: 12,
    fontWeight: 700,
    padding: "6px 10px"
  },

  callBtn: {
    background: "linear-gradient(135deg, #2563eb 0%, #0ea5e9 100%)",
    border: "none",
    borderRadius: 12,
    boxShadow: "0 14px 24px rgba(37,99,235,0.22)",
    color: "#fff",
    cursor: "pointer",
    fontSize: 13,
    fontWeight: 700,
    padding: "10px 16px"
  },

  messages: {
    flex: 1,
    overflowY: "auto",
    padding: 18,
    display: "flex",
    flexDirection: "column",
    background: "radial-gradient(circle at top, rgba(219,234,254,0.45), transparent 40%), linear-gradient(180deg, #f8fbff 0%, #f1f5f9 100%)"
  },

  messagesMobile: {
    padding: 14
  },

  messageRow: {
    display: "flex",
    marginBottom: 10
  },

  message: {
    borderRadius: 18,
    boxShadow: "0 12px 22px rgba(15,23,42,0.08)",
    lineHeight: 1.45,
    maxWidth: "70%",
    padding: "12px 14px"
  },

  messageMe: {
    background: "linear-gradient(135deg, #2563eb 0%, #0ea5e9 100%)",
    borderBottomRightRadius: 6,
    color: "#ffffff"
  },

  messageOther: {
    background: "#ffffff",
    border: "1px solid rgba(148,163,184,0.18)",
    borderBottomLeftRadius: 6,
    color: "#0f172a"
  },

  inputBox: {
    display: "flex",
    gap: 12,
    padding: 16,
    borderTop: "1px solid rgba(148,163,184,0.16)",
    background: "#ffffff"
  },

  inputBoxMobile: {
    flexDirection: "column"
  },

  input: {
    flex: 1,
    padding: "12px 16px",
    borderRadius: 14,
    border: "1px solid rgba(148,163,184,0.24)",
    background: "#f8fafc",
    color: "#0f172a",
    fontSize: 14,
    outline: "none"
  },

  sendBtn: {
    padding: "12px 18px",
    borderRadius: 14,
    border: "none",
    background: "linear-gradient(135deg, #0f172a 0%, #334155 100%)",
    boxShadow: "0 14px 24px rgba(15,23,42,0.16)",
    color: "#fff",
    cursor: "pointer",
    fontSize: 13,
    fontWeight: 700
  },

  emptyState: {
    alignItems: "center",
    color: "#64748b",
    display: "flex",
    flex: 1,
    flexDirection: "column",
    justifyContent: "center",
    padding: 24,
    textAlign: "center"
  },

  emptyIcon: {
    alignItems: "center",
    background: "linear-gradient(135deg, #dbeafe 0%, #bfdbfe 100%)",
    borderRadius: 20,
    color: "#1d4ed8",
    display: "inline-flex",
    fontSize: 20,
    fontWeight: 800,
    height: 56,
    justifyContent: "center",
    marginBottom: 14,
    minWidth: 56
  },

  emptyTitle: {
    color: "#0f172a",
    fontSize: 16,
    marginBottom: 8
  },

  emptyText: {
    margin: 0,
    maxWidth: 320
  }
}

export default Chat
