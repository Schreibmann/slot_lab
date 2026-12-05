type Props = {
  canSpin: boolean
  spinning: boolean
  auto: boolean
  turbo: boolean
  onSpin: () => void
  onToggleAuto: () => void
  onToggleTurbo: () => void
}

export function ControlBar({ canSpin, spinning, auto, turbo, onSpin, onToggleAuto, onToggleTurbo }: Props) {
  // In auto mode keep the Stop face between rounds so the button doesn't flicker to Spin.
  const showStop = spinning || auto
  const spinLabel = showStop ? 'Стоп' : 'Крутить'
  return (
    <div className="play-controls">
      <button
        type="button"
        className={`play-toggle${auto ? ' play-toggle--on' : ''}`}
        onClick={onToggleAuto}
        disabled={!canSpin && !auto}
        aria-pressed={auto}
      >
        {auto ? 'Авто: стоп' : 'Авто'}
      </button>
      <button
        type="button"
        className={`play-spin${showStop ? ' play-spin--busy' : ''}`}
        onClick={onSpin}
        disabled={!canSpin && !showStop}
        aria-label={showStop ? 'Остановить' : 'Крутить барабаны'}
        title="Пробел"
      >
        <svg viewBox="0 0 48 48" aria-hidden="true" className="play-spin__icon">
          {showStop ? (
            <rect x="15" y="15" width="18" height="18" rx="3" fill="currentColor" />
          ) : (
            <path
              d="M24 8a16 16 0 1 1-15.2 11h-4.3l7-8 7 8h-4.4A10.5 10.5 0 1 0 24 13.5V8z"
              fill="currentColor"
            />
          )}
        </svg>
        <span>{spinLabel}</span>
      </button>
      <button
        type="button"
        className={`play-toggle${turbo ? ' play-toggle--on' : ''}`}
        onClick={onToggleTurbo}
        aria-pressed={turbo}
      >
        Турбо
      </button>
    </div>
  )
}
