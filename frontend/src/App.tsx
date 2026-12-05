import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { ModelBuilder } from './ModelBuilder'
import './App.css'

const PlayPage = lazy(() => import('./play/PlayPage'))

export default function App() {
  return (
    <BrowserRouter>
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
    </BrowserRouter>
  )
}
