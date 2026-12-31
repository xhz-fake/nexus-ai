import React, { Suspense, lazy, useEffect, useState } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from './components/AppShell'
import { ToastProvider } from './components/Toast'
import { LoginPage } from './pages/LoginPage'
import type { User } from './types'

const OverviewPage = lazy(() => import('./pages/OverviewPage').then((module) => ({ default: module.OverviewPage })))
const KnowledgePage = lazy(() => import('./pages/KnowledgePage').then((module) => ({ default: module.KnowledgePage })))
const KnowledgeDetailPage = lazy(() => import('./pages/KnowledgeDetailPage').then((module) => ({ default: module.KnowledgeDetailPage })))
const ChatPage = lazy(() => import('./pages/ChatPage').then((module) => ({ default: module.ChatPage })))
const EditorPage = lazy(() => import('./pages/EditorPage').then((module) => ({ default: module.EditorPage })))
const RetrievalLabPage = lazy(() => import('./pages/RetrievalLabPage').then((module) => ({ default: module.RetrievalLabPage })))
const EvaluationPage = lazy(() => import('./pages/EvaluationPage').then((module) => ({ default: module.EvaluationPage })))
const AgentsPage = lazy(() => import('./pages/AgentsPage').then((module) => ({ default: module.AgentsPage })))
const ModelsPage = lazy(() => import('./pages/ModelsPage').then((module) => ({ default: module.ModelsPage })))
const MembersPage = lazy(() => import('./pages/MembersPage').then((module) => ({ default: module.MembersPage })))

function getStoredUser(): User | null {
  if (!localStorage.getItem('nexus_token')) return null
  try { return JSON.parse(localStorage.getItem('nexus_user') || 'null') } catch { return null }
}

function PageLoader() {
  return <div className="route-loader"><span className="large-spinner" /><small>正在加载工作台…</small></div>
}

export default function App() {
  const [user, setUser] = useState<User | null>(getStoredUser)
  useEffect(() => {
    const logout = () => setUser(null)
    window.addEventListener('nexus:logout', logout)
    return () => window.removeEventListener('nexus:logout', logout)
  }, [])
  const handleLogin = (_token: string, nextUser: User) => setUser(nextUser)
  const handleLogout = () => { localStorage.removeItem('nexus_token'); localStorage.removeItem('nexus_user'); setUser(null) }
  return (
    <BrowserRouter>
      <ToastProvider>
        {!user ? <LoginPage onSuccess={handleLogin} /> : (
          <Suspense fallback={<PageLoader />}>
            <Routes>
              <Route element={<AppShell user={user} onLogout={handleLogout} />}>
                <Route path="/overview" element={<OverviewPage />} />
                <Route path="/knowledge" element={<KnowledgePage />} />
                <Route path="/knowledge/:id" element={<KnowledgeDetailPage />} />
                <Route path="/chat" element={<ChatPage />} />
                <Route path="/editor" element={<EditorPage />} />
                <Route path="/editor/:id" element={<EditorPage />} />
                <Route path="/retrieval" element={<RetrievalLabPage />} />
                <Route path="/evaluations" element={<EvaluationPage />} />
                <Route path="/agents" element={<AgentsPage />} />
                <Route path="/models" element={<ModelsPage />} />
                <Route path="/members" element={<MembersPage />} />
                <Route path="*" element={<Navigate to="/overview" replace />} />
              </Route>
            </Routes>
          </Suspense>
        )}
      </ToastProvider>
    </BrowserRouter>
  )
}


