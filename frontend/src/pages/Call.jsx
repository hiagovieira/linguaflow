import { useCallback, useEffect, useMemo, useRef, useState } from "react"

import { createCallSocket, getCallIceConfig, getMe, getUsers } from "../services/api"

const DEFAULT_ICE_CONFIGURATION = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" }
  ]
}

function normalizeIceConfiguration(config) {
  if (!config || !Array.isArray(config.iceServers) || !config.iceServers.length) {
    return DEFAULT_ICE_CONFIGURATION
  }

  return {
    ...DEFAULT_ICE_CONFIGURATION,
    ...config,
    iceServers: config.iceServers
  }
}

function attachVideoStream(videoElement, stream) {
  if (videoElement) {
    videoElement.srcObject = stream || null
  }
}

function stopMediaStream(stream) {
  stream?.getTracks().forEach(track => track.stop())
}

function getMediaAccessErrorMessage(error) {
  if (typeof window !== "undefined" && !window.isSecureContext) {
    return "No celular, camera e microfone precisam de HTTPS. Abra a chamada em um endereco https:// para continuar."
  }

  if (!navigator.mediaDevices?.getUserMedia) {
    return "Este navegador nao suporta acesso a camera e microfone."
  }

  switch (error?.name) {
    case "NotAllowedError":
    case "PermissionDeniedError":
      return "Permissao de camera e microfone negada. Libere o acesso no navegador e tente novamente."
    case "NotFoundError":
    case "DevicesNotFoundError":
      return "Nao encontramos camera ou microfone disponiveis neste dispositivo."
    case "NotReadableError":
    case "TrackStartError":
      return "A camera ou o microfone ja estao em uso por outro aplicativo."
    case "OverconstrainedError":
    case "ConstraintNotSatisfiedError":
      return "Este dispositivo nao conseguiu iniciar a camera com as configuracoes atuais."
    default:
      return "Nao foi possivel acessar camera e microfone."
  }
}

