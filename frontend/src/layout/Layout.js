import Sidebar from "../components/Sidebar"
import useResponsive from "../hooks/useResponsive"

function Layout({ children }) {
  const { isMobile } = useResponsive()

  return (
    <div
      style={{
        ...styles.container,
        ...(isMobile ? styles.containerMobile : {})
      }}
    >
      <Sidebar />

      <main
        style={{
          ...styles.main,
          ...(isMobile ? styles.mainMobile : {})
        }}
        className="custom-scroll"
      >
        {children}
      </main>
    </div>
  )
}

const styles = {
  container: {
    display: "flex",
    minHeight: "100dvh",
    width: "100%",
    overflow: "hidden"
  },

  containerMobile: {
    flexDirection: "column",
    overflow: "visible"
  },

  main: {
    flex: 1,
    padding: 20,
    overflowY: "auto"
  },

  mainMobile: {
    padding: 14
  }
}

export default Layout
