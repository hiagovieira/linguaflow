const elements = {
  joinForm: document.getElementById("join-form"),
  displayName: document.getElementById("display-name"),
  roomId: document.getElementById("room-id"),
  joinButton: document.getElementById("join-button"),
  joinError: document.getElementById("join-error"),
  callApp: document.getElementById("call-app"),
  roomTitle: document.getElementById("room-title"),
  connectionStatus: document.getElementById("connection-status"),
  participantCount: document.getElementById("participant-count"),
  participantList: document.getElementById("participant-list"),
  eventLog: document.getElementById("event-log"),
  muteButton: document.getElementById("mute-button"),
  cameraButton: document.getElementById("camera-button"),
  leaveButton: document.getElementById("leave-button"),
  copyLinkButton: document.getElementById("copy-link-button"),
  localAudioStatus: document.getElementById("local-audio-status"),
  localVideoStatus: document.getElementById("local-video-status"),
  localVideo: document.getElementById("local-video"),
  localVideoPlaceholder: document.getElementById("local-video-placeholder"),
  remoteVideoStage: document.getElementById("remote-video-stage"),
}

const state = {
  roomId: "",
  displayName: "",
  selfId: "",
  socket: null,
  localStream: null,
  iceConfig: null,
  isMuted: false,
  isCameraEnabled: true,
  cameraAvailable: true,
  participants: new Map(),
  peers: new Map(),
}

const searchParams = new URLSearchParams(window.location.search)
const roomFromUrl = sanitizeRoomId(searchParams.get("room") || "")

if (roomFromUrl) {
  elements.roomId.value = roomFromUrl
}

elements.joinForm.addEventListener("submit", event => {
  event.preventDefault()
  joinRoom().catch(error => {
    setJoinError(error.message || "Nao foi possivel entrar na sala.")
  })
})

elements.muteButton.addEventListener("click", () => {
  if (!state.localStream) {
    return
  }

  state.isMuted = !state.isMuted
  setTrackEnabled("audio", !state.isMuted)
  updateLocalUi()
  updateSelfParticipantState()
  sendParticipantState()
  addLog(state.isMuted ? "Microfone mutado." : "Microfone reativado.")
})

elements.cameraButton.addEventListener("click", async () => {
  if (!state.localStream) {
    return
  }

  if (!hasLocalVideoTrack()) {
    await tryEnableCameraLater()
    return
  }

  state.isCameraEnabled = !state.isCameraEnabled
  state.cameraAvailable = true
  setTrackEnabled("video", state.isCameraEnabled)
  updateLocalUi()
  updateSelfParticipantState()
  sendParticipantState()
  addLog(state.isCameraEnabled ? "Camera reativada." : "Camera desligada.")
})

elements.leaveButton.addEventListener("click", () => {
  leaveRoom()
})

elements.copyLinkButton.addEventListener("click", async () => {
  const inviteUrl = buildInviteUrl()

  try {
    await navigator.clipboard.writeText(inviteUrl)
    addLog("Convite copiado para a area de transferencia.")
  } catch (error) {
    addLog(`Nao foi possivel copiar automaticamente. Use este link: ${inviteUrl}`)
  }
})

window.addEventListener("beforeunload", () => {
  leaveRoom({ redirect: false })
})

async function joinRoom() {
  if (state.socket || state.localStream) {
    return
  }

  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    throw new Error("Este navegador nao suporta camera e microfone.")
  }

  setJoinError("")

  const displayName = sanitizeDisplayName(elements.displayName.value)
  const roomId = sanitizeRoomId(elements.roomId.value)

  if (!displayName || !roomId) {
    throw new Error("Informe um nome e uma sala validos.")
  }

  elements.joinButton.disabled = true
  elements.joinButton.textContent = "Entrando..."

  try {
    setConnectionStatus("Solicitando acesso a camera e ao microfone...")

    const mediaSetup = await getInitialMediaStream()
    const stream = mediaSetup.stream

    const iceConfig = await fetchIceConfig()
    const socket = createSocket(roomId, displayName)

    state.roomId = roomId
    state.displayName = displayName
    state.localStream = stream
    state.iceConfig = normalizeIceConfig(iceConfig)
    state.socket = socket
    state.isMuted = false
    state.isCameraEnabled = mediaSetup.hasVideo
    state.cameraAvailable = mediaSetup.hasVideo

    elements.localVideo.srcObject = stream
    elements.roomTitle.textContent = `Sala ${roomId}`
    elements.callApp.classList.remove("hidden")
    updateLocalUi()
    addLog(
      mediaSetup.hasVideo
        ? `Camera e microfone prontos. Conectando na sala ${roomId}.`
        : `Entrando com audio apenas na sala ${roomId}. A camera falhou ao iniciar.`
    )

    if (mediaSetup.fallbackReason) {
      setConnectionStatus("Camera indisponivel. A chamada seguira apenas com audio.")
      addLog(`Falha ao iniciar a camera: ${mediaSetup.fallbackReason}.`)
    }
  } catch (error) {
    cleanupLocalMedia()
    resetTransientState()
    throw error
  } finally {
    elements.joinButton.disabled = false
    elements.joinButton.textContent = "Entrar com camera e microfone"
  }
}

