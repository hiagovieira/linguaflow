import { useEffect, useState } from "react"

function getViewportWidth() {
  if (typeof window === "undefined") {
    return 1440
  }

  return window.innerWidth
}

function useResponsive() {
  const [width, setWidth] = useState(getViewportWidth)

  useEffect(() => {
    function handleResize() {
      setWidth(getViewportWidth())
    }

    window.addEventListener("resize", handleResize)
    return () => {
      window.removeEventListener("resize", handleResize)
    }
  }, [])

  return {
    width,
    isMobile: width <= 768,
    isTablet: width <= 1024
  }
}

export default useResponsive
