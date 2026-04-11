import { useEffect, useMemo, useState } from "react"
import { Link, useLocation, useNavigate } from "react-router-dom"
import {
  BookOpen,
  GraduationCap,
  Layers,
  LayoutDashboard,
  LogOut,
  PlusCircle,
  Shield,
  Sparkles,
  Video as VideoIcon,
  Zap
} from "lucide-react"

import { getMe, getUploadUrl, uploadPhoto } from "../services/api"
import useResponsive from "../hooks/useResponsive"

function Sidebar() {
  const location = useLocation()
  const navigate = useNavigate()
  const { isMobile } = useResponsive()

  const [username, setUsername] = useState("")
  const [photo, setPhoto] = useState("")
  const [isAdmin, setIsAdmin] = useState(false)

  useEffect(() => {
    async function loadUser() {
      try {
        const data = await getMe()

        if (typeof data === "string") {
          setUsername(data)
          setIsAdmin(false)
          return
        }

        if (data?.username) {
          setUsername(data.username)
        }

        if (data?.photo) {
          setPhoto(getUploadUrl(data.photo, true))
        }

        setIsAdmin(Boolean(data?.is_admin))
      } catch {
        setUsername("")
        setPhoto("")
        setIsAdmin(false)
      }
    }

    loadUser()
  }, [])

  async function handleUpload(event) {
    const file = event.target.files[0]

    if (!file) {
      return
    }

    try {
      const response = await uploadPhoto(file)

      if (response?.photo) {
        setPhoto(getUploadUrl(response.photo, true))
      }
    } catch (error) {
      console.error(error)
    }
  }

  function handleLogout() {
    localStorage.removeItem("token")
    navigate("/login")
  }

  const items = useMemo(() => {
    const baseItems = [
      { label: "Dashboard", path: "/", icon: <LayoutDashboard size={18} /> },
      { label: "Study", path: "/study", icon: <BookOpen size={18} /> },
      { label: "Decks", path: "/decks", icon: <Layers size={18} /> },
      { label: "Create Card", path: "/create", icon: <PlusCircle size={18} /> },
      { label: "AI Generator", path: "/ai", icon: <Sparkles size={18} /> },
      { label: "Grammar", path: "/grammar", icon: <GraduationCap size={18} /> },
      { label: "English Rush", path: "/rush", icon: <Zap size={18} /> },
      { label: "Reading", path: "/reading", icon: <BookOpen size={18} /> },
      { label: "Video", path: "/video", icon: <VideoIcon size={18} /> }
    ]

    if (isAdmin) {
      baseItems.push({ label: "Admin", path: "/admin", icon: <Shield size={18} /> })
    }

    return baseItems
  }, [isAdmin])

  return (
    <div
      style={{
        ...styles.sidebar,
        ...(isMobile ? styles.sidebarMobile : {})
      }}
    >
      <div
        style={{
          ...styles.userBox,
          ...(isMobile ? styles.userBoxMobile : {})
        }}
      >
        <label style={styles.avatarUpload}>
          <div style={styles.avatar}>
            {photo ? (
              <img src={photo} alt="avatar" style={styles.avatarImg} />
            ) : (
              username?.charAt(0)?.toUpperCase()
            )}
          </div>
          <input type="file" hidden onChange={handleUpload} />
        </label>

        <div style={styles.userMeta}>
          <div style={styles.accountLabel}>Conta ativa</div>
          <div style={styles.username}>{username || "Guest"}</div>
          <div style={styles.role}>{isAdmin ? "Administrator" : "Student"}</div>
        </div>
      </div>

      <div style={styles.sectionLabel}>Menu principal</div>

      <div
        style={{
          ...styles.menu,
          ...(isMobile ? styles.menuMobile : {})
        }}
      >
        {items.map(item => {
          const active =
            item.path === "/"
              ? location.pathname === "/"
              : location.pathname.startsWith(item.path)

          return (
            <Link
              key={item.path}
              to={item.path}
              style={{
                ...styles.link,
                ...(isMobile ? styles.linkMobile : {}),
                ...(active ? styles.activeLink : {})
              }}
            >
              <span
                style={{
                  ...styles.linkIcon,
                  ...(active ? styles.linkIconActive : {})
                }}
              >
                {item.icon}
              </span>
              <span style={styles.linkText}>{item.label}</span>
            </Link>
          )
        })}
      </div>

      <div
        style={{
          ...styles.bottom,
          ...(isMobile ? styles.bottomMobile : {})
        }}
      >
        <button onClick={handleLogout} style={styles.logout}>
          <LogOut size={18} />
          Sair
        </button>
      </div>
    </div>
  )
}

