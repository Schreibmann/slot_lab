import { formatVC } from '../presentation'
import { useCountUp } from './useCountUp'

type Props = {
  balance: number
  stake: number
  lastWin: number
  reducedMotion: boolean
  sessionKind: string
  /** Show ± stake controls. */
  stakeAdjustable?: boolean
  canStakeUp?: boolean
  canStakeDown?: boolean
  onStakeUp?: () => void
  onStakeDown?: () => void
}

export function HudPanel({
  balance,
  stake,
  lastWin,
  reducedMotion,
  sessionKind,
  stakeAdjustable = false,
  canStakeUp = false,
  canStakeDown = false,
  onStakeUp,
  onStakeDown,
}: Props) {
  const shownBalance = useCountUp(balance, 900, reducedMotion)
  const shownWin = useCountUp(lastWin, 700, reducedMotion || lastWin === 0)
  return (
    <fieldset className="play-hud">
      <legend className="sr-only">Баланс и ставка</legend>
      <div className="play-hud__cell">
        <span className="play-hud__label">Баланс</span>
        <span className="play-hud__value">{formatVC(shownBalance)} VC</span>
      </div>
      <div className={`play-hud__cell${stakeAdjustable ? ' play-hud__cell--stake' : ''}`}>
        <span className="play-hud__label">Ставка</span>
        <span className="play-hud__value">{formatVC(stake)} VC</span>
        {stakeAdjustable && (
          <>
            <button
              type="button"
              className="play-hud__stake-btn play-hud__stake-btn--up"
              aria-label="Увеличить ставку"
              disabled={!canStakeUp}
              onClick={onStakeUp}
            >
              <svg viewBox="0 0 12 8" aria-hidden="true">
                <path d="M6 1.5 L10.5 6.5 H1.5 Z" fill="currentColor" />
              </svg>
            </button>
            <button
              type="button"
              className="play-hud__stake-btn play-hud__stake-btn--down"
              aria-label="Уменьшить ставку"
              disabled={!canStakeDown}
              onClick={onStakeDown}
            >
              <svg viewBox="0 0 12 8" aria-hidden="true">
                <path d="M6 6.5 L10.5 1.5 H1.5 Z" fill="currentColor" />
              </svg>
            </button>
          </>
        )}
      </div>
      <div className={`play-hud__cell${lastWin > 0 ? ' play-hud__cell--win' : ''}`}>
        <span className="play-hud__label">Выигрыш</span>
        <span className="play-hud__value">{formatVC(shownWin)} VC</span>
      </div>
      {sessionKind === 'PREVIEW' && <span className="play-hud__badge">preview</span>}
    </fieldset>
  )
}
