type Props = {
  canSpin: boolean
  spinning: boolean
  auto: boolean
  /** Offline shell uses a full-width spin button. */
  compact?: boolean
  onSpin: () => void
  onToggleAuto: () => void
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
  compact = false,
  onSpin,
  onToggleAuto,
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
        className={`play-spin play-spin--wide${showStop ? ' play-spin--busy' : ''}${compact ? ' play-spin--compact' : ''}`}
        onClick={onSpin}
        disabled={!canSpin && !showStop}
        aria-label={showStop ? 'Остановить' : 'Крутить барабаны'}
        title="Пробел"
      >
        <span>{spinLabel}</span>
      </button>
    </div>
  )
}
