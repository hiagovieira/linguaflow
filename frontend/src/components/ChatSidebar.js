import { useState, useEffect } from "react"
import ChatWindow from "./ChatWindow"

function ChatSidebar() {

  const [users, setUsers] = useState([])
  const [selectedUser, setSelectedUser] = useState(null)

  useEffect(() => {
    // depois você conecta com API
    setUsers([
      { id: 1, name: "João" },
      { id: 2, name: "Maria" },
      { id: 3, name: "Carlos" }
    ])
  }, [])

  return (
    <div style={styles.sidebar}>

      <h3>Chat</h3>

      {!selectedUser ? (
        <div>
          {users.map(user => (
            <div
              key={user.id}
              style={styles.user}
              onClick={() => setSelectedUser(user)}
            >
              {user.name}
            </div>
          ))}
        </div>
      ) : (
        <ChatWindow
          user={selectedUser}
          onBack={() => setSelectedUser(null)}
        />
      )}

    </div>
  )
}

const styles = {
  sidebar: {
    width: 280,
    background: "#020617",
    color: "#fff",
    padding: 15,
    display: "flex",
    flexDirection: "column"
  },

  user: {
    padding: 10,
    borderRadius: 8,
    cursor: "pointer",
    marginBottom: 6,
    background: "#1e293b"
  }
}

export default ChatSidebar