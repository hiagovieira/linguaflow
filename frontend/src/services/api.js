const DEV_FRONTEND_PORTS = new Set(["3000", "3001", "5173"])

function getWebSocketProtocol(protocol) {
  return protocol === "https:" ? "wss:" : "ws:"
}

function shouldIgnoreExplicitUrl(url) {
  if (!url || typeof window === "undefined") {
    return false
  }

  const currentProtocol = window.location.protocol

  if (currentProtocol !== "https:") {
    return false
  }

  return url.startsWith("http://") || url.startsWith("ws://")
}

function resolveConfiguredUrl(template, type = "http") {
  if (!template || typeof window === "undefined") {
    return template
  }

  const { protocol, hostname, host } = window.location
  const wsProtocol = getWebSocketProtocol(protocol)

  return template
    .replace(/\{hostname\}/gi, hostname)
    .replace(/\{host\}/gi, host)
    .replace(/\{protocol\}/gi, protocol)
    .replace(/\{wsProtocol\}/gi, wsProtocol)
    .replace(/\{type\}/gi, type)
}

function inferApiBase() {
  if (typeof window === "undefined") {
    return ""
  }

  const { protocol, hostname, port } = window.location

  if (DEV_FRONTEND_PORTS.has(port)) {
    return `${protocol}//${hostname}:8000`
  }

  return ""
}

function inferWebSocketBase() {
  if (typeof window === "undefined") {
    return ""
  }

  const { protocol, host, hostname, port } = window.location
  const wsProtocol = getWebSocketProtocol(protocol)

  if (DEV_FRONTEND_PORTS.has(port)) {
    return `${wsProtocol}//${hostname}:8000`
  }

  return `${wsProtocol}//${host}`
}

const RAW_EXPLICIT_API = resolveConfiguredUrl(
  (process.env.REACT_APP_API || "").replace(/\/$/, ""),
  "http"
)
const RAW_EXPLICIT_WS_API = resolveConfiguredUrl(
  (process.env.REACT_APP_WS || "").replace(/\/$/, ""),
  "ws"
)
const EXPLICIT_API = shouldIgnoreExplicitUrl(RAW_EXPLICIT_API) ? "" : RAW_EXPLICIT_API
const EXPLICIT_WS_API = shouldIgnoreExplicitUrl(RAW_EXPLICIT_WS_API) ? "" : RAW_EXPLICIT_WS_API
const API = (EXPLICIT_API || inferApiBase() || "").replace(/\/$/, "")
const WS_API = (EXPLICIT_WS_API || inferWebSocketBase() || "").replace(/\/$/, "")
const TRANSLATE_API = "https://api.mymemory.translated.net/get"

function decodeHtmlEntities(value) {
  if (!value || typeof window === "undefined" || !window.document) {
    return value
  }

  const textarea = window.document.createElement("textarea")
  textarea.innerHTML = value
  return textarea.value
}

function normalizeTranslationText(value) {
  return decodeHtmlEntities(String(value || ""))
    .replace(/\s+/g, " ")
    .trim()
}

function buildApiUrl(path = "") {
  if (/^https?:\/\//i.test(path)) {
    return path
  }

  if (!API) {
    return path
  }

  return `${API}${path.startsWith("/") ? path : `/${path}`}`
}

function buildWebSocketUrl(path = "") {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`

  if (WS_API) {
    return `${WS_API}${normalizedPath}`
  }

  const apiUrl = buildApiUrl(normalizedPath)

  if (/^https?:\/\//i.test(apiUrl)) {
    return apiUrl.replace(/^http/i, "ws")
  }

  if (typeof window !== "undefined") {
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:"
    return `${protocol}//${window.location.host}${normalizedPath}`
  }

  return apiUrl.replace(/^http/i, "ws")
}

function authHeader(extraHeaders = {}) {
  const token = localStorage.getItem("token")

  return {
    ...extraHeaders,
    ...(token ? { Authorization: `Bearer ${token}` } : {})
  }
}

async function parseJsonResponse(res) {
  if (!res) {
    return null
  }

  return res.json()
}

export function getApiBase() {
  return API
}

export function getUploadUrl(filename, cacheBust = false) {
  const timestamp = cacheBust ? `?t=${Date.now()}` : ""
  return buildApiUrl(`/uploads/${filename}${timestamp}`)
}

function appendSocketToken(url) {
  const token = localStorage.getItem("token")

  if (!token) {
    return url
  }

  const separator = url.includes("?") ? "&" : "?"
  return `${url}${separator}token=${encodeURIComponent(token)}`
}

export function createChatSocket(userId) {
  if (EXPLICIT_WS_API) {
    return new WebSocket(appendSocketToken(`${EXPLICIT_WS_API}/ws/${userId}`))
  }

  if (typeof window !== "undefined") {
    const localHosts = new Set(["localhost", "127.0.0.1"])

    if (!localHosts.has(window.location.hostname)) {
      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:"
      return new WebSocket(appendSocketToken(`${protocol}//${window.location.host}/ws/${userId}`))
    }
  }

  return new WebSocket(appendSocketToken(buildWebSocketUrl(`/ws/${userId}`)))
}

export function createCallSocket(roomId, userId) {
  const encodedRoomId = encodeURIComponent(roomId)
  return new WebSocket(appendSocketToken(buildWebSocketUrl(`/ws/call/${encodedRoomId}/${userId}`)))
}

export function getUserFromToken() {
  const token = localStorage.getItem("token")

  if (!token) {
    return null
  }

  try {
    const payload = JSON.parse(atob(token.split(".")[1]))
    return payload.sub
  } catch {
    return null
  }
}

export function handleUnauthorized() {
  localStorage.removeItem("token")
  window.location.href = "/login"
}