function createSocket(roomId, displayName) {
  const protocol = window.location.protocol === "https:" ? "wss" : "ws"
  const socketUrl = `${protocol}://${window.location.host}/ws?room=${encodeURIComponent(roomId)}&name=${encodeURIComponent(displayName)}`
  const socket = new WebSocket(socketUrl)

  socket.addEventListener("open", () => {
    setConnectionStatus("Conectado ao sinalizador. Aguardando participantes...")
  })

  socket.addEventListener("message", async event => {
    const message = JSON.parse(event.data)

    if (message.type === "joined") {
      handleJoinedMessage(message)
      return
    }

    if (message.type === "peer-joined") {
      await handlePeerJoined(message.participant)
      return
    }

    if (message.type === "peer-left") {
      handlePeerLeft(message.peerId)
      return
    }

    if (message.type === "peer-updated") {
      handlePeerUpdated(message.participant)
      return
    }

    if (message.type === "peer-unavailable") {
      addLog("Um participante saiu antes da conexao terminar.")
      cleanupPeer(message.peerId)
      renderParticipants()
      return
    }

    if (message.type === "signal") {
      await handleSignalMessage(message.from, message.data || {})
    }
  })

  socket.addEventListener("close", () => {
    if (state.socket === socket) {
      setConnectionStatus("Conexao de sinalizacao encerrada.")
      state.socket = null
    }
  })

  socket.addEventListener("error", () => {
    setConnectionStatus("Erro na conexao de sinalizacao.")
  })

  return socket
}

function handleJoinedMessage(message) {
  state.selfId = message.self.id
  state.participants.set(message.self.id, {
    ...message.self,
    muted: state.isMuted,
    cameraEnabled: state.isCameraEnabled,
    isSelf: true,
  })

  for (const participant of message.participants || []) {
    state.participants.set(participant.id, {
      ...participant,
      isSelf: false,
    })
  }

  renderParticipants()
  sendParticipantState()
  setConnectionStatus("Sala conectada. Quando alguem entrar, o video sera negociado automaticamente.")
  addLog(`Voce entrou como ${message.self.name}.`)
}

async function handlePeerJoined(participant) {
  if (!participant || !participant.id) {
    return
  }

  state.participants.set(participant.id, {
    ...participant,
    isSelf: false,
  })
  renderParticipants()
  addLog(`${participant.name} entrou na sala.`)
  setConnectionStatus("Participante detectado. Iniciando conexao de video...")

  const peer = ensurePeerConnection(participant.id)
  const offer = await peer.pc.createOffer({
    offerToReceiveAudio: true,
    offerToReceiveVideo: true,
  })

  await peer.pc.setLocalDescription(offer)

  sendSocketMessage({
    type: "signal",
    to: participant.id,
    data: {
      description: peer.pc.localDescription,
    },
  })
}

function handlePeerLeft(peerId) {
  const participant = state.participants.get(peerId)

  if (participant) {
    addLog(`${participant.name} saiu da sala.`)
  }

  state.participants.delete(peerId)
  cleanupPeer(peerId)
  renderParticipants()

  if (state.participants.size <= 1) {
    setConnectionStatus("Voce esta sozinho na sala. Compartilhe o convite para testar a chamada.")
  }
}

function handlePeerUpdated(participant) {
  if (!participant || !participant.id) {
    return
  }

  const current = state.participants.get(participant.id) || {}
  state.participants.set(participant.id, {
    ...current,
    ...participant,
    isSelf: participant.id === state.selfId,
  })

  updateRemoteCardState(participant.id)
  renderParticipants()
}

