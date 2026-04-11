import { useEffect, useState } from "react"
import { Link, useNavigate } from "react-router-dom"

import AuthShell from "../components/AuthShell"
import { register } from "../services/api"

export default function Register() {
  const navigate = useNavigate()

  const [username, setUsername] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (localStorage.getItem("token")) {
      navigate("/")
    }
  }, [navigate])

  async function handleRegister(event) {
    event.preventDefault()

    if (!username.trim() || !email.trim() || !password.trim() || !confirmPassword.trim()) {
      setSuccess("")
      setError("Preencha todos os campos para criar sua conta.")
      return
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setSuccess("")
      setError("Informe um email valido.")
      return
    }

    if (password.length < 4) {
      setSuccess("")
      setError("Use uma senha com pelo menos 4 caracteres.")
      return
    }

    if (password !== confirmPassword) {
      setSuccess("")
      setError("As senhas nao coincidem.")
      return
    }

    setIsSubmitting(true)
    setError("")
    setSuccess("")

    try {
      const response = await register(username.trim(), email.trim(), password)

      if (response?.status === "pending") {
        setSuccess("Solicitacao enviada. Aguarde a aprovacao do administrador para entrar.")
        return
      }

      setError(response?.error || "Nao foi possivel criar a conta.")
    } catch (requestError) {
      console.error(requestError)
      setError("Erro no servidor. Tente novamente em instantes.")
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <AuthShell
      eyebrow="Cadastro"
      title="Crie sua conta e organize o estudo"
      subtitle="Seu acesso libera decks, revisoes, dashboard e a nova experiencia de treino rapido em poucos segundos."
      sideTitle="Comece com uma base limpa e pronta para evoluir."
      sideDescription="Crie sua conta para acompanhar progresso, revisar vocabulario e manter um fluxo de estudo consistente dentro da plataforma."
      highlights={[
        { label: "Dashboard", value: "Progresso visivel" },
        { label: "Cards", value: "Revisao continua" },
        { label: "Rush", value: "Treino rapido" }
      ]}
      footerText="Ja tem conta?"
      footerLinkLabel="Fazer login"
      footerLinkTo="/login"
      form={(
        <form onSubmit={handleRegister} style={styles.form}>
          <div style={styles.field}>
            <label htmlFor="register-username" style={styles.label}>Usuario</label>
            <input
              id="register-username"
              placeholder="Escolha um usuario"
              value={username}
              onChange={event => setUsername(event.target.value)}
              style={styles.input}
              autoComplete="username"
            />
          </div>

          <div style={styles.field}>
            <label htmlFor="register-email" style={styles.label}>Email</label>
            <input
              id="register-email"
              type="email"
              placeholder="Digite seu email"
              value={email}
              onChange={event => setEmail(event.target.value)}
              style={styles.input}
              autoComplete="email"
            />
          </div>

          <div style={styles.field}>
            <div style={styles.passwordHeader}>
              <label htmlFor="register-password" style={styles.label}>Senha</label>
              <button
                type="button"
                onClick={() => setShowPassword(prev => !prev)}
                style={styles.toggleButton}
              >
                {showPassword ? "Ocultar" : "Mostrar"}
              </button>
            </div>

            <input
              id="register-password"
              type={showPassword ? "text" : "password"}
              placeholder="Crie uma senha"
              value={password}
              onChange={event => setPassword(event.target.value)}
              style={styles.input}
              autoComplete="new-password"
            />
          </div>

          <div style={styles.field}>
            <label htmlFor="register-confirm-password" style={styles.label}>Confirmar senha</label>
            <input
              id="register-confirm-password"
              type={showPassword ? "text" : "password"}
              placeholder="Repita sua senha"
              value={confirmPassword}
              onChange={event => setConfirmPassword(event.target.value)}
              style={styles.input}
              autoComplete="new-password"
            />
          </div>

          {error ? <div style={styles.errorBox}>{error}</div> : null}
          {success ? <div style={styles.successBox}>{success}</div> : null}

          <button type="submit" style={styles.submitButton} disabled={isSubmitting}>
            {isSubmitting ? "Criando conta..." : "Criar conta"}
          </button>

          <p style={styles.helperText}>
            Depois de enviar a solicitacao, o acesso fica liberado quando um administrador aprovar seu cadastro.
          </p>

          <p style={styles.mobileLink}>
            Ja tem conta? <Link to="/login" style={styles.inlineLink}>Fazer login</Link>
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

  successBox: {
    background: "#ecfdf5",
    border: "1px solid #86efac",
    borderRadius: 14,
    color: "#166534",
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