export async function apiFetch(path, options = {}) {
  const {
    auth = true,
    isFormData = false,
    headers = {},
    ...rest
  } = options

  const res = await fetch(buildApiUrl(path), {
    ...rest,
    headers: {
      ...(isFormData ? {} : { "Content-Type": "application/json" }),
      ...(auth ? authHeader() : {}),
      ...headers
    }
  })

  if (res.status === 401) {
    handleUnauthorized()
    return null
  }

  return res
}

export async function apiGet(path, options = {}) {
  const res = await apiFetch(path, {
    method: "GET",
    ...options
  })

  return parseJsonResponse(res)
}

export async function apiPost(path, body, options = {}) {
  const res = await apiFetch(path, {
    method: "POST",
    body: options.isFormData ? body : JSON.stringify(body),
    ...options
  })

  return parseJsonResponse(res)
}

export async function login(username, password) {
  return apiPost("/login", { username, password }, { auth: false })
}

export async function register(username, email, password) {
  return apiPost("/register", { username, email, password }, { auth: false })
}

export async function getMe() {
  return apiGet("/me")
}

export async function getAdminUsers() {
  return apiGet("/admin/users")
}

export async function getOnlineUsers() {
  return apiGet("/presence/online")
}

export async function sendPresenceHeartbeat() {
  return apiPost("/presence/heartbeat", {})
}

export async function getLessonSchedules(month) {
  const query = month ? `?month=${encodeURIComponent(month)}` : ""
  return apiGet(`/admin/lesson-schedules${query}`)
}

export async function getUpcomingLessonSchedules(windowMinutes = 6) {
  return apiGet(`/admin/lesson-schedules/upcoming?window_minutes=${windowMinutes}`)
}

export async function createLessonSchedule(payload) {
  return apiPost("/admin/lesson-schedules", payload)
}

export async function deleteLessonSchedule(id) {
  return apiFetch(`/admin/lesson-schedules/${id}`, {
    method: "DELETE"
  })
}

export async function getAdminUserStudyPanel(id) {
  return apiGet(`/admin/users/${id}/study-panel`)
}

export async function grantAdminAccess(id) {
  return apiPost(`/admin/users/${id}/grant-admin`, {})
}

export async function revokeAdminAccess(id) {
  return apiPost(`/admin/users/${id}/revoke-admin`, {})
}

export async function getSignupRequests() {
  return apiGet("/admin/signup-requests")
}

export async function approveSignupRequest(id) {
  return apiPost(`/admin/signup-requests/${id}/approve`, {})
}

export async function rejectSignupRequest(id) {
  return apiPost(`/admin/signup-requests/${id}/reject`, {})
}

export async function getDecks() {
  return apiGet("/decks")
}

export async function createDeck(data) {
  return apiPost("/decks", data)
}

export async function deleteDeck(id) {
  return apiFetch(`/decks/${id}`, {
    method: "DELETE"
  })
}

export async function getCards(deckId, options = {}) {
  const query = options.dueOnly ? "?due_only=true" : ""
  return apiGet(`/cards/${deckId}${query}`)
}

export async function createCard(data) {
  return apiPost("/cards", data)
}

export async function reviewCard(id, type) {
  return apiPost(`/review/${id}?quality=${type}`, {})
}

export async function getStats() {
  return apiGet("/stats")
}

export async function getRushQuestion() {
  return apiGet("/game/question")
}

export async function submitRushAnswer(payload) {
  return apiPost("/game/answer", payload)
}

export async function getRushStats() {
  return apiGet("/game/stats")
}

export async function getCallIceConfig() {
  return apiGet("/rtc/ice-config")
}

export async function generateAI(text) {
  return apiPost("/ai", { text })
}

export async function uploadPhoto(file) {
  const formData = new FormData()
  formData.append("file", file)

  return apiPost("/upload-photo", formData, {
    isFormData: true
  })
}

export async function getUsers() {
  return apiGet("/users")
}

export async function getMessages(userId, targetUserId) {
  return apiGet(`/messages/${userId}/${targetUserId}`)
}

export async function getGrammarExercises() {
  const res = await fetch("/data/grammar.json")
  return res.json()
}

export async function loadGrammarProgress(activityId) {
  return apiGet(`/grammar/load/${activityId}`)
}

export async function saveGrammarProgress(payload) {
  return apiPost("/grammar/save", payload)
}

export async function getVideos() {
  return apiGet("/videos")
}

export async function createVideo(payload) {
  return apiPost("/videos", payload)
}

export async function deleteVideo(id) {
  return apiFetch(`/videos/${id}`, {
    method: "DELETE"
  })
}

export async function loadProgress(token) {
  const res = await apiFetch("/progress", {
    headers: {
      Authorization: `Bearer ${token}`
    }
  })

  return parseJsonResponse(res)
}

export async function saveProgress(token, data) {
  return apiPost("/progress", data, {
    headers: {
      Authorization: `Bearer ${token}`
    }
  })
}

export async function translateText(text, source = "en", target = "pt") {
  const details = await translateTextDetailed(text, source, target)
  return details?.translatedText || null
}

export async function translateTextDetailed(text, source = "en", target = "pt") {
  const query = encodeURIComponent(text)
  const url = `${TRANSLATE_API}?q=${query}&langpair=${source}|${target}`
  const res = await fetch(url)
  const data = await res.json()

  const translatedText = normalizeTranslationText(data?.responseData?.translatedText || "")
  const matches = Array.isArray(data?.matches)
    ? data.matches
        .map(match => normalizeTranslationText(match?.translation || match?.translatedText || ""))
        .filter(Boolean)
    : []

  return {
    translatedText: translatedText || null,
    matches,
    raw: data
  }
}