async function handleSignalMessage(fromPeerId, data) {
  const peer = ensurePeerConnection(fromPeerId)

  if (data.description) {
    const description = new RTCSessionDescription(data.description)
    await peer.pc.setRemoteDescription(description)
    await flushPendingCandidates(peer)

    if (description.type === "offer") {
      const answer = await peer.pc.createAnswer()
      await peer.pc.setLocalDescription(answer)

      sendSocketMessage({
        type: "signal",
        to: fromPeerId,
        data: {
          description: peer.pc.localDescription,
        },
      })

      const remoteParticipant = state.participants.get(fromPeerId)
      addLog(`Resposta enviada para ${remoteParticipant ? remoteParticipant.name : "participante"}.`)
      setConnectionStatus("Canal de video negociado.")
    }

    return
  }

  if (data.candidate) {
    const candidate = new RTCIceCandidate(data.candidate)

    if (peer.pc.remoteDescription) {
      await peer.pc.addIceCandidate(candidate)
      return
    }

    peer.pendingCandidates.push(candidate)
  }
}

function ensurePeerConnection(peerId) {
  const existing = state.peers.get(peerId)

  if (existing) {
    return existing
  }

  const pc = new RTCPeerConnection(state.iceConfig)
  const remoteStream = new MediaStream()
  const remoteCard = createRemoteCard(peerId)

  if (state.localStream) {
    for (const track of state.localStream.getTracks()) {
      pc.addTrack(track, state.localStream)
    }
  }

  const peer = {
    pc,
    remoteStream,
    pendingCandidates: [],
    remoteCard,
  }

  remoteCard.video.srcObject = remoteStream

  pc.addEventListener("track", event => {
    for (const track of event.streams[0].getTracks()) {
      remoteStream.addTrack(track)
    }

    updateRemoteCardState(peerId)

    const participant = state.participants.get(peerId)
    addLog(`Fluxo remoto ativo com ${participant ? participant.name : "participante"}.`)
  })

  pc.addEventListener("icecandidate", event => {
    if (!event.candidate) {
      return
    }

    sendSocketMessage({
      type: "signal",
      to: peerId,
      data: {
        candidate: event.candidate,
      },
    })
  })

  pc.addEventListener("connectionstatechange", () => {
    const participant = state.participants.get(peerId)
    const label = participant ? participant.name : "participante"

    if (pc.connectionState === "connected") {
      setConnectionStatus(`Video conectado com ${label}.`)
      addLog(`Conexao estabelecida com ${label}.`)
    }

    if (pc.connectionState === "failed") {
      addLog(`Falha na conexao com ${label}.`)
    }

    updateRemoteCardState(peerId)

    if (pc.connectionState === "disconnected" || pc.connectionState === "closed" || pc.connectionState === "failed") {
      cleanupPeer(peerId)
      renderParticipants()
    }
  })

  state.peers.set(peerId, peer)
  updateRemoteCardState(peerId)
  return peer
}

async function flushPendingCandidates(peer) {
  while (peer.pendingCandidates.length) {
    const candidate = peer.pendingCandidates.shift()
    await peer.pc.addIceCandidate(candidate)
  }
}

function cleanupPeer(peerId) {
  const peer = state.peers.get(peerId)

  if (!peer) {
    return
  }

  peer.pc.close()
  peer.remoteCard.container.remove()
  state.peers.delete(peerId)

  if (!state.peers.size) {
    renderEmptyRemoteStage()
  }
}

function leaveRoom(options = {}) {
  const { redirect = true } = options

  for (const peerId of Array.from(state.peers.keys())) {
    cleanupPeer(peerId)
  }

  if (state.socket) {
    state.socket.close()
    state.socket = null
  }

  cleanupLocalMedia()
  resetTransientState()
  renderParticipants()

  if (redirect) {
    elements.callApp.classList.add("hidden")
    setConnectionStatus("Voce saiu da sala.")
    addLog("Sessao encerrada.")
  }
}

function cleanupLocalMedia() {
  if (!state.localStream) {
    return
  }

  for (const track of state.localStream.getTracks()) {
    track.stop()
  }

  elements.localVideo.srcObject = null
  state.localStream = null
}