function Call() {
  const searchParams = useMemo(() => new URLSearchParams(window.location.search), [])
  const targetUserId = Number(searchParams.get("user") || 0)
  const selfUserIdFromUrl = Number(searchParams.get("self") || 0)
  const mode = searchParams.get("mode") === "caller" ? "caller" : "callee"
  const roomId = String(searchParams.get("room") || "").trim()

  const localVideoRef = useRef(null)
  const remoteVideoRef = useRef(null)
  const socketRef = useRef(null)
  const peerRef = useRef(null)
  const cameraStreamRef = useRef(null)
  const screenStreamRef = useRef(null)
  const remoteStreamRef = useRef(null)
  const pendingCandidatesRef = useRef([])
  const offerStartedRef = useRef(false)
  const callEndedRef = useRef(false)
  const targetNameRef = useRef("Contato")
  const iceConfigurationRef = useRef(DEFAULT_ICE_CONFIGURATION)

  const [targetName, setTargetName] = useState("Contato")
  const [currentUserId, setCurrentUserId] = useState(selfUserIdFromUrl || 0)
  const [currentUserReady, setCurrentUserReady] = useState(Boolean(selfUserIdFromUrl))
  const [status, setStatus] = useState(
    mode === "caller" ? "Aguardando a outra pessoa entrar..." : "Preparando chamada..."
  )
  const [error, setError] = useState("")
  const [micEnabled, setMicEnabled] = useState(true)
  const [cameraEnabled, setCameraEnabled] = useState(true)
  const [sharingScreen, setSharingScreen] = useState(false)
  const [remoteConnected, setRemoteConnected] = useState(false)
  const [callEnded, setCallEnded] = useState(false)

  useEffect(() => {
    targetNameRef.current = targetName
  }, [targetName])

  const sendSignal = useCallback(payload => {
    const socket = socketRef.current

    if (!socket || socket.readyState !== WebSocket.OPEN) {
      return
    }

    socket.send(JSON.stringify({
      type: "signal",
      to: targetUserId,
      data: payload
    }))
  }, [targetUserId])

  const flushPendingCandidates = useCallback(async peer => {
    while (pendingCandidatesRef.current.length) {
      const candidate = pendingCandidatesRef.current.shift()
      await peer.addIceCandidate(candidate)
    }
  }, [])

  const getPeerConnection = useCallback(() => {
    if (peerRef.current) {
      return peerRef.current
    }

    const peer = new RTCPeerConnection(iceConfigurationRef.current || DEFAULT_ICE_CONFIGURATION)
    const remoteStream = remoteStreamRef.current || new MediaStream()

    remoteStreamRef.current = remoteStream
    attachVideoStream(remoteVideoRef.current, remoteStream)

    peer.onicecandidate = event => {
      if (event.candidate) {
        sendSignal({
          candidate: event.candidate
        })
      }
    }

    peer.ontrack = event => {
      if (event.streams?.[0]) {
        event.streams[0].getTracks().forEach(track => {
          const alreadyAttached = remoteStream
            .getTracks()
            .some(existingTrack => existingTrack.id === track.id)

          if (!alreadyAttached) {
            remoteStream.addTrack(track)
          }
        })
      } else if (event.track) {
        const alreadyAttached = remoteStream
          .getTracks()
          .some(existingTrack => existingTrack.id === event.track.id)

        if (!alreadyAttached) {
          remoteStream.addTrack(event.track)
        }
      }

      attachVideoStream(remoteVideoRef.current, remoteStream)
      setRemoteConnected(true)
      setStatus("Chamada conectada")
    }

    peer.onconnectionstatechange = () => {
      const state = peer.connectionState

      if (state === "connected") {
        callEndedRef.current = false
        setRemoteConnected(true)
        setStatus("Chamada conectada")
      }

      if (state === "disconnected") {
        setStatus("Reconectando chamada...")
      }

      if (state === "failed") {
        setError("Falha na conexao da chamada.")
      }

      if (state === "closed" || state === "failed") {
        setCallEnded(true)
      }
    }

    const cameraStream = cameraStreamRef.current
    const activeVideoStream = screenStreamRef.current || cameraStream
    const activeVideoTrack =
      activeVideoStream?.getVideoTracks()[0] || null

    if (cameraStream) {
      cameraStream.getAudioTracks().forEach(track => {
        peer.addTrack(track, cameraStream)
      })
    }

    if (activeVideoTrack && activeVideoStream) {
      peer.addTrack(activeVideoTrack, activeVideoStream)
    }

    peerRef.current = peer
    return peer
  }, [sendSignal])

  const startOffer = useCallback(async () => {
    if (offerStartedRef.current || mode !== "caller") {
      return
    }

    const socket = socketRef.current

    if (!socket || socket.readyState !== WebSocket.OPEN) {
      return
    }

    offerStartedRef.current = true

    try {
      const peer = getPeerConnection()
      const offer = await peer.createOffer({
        offerToReceiveAudio: true,
        offerToReceiveVideo: true
      })
      await peer.setLocalDescription(offer)

      sendSignal({
        description: peer.localDescription
      })

      setStatus("Oferta enviada. Aguardando resposta...")
    } catch (offerError) {
      console.error("Offer error:", offerError)
      offerStartedRef.current = false
      setError("Nao foi possivel iniciar a chamada.")
    }
  }, [getPeerConnection, mode, sendSignal])

  const handleDescription = useCallback(async descriptionPayload => {
    try {
      const peer = getPeerConnection()
      const description = new RTCSessionDescription(descriptionPayload)

      if (description.type === "offer" && peer.signalingState !== "stable") {
        return
      }

      await peer.setRemoteDescription(description)
      await flushPendingCandidates(peer)

      if (description.type === "offer") {
        const answer = await peer.createAnswer()
        await peer.setLocalDescription(answer)

        sendSignal({
          description: peer.localDescription
        })

        setStatus("Resposta enviada. Conectando...")
        return
      }

      setStatus("Resposta recebida. Finalizando conexao...")
    } catch (descriptionError) {
      console.error("Handle description error:", descriptionError)
      setError("Nao foi possivel negociar a chamada.")
    }
  }, [flushPendingCandidates, getPeerConnection, sendSignal])

  const handleCandidate = useCallback(async candidate => {
    try {
      const peer = getPeerConnection()
      const iceCandidate = new RTCIceCandidate(candidate)

      if (peer.remoteDescription) {
        await peer.addIceCandidate(iceCandidate)
        return
      }

      pendingCandidatesRef.current.push(iceCandidate)
    } catch (candidateError) {
      console.error("ICE candidate error:", candidateError)
    }
  }, [getPeerConnection])

  const resetPeerConnection = useCallback(() => {
    if (peerRef.current) {
      peerRef.current.onicecandidate = null
      peerRef.current.ontrack = null
      peerRef.current.onconnectionstatechange = null
      peerRef.current.close()
      peerRef.current = null
    }

    remoteStreamRef.current = null
    pendingCandidatesRef.current = []
    offerStartedRef.current = false
    attachVideoStream(remoteVideoRef.current, null)
    setRemoteConnected(false)
  }, [])

  const cleanupMedia = useCallback(notifyPeer => {
    if (notifyPeer && !callEndedRef.current) {
      sendSignal({ hangup: true })
    }

    callEndedRef.current = true

    if (screenStreamRef.current) {
      stopMediaStream(screenStreamRef.current)
      screenStreamRef.current = null
    }

    if (cameraStreamRef.current) {
      stopMediaStream(cameraStreamRef.current)
      cameraStreamRef.current = null
    }

    resetPeerConnection()

    if (socketRef.current) {
      socketRef.current.onopen = null
      socketRef.current.onmessage = null
      socketRef.current.onerror = null
      socketRef.current.onclose = null
      socketRef.current.close()
      socketRef.current = null
    }

    attachVideoStream(localVideoRef.current, null)
    setSharingScreen(false)
  }, [resetPeerConnection, sendSignal])

  const handleWindowUnload = useCallback(() => {
    cleanupMedia(true)
  }, [cleanupMedia])

  useEffect(() => {
    let active = true

    if (selfUserIdFromUrl) {
      setCurrentUserId(selfUserIdFromUrl)
      setCurrentUserReady(true)
      return undefined
    }

    async function loadCurrentUser() {
      try {
        const profile = await getMe()

        if (!active) {
          return
        }

        setCurrentUserId(Number(profile?.id || 0))
        setCurrentUserReady(true)
      } catch (loadError) {
        console.error("Call current user lookup error:", loadError)

        if (active) {
          setCurrentUserId(0)
          setCurrentUserReady(true)
        }
      }
    }

    loadCurrentUser()

    return () => {
      active = false
    }
  }, [selfUserIdFromUrl])

  useEffect(() => {
    let active = true

    async function loadTargetUser() {
      try {
        const users = await getUsers()

        if (!active || !Array.isArray(users)) {
          return
        }

        const targetUser = users.find(user => Number(user.id) === targetUserId)

        if (targetUser?.username) {
          setTargetName(targetUser.username)
        }
      } catch (loadError) {
        console.error("Call user lookup error:", loadError)
      }
    }

    if (targetUserId > 0) {
      loadTargetUser()
    }

    return () => {
      active = false
    }
  }, [targetUserId])

  useEffect(() => {
    let active = true

    if (!currentUserReady) {
      setStatus("Preparando identificacao da chamada...")
      return undefined
    }

    if (!currentUserId || !targetUserId || !roomId) {
      setError("Nao foi possivel iniciar a chamada.")
      setStatus("Dados insuficientes para abrir a chamada.")
      return undefined
    }

    callEndedRef.current = false
    offerStartedRef.current = false
    pendingCandidatesRef.current = []
    setCallEnded(false)
    setRemoteConnected(false)

    async function startCall() {
      try {
        if (!window.isSecureContext) {
          setError("No celular, camera e microfone precisam de HTTPS. Abra a chamada em um endereco https:// para continuar.")
          setStatus("Chamada bloqueada pelo navegador em conexao nao segura.")
          return
        }

        if (!navigator.mediaDevices?.getUserMedia) {
          setError("Este navegador nao suporta acesso a camera e microfone.")
          setStatus("Recurso de midia indisponivel neste navegador.")
          return
        }

        const cameraStream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: true
        })

        if (!active) {
          stopMediaStream(cameraStream)
          return
        }

        cameraStreamRef.current = cameraStream
        attachVideoStream(localVideoRef.current, cameraStream)

        const audioTrack = cameraStream.getAudioTracks()[0]
        const videoTrack = cameraStream.getVideoTracks()[0]

        setMicEnabled(audioTrack ? audioTrack.enabled : false)
        setCameraEnabled(videoTrack ? videoTrack.enabled : false)
        setStatus(mode === "caller" ? "Entrando na sala..." : "Pronto para receber a chamada.")

        try {
          const callIceConfig = await getCallIceConfig()
          iceConfigurationRef.current = normalizeIceConfiguration(callIceConfig)
        } catch (iceConfigError) {
          console.error("ICE config lookup error:", iceConfigError)
          iceConfigurationRef.current = DEFAULT_ICE_CONFIGURATION
        }

        const socket = createCallSocket(roomId, currentUserId)
        socketRef.current = socket

        socket.onopen = () => {
          if (mode === "caller") {
            setStatus("Conectado a sala. Aguardando a outra pessoa entrar...")
            return
          }

          setStatus("Conectado a sala. Aguardando a oferta...")
        }

        socket.onmessage = async event => {
          const payload = JSON.parse(event.data)
          const participants = Array.isArray(payload.participants) ? payload.participants : []

          if (payload.type === "joined") {
            const targetAlreadyInRoom = participants.some(
              participant => Number(participant?.id) === targetUserId
            )

            if (targetAlreadyInRoom) {
              setStatus(`Conectando com ${targetNameRef.current}...`)

              if (mode === "caller") {
                await startOffer()
              }
            } else {
              setStatus(
                mode === "caller"
                  ? "Aguardando a outra pessoa entrar..."
                  : "Entrou na sala. Aguardando o chamador..."
              )
            }
            return
          }

          if (payload.type === "peer-joined" && Number(payload.participant?.id) === targetUserId) {
            setStatus(`Conectando com ${targetNameRef.current}...`)

            if (mode === "caller") {
              await startOffer()
            }
            return
          }

          if (payload.type === "peer-left" && Number(payload.peerId) === targetUserId) {
            setStatus("A outra pessoa saiu da chamada.")
            setCallEnded(true)
            callEndedRef.current = true
            cleanupMedia(false)
            return
          }

          if (payload.type === "peer-unavailable" && Number(payload.peerId) === targetUserId) {
            offerStartedRef.current = false
            setStatus("A outra pessoa nao esta mais disponivel.")
            setCallEnded(true)
            callEndedRef.current = true
            cleanupMedia(false)
            return
          }

          if (payload.type !== "signal" || Number(payload.from) !== targetUserId) {
            return
          }

          const signal = payload.data || {}

          if (signal.description) {
            await handleDescription(signal.description)
            return
          }

          if (signal.candidate) {
            await handleCandidate(signal.candidate)
            return
          }

          if (signal.hangup) {
            setStatus("A outra pessoa encerrou a chamada.")
            setCallEnded(true)
            callEndedRef.current = true
            cleanupMedia(false)
          }
        }

        socket.onerror = socketError => {
          console.error("Call socket error:", socketError)
          setError("Erro de conexao na chamada.")
        }

        socket.onclose = () => {
          socketRef.current = null
        }
      } catch (startError) {
        console.error("Call start error:", startError)
        setError(getMediaAccessErrorMessage(startError))
        setStatus("Permita camera e microfone para iniciar a chamada.")
      }
    }

    startCall()

    window.addEventListener("beforeunload", handleWindowUnload)

    return () => {
      active = false
      window.removeEventListener("beforeunload", handleWindowUnload)
      cleanupMedia(false)
    }
  }, [
    cleanupMedia,
    currentUserId,
    currentUserReady,
    handleCandidate,
    handleDescription,
    handleWindowUnload,
    mode,
    roomId,
    startOffer,
    targetUserId
  ])

  async function replaceVideoTrack(nextTrack) {
    const peer = peerRef.current

    if (!peer) {
      return
    }

    const videoSender = peer.getSenders().find(sender => sender.track?.kind === "video")

    if (videoSender) {
      await videoSender.replaceTrack(nextTrack)
    }
  }

  function getLocalAudioTracks() {
    return cameraStreamRef.current?.getAudioTracks() || []
  }

  function getCameraVideoTrack() {
    return cameraStreamRef.current?.getVideoTracks()[0] || null
  }

  async function toggleMicrophone() {
    const tracks = getLocalAudioTracks()

    if (!tracks.length) {
      return
    }

    const nextEnabled = !tracks[0].enabled
    tracks.forEach(track => {
      track.enabled = nextEnabled
    })
    setMicEnabled(nextEnabled)
  }

  async function toggleCamera() {
    const currentPreviewTrack =
      screenStreamRef.current?.getVideoTracks()[0] || getCameraVideoTrack()

    if (!currentPreviewTrack) {
      return
    }

    const nextEnabled = !currentPreviewTrack.enabled
    currentPreviewTrack.enabled = nextEnabled

    const cameraTrack = getCameraVideoTrack()
    if (cameraTrack && cameraTrack !== currentPreviewTrack) {
      cameraTrack.enabled = nextEnabled
    }

    setCameraEnabled(nextEnabled)
  }

  async function startScreenShare() {
    if (sharingScreen) {
      await stopScreenShare()
      return
    }

    try {
      const screenStream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: false
      })

      const screenTrack = screenStream.getVideoTracks()[0]

      if (!screenTrack) {
        stopMediaStream(screenStream)
        return
      }

      screenStreamRef.current = screenStream
      screenTrack.enabled = cameraEnabled
      screenTrack.onended = () => {
        stopScreenShare()
      }

      await replaceVideoTrack(screenTrack)
      attachVideoStream(localVideoRef.current, screenStream)
      setSharingScreen(true)
      setStatus("Voce esta compartilhando a tela.")
    } catch (screenError) {
      console.error("Screen share error:", screenError)
      setError("Nao foi possivel compartilhar a tela.")
    }
  }

  async function stopScreenShare() {
    const cameraTrack = getCameraVideoTrack()

    if (cameraTrack) {
      cameraTrack.enabled = cameraEnabled
      await replaceVideoTrack(cameraTrack)
      attachVideoStream(localVideoRef.current, cameraStreamRef.current)
    }

    if (screenStreamRef.current) {
      stopMediaStream(screenStreamRef.current)
      screenStreamRef.current = null
    }

    setSharingScreen(false)
    setStatus(remoteConnected ? "Chamada conectada" : "Compartilhamento encerrado.")
  }

  function endCall() {
    cleanupMedia(true)

    if (window.opener) {
      window.close()
      return
    }

    window.location.href = "/"
  }

  return (
    <div style={styles.page}>
      <div style={styles.shell}>
        <section style={styles.mainStage}>
          <div style={styles.stageHeader}>
            <div>
              <span style={styles.eyebrow}>Sala de chamada</span>
              <h1 style={styles.title}>{targetName}</h1>
              <p style={styles.subtitle}>{status}</p>
            </div>

            <div style={styles.statusStack}>
              <span
                style={{
                  ...styles.statusBadge,
                  background: remoteConnected ? "#ecfdf5" : "#eff6ff",
                  color: remoteConnected ? "#166534" : "#1d4ed8"
                }}
              >
                {remoteConnected ? "Ao vivo" : "Conectando"}
              </span>

              {sharingScreen && (
                <span style={styles.screenBadge}>Tela compartilhada</span>
              )}
            </div>
          </div>

          <div style={styles.videoStage}>
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              style={{
                ...styles.remoteVideo,
                opacity: remoteConnected ? 1 : 0
              }}
            />

            {!remoteConnected && (
              <div style={styles.placeholder}>
                <div style={styles.placeholderAvatar}>{getInitials(targetName)}</div>
                <strong style={styles.placeholderTitle}>{targetName}</strong>
                <p style={styles.placeholderText}>
                  {callEnded
                    ? "A chamada foi encerrada."
                    : "Assim que a outra pessoa entrar, o video aparecera aqui."}
                </p>
              </div>
            )}
          </div>
        </section>

        <aside style={styles.sidePanel}>
          <div style={styles.selfCard}>
            <div style={styles.selfHeader}>
              <div>
                <span style={styles.panelEyebrow}>Seu preview</span>
                <h3 style={styles.panelTitle}>Voce</h3>
              </div>

              <span style={styles.previewMode}>
                {sharingScreen ? "Tela" : "Camera"}
              </span>
            </div>

            <video
              ref={localVideoRef}
              autoPlay
              muted
              playsInline
              style={styles.localVideo}
            />
          </div>

          <div style={styles.quickStats}>
            <div style={styles.statCard}>
              <span style={styles.statLabel}>Microfone</span>
              <strong style={styles.statValue}>{micEnabled ? "Ligado" : "Mutado"}</strong>
            </div>

            <div style={styles.statCard}>
              <span style={styles.statLabel}>Video</span>
              <strong style={styles.statValue}>{cameraEnabled ? "Ativo" : "Pausado"}</strong>
            </div>
          </div>

          {error && (
            <div style={styles.errorCard}>
              {error}
            </div>
          )}
        </aside>
      </div>

      <div style={styles.controls}>
        <button onClick={toggleMicrophone} style={styles.controlButton}>
          {micEnabled ? "Mutar mic" : "Ativar mic"}
        </button>

        <button onClick={toggleCamera} style={styles.controlButton}>
          {cameraEnabled ? "Pausar video" : "Ativar video"}
        </button>

        <button
          onClick={startScreenShare}
          style={{
            ...styles.controlButton,
            ...(sharingScreen ? styles.activeControlButton : {})
          }}
        >
          {sharingScreen ? "Parar tela" : "Compartilhar tela"}
        </button>

        <button onClick={endCall} style={styles.endCallButton}>
          Encerrar
        </button>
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

const styles = {
  page: {
    minHeight: "100vh",
    background: "radial-gradient(circle at top, #1e3a8a 0%, #0f172a 45%, #020617 100%)",
    color: "#ffffff",
    display: "flex",
    flexDirection: "column",
    gap: 20,
    padding: 20
  },

  shell: {
    display: "grid",
    gap: 20,
    gridTemplateColumns: "minmax(0, 1.45fr) minmax(280px, 0.55fr)",
    minHeight: "calc(100vh - 132px)"
  },

  mainStage: {
    background: "rgba(15,23,42,0.72)",
    border: "1px solid rgba(148,163,184,0.16)",
    borderRadius: 28,
    boxShadow: "0 24px 60px rgba(2,6,23,0.45)",
    display: "flex",
    flexDirection: "column",
    minHeight: 0,
    overflow: "hidden",
    padding: 20
  },

  stageHeader: {
    alignItems: "flex-start",
    display: "flex",
    justifyContent: "space-between",
    gap: 16,
    marginBottom: 18
  },

  eyebrow: {
    color: "#93c5fd",
    display: "block",
    fontSize: 11,
    fontWeight: 800,
    letterSpacing: "0.12em",
    textTransform: "uppercase"
  },

  title: {
    fontSize: "clamp(24px, 3vw, 34px)",
    margin: "8px 0 6px"
  },

  subtitle: {
    color: "#cbd5e1",
    margin: 0
  },

  statusStack: {
    alignItems: "flex-end",
    display: "flex",
    flexDirection: "column",
    gap: 10
  },

  statusBadge: {
    borderRadius: 999,
    fontSize: 12,
    fontWeight: 700,
    padding: "8px 12px"
  },

  screenBadge: {
    background: "rgba(56,189,248,0.16)",
    border: "1px solid rgba(56,189,248,0.22)",
    borderRadius: 999,
    color: "#bae6fd",
    fontSize: 12,
    fontWeight: 700,
    padding: "8px 12px"
  },

  videoStage: {
    background: "linear-gradient(180deg, rgba(15,23,42,0.72) 0%, rgba(2,6,23,0.94) 100%)",
    border: "1px solid rgba(148,163,184,0.12)",
    borderRadius: 24,
    flex: 1,
    minHeight: 420,
    overflow: "hidden",
    position: "relative"
  },

  remoteVideo: {
    background: "#020617",
    height: "100%",
    objectFit: "cover",
    width: "100%"
  },

  placeholder: {
    alignItems: "center",
    color: "#cbd5e1",
    display: "flex",
    flexDirection: "column",
    inset: 0,
    justifyContent: "center",
    padding: 24,
    position: "absolute",
    textAlign: "center"
  },

  placeholderAvatar: {
    alignItems: "center",
    background: "linear-gradient(135deg, rgba(59,130,246,0.9) 0%, rgba(14,165,233,0.9) 100%)",
    borderRadius: 28,
    color: "#ffffff",
    display: "inline-flex",
    fontSize: 30,
    fontWeight: 800,
    height: 88,
    justifyContent: "center",
    marginBottom: 16,
    minWidth: 88
  },

  placeholderTitle: {
    fontSize: 22,
    marginBottom: 8
  },

  placeholderText: {
    margin: 0,
    maxWidth: 380
  },

  sidePanel: {
    display: "flex",
    flexDirection: "column",
    gap: 16
  },

  selfCard: {
    background: "rgba(15,23,42,0.72)",
    border: "1px solid rgba(148,163,184,0.16)",
    borderRadius: 24,
    boxShadow: "0 20px 44px rgba(2,6,23,0.34)",
    overflow: "hidden",
    padding: 16
  },

  selfHeader: {
    alignItems: "center",
    display: "flex",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 14
  },

  panelEyebrow: {
    color: "#93c5fd",
    display: "block",
    fontSize: 11,
    fontWeight: 800,
    letterSpacing: "0.08em",
    textTransform: "uppercase"
  },

  panelTitle: {
    fontSize: 18,
    margin: "6px 0 0"
  },

  previewMode: {
    background: "rgba(255,255,255,0.08)",
    borderRadius: 999,
    color: "#e2e8f0",
    fontSize: 12,
    fontWeight: 700,
    padding: "8px 12px"
  },

  localVideo: {
    background: "#020617",
    borderRadius: 18,
    minHeight: 220,
    objectFit: "cover",
    width: "100%"
  },

  quickStats: {
    display: "grid",
    gap: 14,
    gridTemplateColumns: "repeat(2, minmax(0, 1fr))"
  },

  statCard: {
    background: "rgba(15,23,42,0.72)",
    border: "1px solid rgba(148,163,184,0.16)",
    borderRadius: 20,
    padding: 16
  },

  statLabel: {
    color: "#94a3b8",
    display: "block",
    fontSize: 12,
    fontWeight: 700,
    marginBottom: 8,
    textTransform: "uppercase"
  },

  statValue: {
    color: "#ffffff",
    fontSize: 18
  },

  errorCard: {
    background: "rgba(127,29,29,0.5)",
    border: "1px solid rgba(248,113,113,0.28)",
    borderRadius: 20,
    color: "#fecaca",
    padding: 16
  },

  controls: {
    display: "flex",
    flexWrap: "wrap",
    gap: 12,
    justifyContent: "center"
  },

  controlButton: {
    background: "rgba(255,255,255,0.08)",
    border: "1px solid rgba(255,255,255,0.12)",
    borderRadius: 999,
    color: "#ffffff",
    cursor: "pointer",
    fontSize: 14,
    fontWeight: 700,
    padding: "14px 18px"
  },

  activeControlButton: {
    background: "rgba(37,99,235,0.3)",
    borderColor: "rgba(96,165,250,0.4)"
  },

  endCallButton: {
    background: "linear-gradient(135deg, #ef4444 0%, #dc2626 100%)",
    border: "none",
    borderRadius: 999,
    boxShadow: "0 18px 28px rgba(239,68,68,0.24)",
    color: "#ffffff",
    cursor: "pointer",
    fontSize: 14,
    fontWeight: 700,
    padding: "14px 22px"
  }
}

export default Call
