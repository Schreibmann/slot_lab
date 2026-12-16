import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { ModelBuilder } from './ModelBuilder'
import { OfflineProvider } from './play/offline/OfflineContext'
import { useOfflineMode } from './play/offline/useOfflineMode'
import './App.css'

const PlayPage = lazy(() => import('./play/PlayPage'))

function AppRoutes() {
  const { ready } = useOfflineMode()

  if (!ready) {
    return <p className="play-loading">Проверка связи с сервером…</p>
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