function resetTransientState() {
  state.selfId = ""
  state.isMuted = false
  state.isCameraEnabled = true
  state.cameraAvailable = true
  state.participants.clear()
  state.peers.clear()
  updateLocalUi()
  renderEmptyRemoteStage()
}

function sendSocketMessage(message) {
  if (!state.socket || state.socket.readyState !== WebSocket.OPEN) {
    return
  }

  state.socket.send(JSON.stringify(message))
}

function sendParticipantState() {
  sendSocketMessage({
    type: "participant-state",
    muted: state.isMuted,
    cameraEnabled: state.isCameraEnabled,
  })
}

function updateSelfParticipantState() {
  if (!state.selfId) {
    return
  }

  const current = state.participants.get(state.selfId)

  if (!current) {
    return
  }

  state.participants.set(state.selfId, {
    ...current,
    muted: state.isMuted,
    cameraEnabled: state.isCameraEnabled,
    isSelf: true,
  })
  renderParticipants()
}

function setTrackEnabled(kind, enabled) {
  if (!state.localStream) {
    return
  }

  const tracks = kind === "audio"
    ? state.localStream.getAudioTracks()
    : state.localStream.getVideoTracks()

  tracks.forEach(track => {
    track.enabled = enabled
  })
}

async function getInitialMediaStream() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: true,
      video: {
        facingMode: "user",
      },
    })

    return {
      stream,
      hasVideo: true,
      fallbackReason: "",
    }
  } catch (error) {
    const audioOnlyStream = await navigator.mediaDevices.getUserMedia({
      audio: true,
      video: false,
    })

    return {
      stream: audioOnlyStream,
      hasVideo: false,
      fallbackReason: getReadableMediaError(error),
    }
  }
}

async function tryEnableCameraLater() {
  setConnectionStatus("Tentando ligar a camera...")

  try {
    const videoStream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: {
        facingMode: "user",
      },
    })

    const videoTrack = videoStream.getVideoTracks()[0]

    if (!videoTrack) {
      throw new Error("Nenhum track de video foi retornado.")
    }

    state.localStream.addTrack(videoTrack)
    elements.localVideo.srcObject = state.localStream
    state.isCameraEnabled = true
    state.cameraAvailable = true
    updateLocalUi()
    updateSelfParticipantState()
    sendParticipantState()
    addLog("Camera ativada apos a entrada na sala.")

    await renegotiateAllPeers()
    setConnectionStatus("Camera ligada. Atualizando a chamada...")
  } catch (error) {
    state.isCameraEnabled = false
    state.cameraAvailable = false
    updateLocalUi()
    updateSelfParticipantState()
    sendParticipantState()
    addLog(`Nao foi possivel ligar a camera: ${getReadableMediaError(error)}.`)
    setConnectionStatus("A chamada continua com audio apenas.")
  }
}

async function renegotiateAllPeers() {
  const peerIds = Array.from(state.peers.keys())

  for (const peerId of peerIds) {
    const peer = ensurePeerConnection(peerId)
    const hasSenderForTrack = peer.pc
      .getSenders()
      .some(sender => sender.track && sender.track.kind === "video")

    if (!hasSenderForTrack) {
      const videoTrack = getLocalVideoTrack()

      if (videoTrack) {
        peer.pc.addTrack(videoTrack, state.localStream)
      }
    }

    const offer = await peer.pc.createOffer({
      offerToReceiveAudio: true,
      offerToReceiveVideo: true,
    })

    await peer.pc.setLocalDescription(offer)

    sendSocketMessage({
      type: "signal",
      to: peerId,
      data: {
        description: peer.pc.localDescription,
      },
    })
  }
}

function getLocalVideoTrack() {
  if (!state.localStream) {
    return null
  }

  return state.localStream.getVideoTracks()[0] || null
}

function hasLocalVideoTrack() {
  return Boolean(getLocalVideoTrack())
}

function getReadableMediaError(error) {
  if (!error) {
    return "erro desconhecido"
  }

  return error.message || error.name || "erro desconhecido"
}

async function fetchIceConfig() {
  const response = await fetch("/api/ice-config")
  const payload = await response.json()

  if (!response.ok) {
    throw new Error(payload.detail || "Falha ao obter a configuracao ICE/TURN do backend.")
  }

  return payload
}

