import { useEffect, useState } from "react"
import { Link, useNavigate } from "react-router-dom"

import AuthShell from "../components/AuthShell"
import { login } from "../services/api"

export default function Login() {
  const navigate = useNavigate()

  const [username, setUsername] = useState("")
  const [password, setPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (localStorage.getItem("token")) {
      navigate("/")
    }
  }, [navigate])

  async function handleLogin(event) {
    event.preventDefault()

    if (!username.trim() || !password.trim()) {
      setError("Preencha usuario e senha para continuar.")
      return
    }

    setIsSubmitting(true)
    setError("")

    try {
      const response = await login(username.trim(), password)

      if (response?.access_token) {
        localStorage.setItem("token", response.access_token)
        navigate("/")
        return
      }

      if (response?.error === "Account pending admin approval") {
        setError("Sua conta ainda esta aguardando aprovacao do administrador.")
        return
      }

      setError(response?.error || "Usuario ou senha invalidos.")
    } catch (requestError) {
      console.error(requestError)
      setError("Nao foi possivel entrar agora. Tente novamente.")
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <AuthShell
      eyebrow="Acesso"
      title="Entre e continue seus estudos"
      subtitle="Seu progresso, seus decks e o modo Rush ficam prontos assim que a sessao for validada."
      sideTitle="Aprendizado rapido, organizado e constante."
      sideDescription="Entre na sua conta para retomar decks, revisar cards e acompanhar seu ritmo de estudo em um ambiente limpo e focado."
      highlights={[
        { label: "Decks ativos", value: "Tudo em um so lugar" },
        { label: "Revisao", value: "Ritmo continuo" },
        { label: "Foco", value: "Fluxo simples" }
      ]}
      footerText="Ainda nao tem conta?"
      footerLinkLabel="Criar cadastro"
      footerLinkTo="/register"
      form={(
        <form onSubmit={handleLogin} style={styles.form}>
          <div style={styles.field}>
            <label htmlFor="login-username" style={styles.label}>Usuario</label>
            <input
              id="login-username"
              placeholder="Digite seu usuario"
              value={username}
              onChange={event => setUsername(event.target.value)}
              style={styles.input}
              autoComplete="username"
            />
          </div>

          <div style={styles.field}>
            <div style={styles.passwordHeader}>
              <label htmlFor="login-password" style={styles.label}>Senha</label>
              <button
                type="button"
                onClick={() => setShowPassword(prev => !prev)}
                style={styles.toggleButton}
              >
                {showPassword ? "Ocultar" : "Mostrar"}
              </button>
            </div>

            <input
              id="login-password"
              type={showPassword ? "text" : "password"}
              placeholder="Digite sua senha"
              value={password}
              onChange={event => setPassword(event.target.value)}
              style={styles.input}
              autoComplete="current-password"
            />
          </div>

          {error ? <div style={styles.errorBox}>{error}</div> : null}

          <button type="submit" style={styles.submitButton} disabled={isSubmitting}>
            {isSubmitting ? "Entrando..." : "Entrar"}
          </button>

          <p style={styles.helperText}>
            Ao continuar, voce acessa seu dashboard e todas as paginas protegidas da plataforma.
          </p>

          <p style={styles.mobileLink}>
            Ainda nao tem conta? <Link to="/register" style={styles.inlineLink}>Criar cadastro</Link>
          </p>
        </form>
      )}
    />
  )
}

const styles = {
  form: {
    display: "flex",
    flexDirection: "column",
    gap: 18
  },

  field: {
    display: "flex",
    flexDirection: "column",
    gap: 8
  },

  label: {
    color: "#334155",
    fontSize: 14,
    fontWeight: 600
  },

  input: {
    background: "#f8fafc",
    border: "1px solid #dbe3f0",
    borderRadius: 14,
    color: "#0f172a",
    fontSize: 15,
    minHeight: 52,
    outline: "none",
    padding: "0 16px"
  },

  passwordHeader: {
    alignItems: "center",
    display: "flex",
    justifyContent: "space-between"
  },

  toggleButton: {
    background: "transparent",
    border: "none",
    color: "#2563eb",
    cursor: "pointer",
    fontSize: 13,
    fontWeight: 700,
    padding: 0
  },

  errorBox: {
    background: "#fef2f2",
    border: "1px solid #fecaca",
    borderRadius: 14,
    color: "#b91c1c",
    fontSize: 14,
    padding: "14px 16px"
  },

  submitButton: {
    background: "linear-gradient(135deg, #2563eb 0%, #06b6d4 100%)",
    border: "none",
    borderRadius: 14,
    color: "#ffffff",
    cursor: "pointer",
    fontSize: 15,
    fontWeight: 700,
    minHeight: 54
  },

  helperText: {
    color: "#64748b",
    fontSize: 13,
    lineHeight: 1.6
  },

  mobileLink: {
    color: "#64748b",
    display: "none",
    fontSize: 14
  },

  inlineLink: {
    color: "#2563eb",
    fontWeight: 700
  }
}
