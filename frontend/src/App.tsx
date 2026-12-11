import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { ModelBuilder } from './ModelBuilder'
import { OfflineProvider, useOfflineMode } from './play/offline/OfflineContext'
import './App.css'

const PlayPage = lazy(() => import('./play/PlayPage'))

function AppRoutes() {
  const { ready, offline } = useOfflineMode()

  if (!ready) {
    return <p className="play-loading">Проверка связи с сервером…</p>
  }

  if (offline) {
    return (
      <Routes>
        <Route
          path="/play/*"
          element={
            <Suspense fallback={<p className="play-loading">Загрузка эмулятора…</p>}>
              <PlayPage />
            </Suspense>
          }
        />
        <Route path="*" element={<Navigate to="/play/" replace />} />
      </Routes>
    )
  }

  return (
    <Routes>
      <Route path="/builder/*" element={<ModelBuilder />} />
      <Route
        path="/play/*"
        element={
          <Suspense fallback={<p className="play-loading">Загрузка эмулятора…</p>}>
            <PlayPage />
          </Suspense>
        }
      />
      <Route path="*" element={<Navigate to="/play/" replace />} />
    </Routes>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <OfflineProvider>
        <AppRoutes />
      </OfflineProvider>
    </BrowserRouter>
  )
}