const styles = {
  sidebar: {
    width: 268,
    background: "linear-gradient(180deg, #0f172a 0%, #111c36 100%)",
    color: "#fff",
    minHeight: "100dvh",
    padding: "18px 18px 20px",
    display: "flex",
    flexDirection: "column",
    borderRight: "1px solid rgba(148,163,184,0.14)",
    boxShadow: "inset -1px 0 0 rgba(255,255,255,0.02)"
  },

  sidebarMobile: {
    width: "100%",
    minHeight: "auto",
    padding: "14px 14px 10px",
    gap: 12
  },

  userBox: {
    display: "flex",
    alignItems: "center",
    gap: 12,
    marginBottom: 18,
    padding: "14px 12px",
    borderRadius: 20,
    background: "linear-gradient(135deg, rgba(99,102,241,0.18) 0%, rgba(15,23,42,0.1) 100%)",
    border: "1px solid rgba(148,163,184,0.14)"
  },

  userBoxMobile: {
    marginBottom: 0
  },

  avatarUpload: {
    cursor: "pointer"
  },

  avatar: {
    width: 52,
    height: 52,
    borderRadius: "50%",
    background: "linear-gradient(135deg, #7c3aed 0%, #4f46e5 100%)",
    overflow: "hidden",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    fontWeight: "bold",
    boxShadow: "0 14px 24px rgba(79,70,229,0.28)"
  },

  avatarImg: {
    width: "100%",
    height: "100%",
    objectFit: "cover"
  },

  userMeta: {
    minWidth: 0
  },

  accountLabel: {
    color: "#93c5fd",
    fontSize: 10,
    fontWeight: 800,
    letterSpacing: "0.12em",
    textTransform: "uppercase",
    marginBottom: 4
  },

  username: {
    fontWeight: 700,
    fontSize: 22,
    lineHeight: 1.05,
    marginBottom: 4
  },

  role: {
    fontSize: 12,
    color: "rgba(226,232,240,0.72)"
  },

  sectionLabel: {
    color: "#64748b",
    fontSize: 11,
    fontWeight: 800,
    letterSpacing: "0.1em",
    textTransform: "uppercase",
    margin: "0 6px 10px"
  },

  menu: {
    flex: 1,
    overflowY: "auto",
    paddingRight: 4
  },

  menuMobile: {
    display: "flex",
    gap: 10,
    overflowX: "auto",
    overflowY: "hidden",
    paddingBottom: 4
  },

  link: {
    color: "#e2e8f0",
    textDecoration: "none",
    padding: "11px 12px",
    borderRadius: 16,
    display: "flex",
    alignItems: "center",
    gap: 12,
    marginBottom: 6,
    border: "1px solid transparent",
    background: "transparent"
  },

  linkMobile: {
    flex: "0 0 auto",
    whiteSpace: "nowrap"
  },

  linkIcon: {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    width: 36,
    height: 36,
    borderRadius: 12,
    background: "rgba(148,163,184,0.08)",
    color: "inherit",
    flexShrink: 0
  },

  linkIconActive: {
    background: "rgba(255,255,255,0.16)",
    color: "#ffffff"
  },

  linkText: {
    fontSize: 16,
    fontWeight: 600,
    letterSpacing: "-0.01em"
  },

  activeLink: {
    background: "linear-gradient(135deg, #4f46e5 0%, #6366f1 100%)",
    border: "1px solid rgba(129,140,248,0.4)",
    boxShadow: "0 16px 28px rgba(79,70,229,0.24)",
    color: "#ffffff"
  },

  bottom: {
    marginTop: "auto",
    paddingTop: 14
  },

  bottomMobile: {
    marginTop: 0
  },

  logout: {
    width: "100%",
    padding: "14px 16px",
    borderRadius: 16,
    border: "none",
    background: "linear-gradient(135deg, #ef4444 0%, #f97316 100%)",
    color: "#fff",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    cursor: "pointer",
    fontSize: 15,
    fontWeight: 700,
    boxShadow: "0 18px 30px rgba(239,68,68,0.22)"
  }
}

export default Sidebar
