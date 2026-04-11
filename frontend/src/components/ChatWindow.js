import { useState } from "react"

function ChatWindow({ user, onBack }) {

  const [messages, setMessages] = useState([])
  const [input, setInput] = useState("")

  function sendMessage() {
    if (!input) return

    setMessages(prev => [...prev, { text: input, fromMe: true }])
    setInput("")
  }

  return (
    <div style={styles.container}>

      <button onClick={onBack} style={styles.back}>
        ← Voltar
      </button>

      <h4>Chat com {user.name}</h4>

      <div style={styles.messages}>
        {messages.map((msg, i) => (
          <div
            key={i}
            style={{
              ...styles.message,
              alignSelf: msg.fromMe ? "flex-end" : "flex-start"
            }}
          >
            {msg.text}
          </div>
        ))}
      </div>

      <div style={styles.inputBox}>
        <input
          value={input}
          onChange={e => setInput(e.target.value)}
          placeholder="Digite..."
          style={styles.input}
        />
        <button onClick={sendMessage} style={styles.send}>
          Enviar
        </button>
      </div>

    </div>
  )
}

const styles = {
  container: {
    display: "flex",
    flexDirection: "column",
    height: "100%"
  },

  back: {
    marginBottom: 10,
    background: "none",
    border: "none",
    color: "#fff",
    cursor: "pointer"
  },

  messages: {
    flex: 1,
    overflowY: "auto",
    display: "flex",
    flexDirection: "column",
    gap: 10
  },

  message: {
    padding: 10,
    background: "#6366f1",
    borderRadius: 10,
    maxWidth: "70%"
  },

  inputBox: {
    display: "flex",
    gap: 5,
    marginTop: 10
  },

  input: {
    flex: 1,
    padding: 8,
    borderRadius: 8,
    border: "none"
  },

  send: {
    padding: "8px 12px",
    borderRadius: 8,
    border: "none",
    background: "#6366f1",
    color: "#fff",
    cursor: "pointer"
  }
}

export default ChatWindow