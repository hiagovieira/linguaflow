import { useEffect, useState } from "react"
import { Navigate, useLocation } from "react-router-dom"

import { getMe } from "../services/api"

const SESSION_CHECK_INTERVAL = 60000

function AuthGuard({ children }) {
  const location = useLocation()
  const [status, setStatus] = useState("checking")

  useEffect(() => {
    let isMounted = true

    async function validateSession() {
      const token = localStorage.getItem("token")

      if (!token) {
        if (isMounted) {
          setStatus("invalid")
        }
        return
      }

      try {
        const user = await getMe()

        if (!isMounted) {
          return
        }

        if (user?.id) {
          setStatus("valid")
          return
        }

        localStorage.removeItem("token")
        setStatus("invalid")
      } catch (error) {
        if (!isMounted) {
          return
        }

        console.error("AuthGuard validation error:", error)
        localStorage.removeItem("token")
        setStatus("invalid")
      }
    }

    function handleStorageChange(event) {
      if (event.key === "token" && !event.newValue && isMounted) {
        setStatus("invalid")
      }
    }

    setStatus("checking")
    validateSession()

    const intervalId = window.setInterval(validateSession, SESSION_CHECK_INTERVAL)
    window.addEventListener("storage", handleStorageChange)

    return () => {
      isMounted = false
      window.clearInterval(intervalId)
      window.removeEventListener("storage", handleStorageChange)
    }
  }, [location.pathname])

  if (status === "checking") {
    return <div style={styles.loading}>Validando sessao...</div>
  }

  if (status !== "valid") {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }

  return children
}

const styles = {
  loading: {
    alignItems: "center",
    color: "#334155",
    display: "flex",
    height: "100vh",
    justifyContent: "center",
    width: "100%"
  }
}

export default AuthGuard