function normalizeIceConfig(config) {
  if (!config || !Array.isArray(config.iceServers) || !config.iceServers.length) {
    return {
      iceServers: [{ urls: ["stun:stun.l.google.com:19302"] }],
    }
  }

  return {
    ...config,
    iceServers: config.iceServers,
  }
}

function renderParticipants() {
  const participants = Array.from(state.participants.values()).sort((left, right) => {
    if (left.isSelf && !right.isSelf) {
      return -1
    }

    if (!left.isSelf && right.isSelf) {
      return 1
    }

    return left.name.localeCompare(right.name)
  })

  elements.participantCount.textContent = String(participants.length)
  elements.participantList.innerHTML = ""

  if (!participants.length) {
    const emptyItem = document.createElement("li")
    emptyItem.className = "participant-card"
    emptyItem.textContent = "Nenhum participante conectado."
    elements.participantList.appendChild(emptyItem)
    return
  }

  for (const participant of participants) {
    const item = document.createElement("li")
    item.className = "participant-card"

    const avatar = document.createElement("span")
    avatar.className = "participant-avatar"
    avatar.textContent = getInitials(participant.name)

    const meta = document.createElement("div")
    meta.className = "participant-meta"

    const name = document.createElement("strong")
    name.className = "participant-name"
    name.textContent = participant.isSelf ? `${participant.name} (voce)` : participant.name

    const subtitle = document.createElement("span")
    subtitle.className = "participant-subtitle"
    subtitle.textContent = participant.isSelf
      ? "Seu navegador envia camera e audio para a sala."
      : "Participante remoto conectado."

    meta.append(name, subtitle)

    const stateBox = document.createElement("div")
    stateBox.className = "participant-state"

    const audioPill = document.createElement("span")
    audioPill.className = `participant-pill${participant.muted ? " off" : ""}`
    audioPill.textContent = participant.muted ? "Mic off" : "Mic on"

    const videoPill = document.createElement("span")
    videoPill.className = `participant-pill${participant.cameraEnabled === false ? " off" : ""}`
    videoPill.textContent = participant.cameraEnabled === false ? "Cam off" : "Cam on"

    stateBox.append(audioPill, videoPill)
    item.append(avatar, meta, stateBox)
    elements.participantList.appendChild(item)
  }
}

function updateLocalUi() {
  const placeholderTitle = elements.localVideoPlaceholder.querySelector("strong")
  const placeholderText = elements.localVideoPlaceholder.querySelector("span")

  elements.muteButton.textContent = state.isMuted ? "Ativar microfone" : "Mutar microfone"
  elements.cameraButton.textContent = hasLocalVideoTrack()
    ? (state.isCameraEnabled ? "Desligar camera" : "Ligar camera")
    : "Tentar ligar camera"
  elements.localAudioStatus.textContent = state.isMuted ? "Microfone mutado" : "Microfone ativo"
  elements.localVideoStatus.textContent = hasLocalVideoTrack()
    ? (state.isCameraEnabled ? "Camera ativa" : "Camera desligada")
    : "Sem camera ativa"
  elements.localAudioStatus.classList.toggle("muted", state.isMuted)
  elements.localVideoStatus.classList.toggle("off", !state.isCameraEnabled || !hasLocalVideoTrack())
  elements.localVideoPlaceholder.classList.toggle("hidden", state.isCameraEnabled)

  if (elements.localVideo.srcObject) {
    elements.localVideo.style.opacity = state.isCameraEnabled && hasLocalVideoTrack() ? "1" : "0.25"
  }

  if (!hasLocalVideoTrack()) {
    elements.localVideoPlaceholder.classList.remove("hidden")
    placeholderTitle.textContent = "Camera indisponivel"
    placeholderText.textContent = "A chamada segue apenas com audio. Voce pode tentar ligar a camera novamente."
    return
  }

  if (!state.isCameraEnabled) {
    placeholderTitle.textContent = "Camera pausada"
    placeholderText.textContent = "Seu video local esta desligado."
    return
  }

  placeholderTitle.textContent = "Camera pausada"
  placeholderText.textContent = "Seu video local esta desligado."
}

