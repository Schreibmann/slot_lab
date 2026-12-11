type Props = {
  canSpin: boolean
  spinning: boolean
  auto: boolean
  turbo: boolean
  /** Offline shell: hide turbo and use a wide horizontal spin button. */
  compact?: boolean
  onSpin: () => void
  onToggleAuto: () => void
  onToggleTurbo: () => void
}

function SwitchToggle({
  label,
  pressed,
  disabled,
  onClick,
}: {
  label: string
  pressed: boolean
  disabled?: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      className={`play-switch${pressed ? ' play-switch--on' : ''}`}
      onClick={onClick}
      disabled={disabled}
      aria-pressed={pressed}
    >
      <span className="play-switch__label">{label}</span>
      <span className="play-switch__track" aria-hidden="true">
        <span className="play-switch__knob" />
      </span>
    </button>
  )
}

export function ControlBar({
  canSpin,
  spinning,
  auto,
  turbo,
  compact = false,
  onSpin,
  onToggleAuto,
  onToggleTurbo,
}: Props) {
  // In auto mode keep the Stop face between rounds so the button doesn't flicker to Spin.
  const showStop = spinning || auto
  const spinLabel = showStop ? 'Стоп' : 'Крутить'
  return (
    <div className={`play-controls${compact ? ' play-controls--compact' : ''}`}>
      <SwitchToggle
        label="Авто"
        pressed={auto}
        onClick={onToggleAuto}
        disabled={!canSpin && !auto}
      />
      <button
        type="button"
        className={`play-spin${showStop ? ' play-spin--busy' : ''}${compact ? ' play-spin--wide' : ''}`}
        onClick={onSpin}
        disabled={!canSpin && !showStop}
        aria-label={showStop ? 'Остановить' : 'Крутить барабаны'}
        title="Пробел"
      >
        {!compact && (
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
        )}
        <span>{spinLabel}</span>
      </button>
      {!compact && <SwitchToggle label="Турбо" pressed={turbo} onClick={onToggleTurbo} />}
    </div>
  )
}
