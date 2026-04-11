import { Link } from "react-router-dom"

function AuthShell({
  eyebrow,
  title,
  subtitle,
  form,
  footerText,
  footerLinkLabel,
  footerLinkTo,
  sideTitle,
  sideDescription,
  highlights
}) {
  return (
    <div style={styles.page}>
      <div style={styles.backgroundGlowOne} />
      <div style={styles.backgroundGlowTwo} />

      <div style={styles.shell}>
        <section style={styles.sidePanel}>
          <div style={styles.brandBadge}>LinguaFlow</div>
          <h1 style={styles.sideTitle}>{sideTitle}</h1>
          <p style={styles.sideDescription}>{sideDescription}</p>

          <div style={styles.highlights}>
            {highlights.map(item => (
              <div key={item.label} style={styles.highlightCard}>
                <span style={styles.highlightLabel}>{item.label}</span>
                <strong style={styles.highlightValue}>{item.value}</strong>
              </div>
            ))}
          </div>
        </section>

        <section style={styles.formPanel}>
          <div style={styles.formHeader}>
            <span style={styles.eyebrow}>{eyebrow}</span>
            <h2 style={styles.title}>{title}</h2>
            <p style={styles.subtitle}>{subtitle}</p>
          </div>

          {form}

          <p style={styles.footer}>
            {footerText}{" "}
            <Link to={footerLinkTo} style={styles.footerLink}>
              {footerLinkLabel}
            </Link>
          </p>
        </section>
      </div>
    </div>
  )
}

const styles = {
  page: {
    alignItems: "center",
    background: "linear-gradient(135deg, #f8fbff 0%, #eef2ff 45%, #f8fafc 100%)",
    display: "flex",
    justifyContent: "center",
    minHeight: "100vh",
    overflow: "hidden",
    padding: 24,
    position: "relative"
  },

  backgroundGlowOne: {
    background: "radial-gradient(circle, rgba(37,99,235,0.18) 0%, rgba(37,99,235,0) 70%)",
    height: 420,
    left: -80,
    position: "absolute",
    top: -40,
    width: 420
  },

  backgroundGlowTwo: {
    background: "radial-gradient(circle, rgba(6,182,212,0.16) 0%, rgba(6,182,212,0) 72%)",
    bottom: -60,
    height: 360,
    position: "absolute",
    right: -40,
    width: 360
  },

  shell: {
    backdropFilter: "blur(10px)",
    background: "rgba(255,255,255,0.88)",
    border: "1px solid rgba(148,163,184,0.18)",
    borderRadius: 28,
    boxShadow: "0 24px 70px rgba(15, 23, 42, 0.14)",
    display: "flex",
    flexWrap: "wrap",
    maxWidth: 1040,
    overflow: "hidden",
    position: "relative",
    width: "100%"
  },

  sidePanel: {
    background: "linear-gradient(160deg, #0f172a 0%, #1d4ed8 54%, #06b6d4 100%)",
    color: "#ffffff",
    display: "flex",
    flex: "1 1 420px",
    flexDirection: "column",
    justifyContent: "space-between",
    minHeight: 560,
    padding: 40
  },

  brandBadge: {
    alignSelf: "flex-start",
    background: "rgba(255,255,255,0.14)",
    border: "1px solid rgba(255,255,255,0.16)",
    borderRadius: 999,
    fontSize: 12,
    fontWeight: 700,
    letterSpacing: "0.12em",
    padding: "10px 14px",
    textTransform: "uppercase"
  },

  sideTitle: {
    fontSize: "clamp(34px, 4vw, 54px)",
    lineHeight: 1.02,
    margin: "28px 0 16px"
  },

  sideDescription: {
    color: "rgba(255,255,255,0.84)",
    fontSize: 16,
    lineHeight: 1.6,
    maxWidth: 440
  },

  highlights: {
    display: "grid",
    gap: 14,
    gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))",
    marginTop: 32
  },

  highlightCard: {
    background: "rgba(255,255,255,0.12)",
    border: "1px solid rgba(255,255,255,0.16)",
    borderRadius: 18,
    minHeight: 110,
    padding: 18
  },

  highlightLabel: {
    color: "rgba(255,255,255,0.72)",
    display: "block",
    fontSize: 12,
    letterSpacing: "0.06em",
    marginBottom: 12,
    textTransform: "uppercase"
  },

  highlightValue: {
    display: "block",
    fontSize: 22,
    lineHeight: 1.2
  },

  formPanel: {
    alignSelf: "center",
    flex: "1 1 360px",
    padding: 40,
    width: "100%"
  },

  formHeader: {
    marginBottom: 28
  },

  eyebrow: {
    color: "#2563eb",
    display: "block",
    fontSize: 12,
    fontWeight: 700,
    letterSpacing: "0.12em",
    textTransform: "uppercase"
  },

  title: {
    color: "#0f172a",
    fontSize: 34,
    lineHeight: 1.1,
    margin: "10px 0 10px"
  },

  subtitle: {
    color: "#475569",
    fontSize: 15,
    lineHeight: 1.6,
    maxWidth: 440
  },

  footer: {
    color: "#64748b",
    fontSize: 14,
    marginTop: 22
  },

  footerLink: {
    color: "#2563eb",
    fontWeight: 700
  }
}

export default AuthShell
