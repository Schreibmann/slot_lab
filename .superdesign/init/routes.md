# Routes

React Router in `frontend/src/App.tsx`. Default unmatched path redirects to `/play/`.

| URL | Component | Layout |
|---|---|---|
| `/builder` and `/builder/*` | `frontend/src/ModelBuilder.tsx` → `frontend/src/builder/flow/ModelBuilderPage.tsx` | Inline builder header |
| `/play` and `/play/*` | lazy `frontend/src/play/PlayPage.tsx` | Inline play header |
| `*` | Navigate to `/play/` | none |
| Boot | `Проверка связи с сервером…` | unstyled `.play-loading` until Play CSS loads |

Go server also serves static Math Lab at `/lab/` (out of this refactor). SPA `/lab/` on Vercel redirects to Play.

## Router source

### `frontend/src/App.tsx`

```tsx
import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { ModelBuilder } from './ModelBuilder'
import { OfflineProvider, useOfflineMode } from './play/offline/OfflineContext'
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

```


## Key pages

- **/builder**: template picker, then React Flow workspace (toolbar, palette, canvas, inspector, diagnostics, metrics, status rail).
- **/play**: model select + start, Pixi reels, HUD, spin controls, session stats. Deep links `?version=` and `?snapshot=`.