function createRemoteCard(peerId) {
  clearEmptyRemoteStage()

  const container = document.createElement("article")
  container.className = "remote-card"
  container.dataset.peerId = peerId

  const video = document.createElement("video")
  video.className = "remote-video"
  video.autoplay = true
  video.playsInline = true

  const placeholder = document.createElement("div")
  placeholder.className = "video-placeholder"

  const placeholderTitle = document.createElement("strong")
  const placeholderText = document.createElement("span")
  placeholder.append(placeholderTitle, placeholderText)

  const meta = document.createElement("div")
  meta.className = "video-meta"

  const name = document.createElement("span")
  name.className = "video-name"

  const stateLabel = document.createElement("span")
  stateLabel.className = "video-state"

  meta.append(name, stateLabel)
  container.append(video, placeholder, meta)
  elements.remoteVideoStage.appendChild(container)

  return {
    container,
    video,
    placeholder,
    placeholderTitle,
    placeholderText,
    name,
    stateLabel,
  }
}

function updateRemoteCardState(peerId) {
  const peer = state.peers.get(peerId)

  if (!peer) {
    return
  }

  const participant = state.participants.get(peerId)
  const hasVideoTrack = peer.remoteStream.getVideoTracks().length > 0
  const hasAudioTrack = peer.remoteStream.getAudioTracks().length > 0
  const connectionState = peer.pc.connectionState

  peer.remoteCard.name.textContent = participant ? participant.name : "Participante"
  peer.remoteCard.stateLabel.textContent = buildRemoteStateLabel(participant, connectionState, hasAudioTrack, hasVideoTrack)

  if (!participant || participant.cameraEnabled === false || !hasVideoTrack) {
    peer.remoteCard.placeholder.classList.remove("hidden")
    peer.remoteCard.placeholderTitle.textContent = participant && participant.cameraEnabled === false
      ? "Camera desligada"
      : "Aguardando video"
    peer.remoteCard.placeholderText.textContent = participant
      ? `${participant.name} ainda nao esta enviando video.`
      : "Aguardando o fluxo remoto."
    peer.remoteCard.video.style.opacity = participant && participant.cameraEnabled === false ? "0.1" : "0.32"
    return
  }

  peer.remoteCard.placeholder.classList.add("hidden")
  peer.remoteCard.video.style.opacity = "1"
}

function buildRemoteStateLabel(participant, connectionState, hasAudioTrack, hasVideoTrack) {
  const parts = []

  if (connectionState === "connected") {
    parts.push("conectado")
  } else if (connectionState) {
    parts.push(connectionState)
  }

  parts.push(participant && participant.muted ? "mic off" : hasAudioTrack ? "mic on" : "sem audio")
  parts.push(participant && participant.cameraEnabled === false ? "cam off" : hasVideoTrack ? "cam on" : "sem video")

  return parts.join(" • ")
}

function renderEmptyRemoteStage() {
  elements.remoteVideoStage.innerHTML = ""

  const emptyCard = document.createElement("article")
  emptyCard.className = "remote-card empty"
  emptyCard.dataset.empty = "true"
  emptyCard.innerHTML = `
    <div>
      <strong>Nenhum video remoto ainda</strong>
      <p>Assim que outra pessoa entrar na mesma sala, o video aparecera aqui.</p>
    </div>
  `
  elements.remoteVideoStage.appendChild(emptyCard)
}

function clearEmptyRemoteStage() {
  const emptyCard = elements.remoteVideoStage.querySelector('[data-empty="true"]')

  if (emptyCard) {
    emptyCard.remove()
  }
}

function addLog(message) {
  const item = document.createElement("li")
  const timestamp = new Date().toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  })
  item.textContent = `${timestamp} - ${message}`
  elements.eventLog.prepend(item)
}

function setJoinError(message) {
  elements.joinError.textContent = message
  elements.joinError.classList.toggle("hidden", !message)
}

function setConnectionStatus(message) {
  elements.connectionStatus.textContent = message
}

function buildInviteUrl() {
  const url = new URL(window.location.href)
  url.searchParams.set("room", state.roomId || sanitizeRoomId(elements.roomId.value))
  return url.toString()
}

function sanitizeRoomId(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "")
    .slice(0, 40)
}

function sanitizeDisplayName(value) {
  return String(value || "")
    .trim()
    .replace(/\s+/g, " ")
    .slice(0, 40)
}

function getInitials(name) {
  return String(name || "")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map(part => part[0].toUpperCase())
    .join("")
}

renderEmptyRemoteStage()
updateLocalUi()
