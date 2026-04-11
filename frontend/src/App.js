import { BrowserRouter as Router, Navigate, Route, Routes } from "react-router-dom"

import AuthGuard from "./components/AuthGuard"
import Layout from "./layout/Layout"
import AI from "./pages/AI"
import Admin from "./pages/Admin"
import Call from "./pages/Call"
import Create from "./pages/Create"
import Dashboard from "./pages/Dashboard"
import Decks from "./pages/Decks"
import EnglishRush from "./pages/EnglishRush"
import Grammar from "./pages/Grammar"
import Login from "./pages/Login"
import Reading from "./pages/Reading"
import Register from "./pages/Register"
import Study from "./pages/Study"
import StudyCards from "./pages/StudyCards"
import Video from "./pages/Video"

function PrivateRoute({ children }) {
  const token = localStorage.getItem("token")

  return token ? <AuthGuard>{children}</AuthGuard> : <Navigate to="/login" />
}

export default function App() {
  return (
    <Router>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />

        <Route path="/" element={<PrivateRoute><Layout><Dashboard /></Layout></PrivateRoute>} />
        <Route path="/admin" element={<PrivateRoute><Layout><Admin /></Layout></PrivateRoute>} />
        <Route path="/rush" element={<PrivateRoute><Layout><EnglishRush /></Layout></PrivateRoute>} />
        <Route path="/study" element={<PrivateRoute><Layout><Study /></Layout></PrivateRoute>} />
        <Route path="/decks" element={<PrivateRoute><Layout><Decks /></Layout></PrivateRoute>} />
        <Route path="/create" element={<PrivateRoute><Layout><Create /></Layout></PrivateRoute>} />
        <Route path="/ai" element={<PrivateRoute><Layout><AI /></Layout></PrivateRoute>} />
        <Route path="/grammar" element={<PrivateRoute><Layout><Grammar /></Layout></PrivateRoute>} />
        <Route path="/reading" element={<PrivateRoute><Layout><Reading /></Layout></PrivateRoute>} />
        <Route path="/video" element={<PrivateRoute><Layout><Video /></Layout></PrivateRoute>} />
        <Route path="/study/:deck_id" element={<PrivateRoute><Layout><StudyCards /></Layout></PrivateRoute>} />
        <Route path="/call" element={<PrivateRoute><Call /></PrivateRoute>} />
      </Routes>
    </Router>
  )
}
