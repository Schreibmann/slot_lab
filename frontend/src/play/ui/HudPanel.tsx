import { formatVC } from '../presentation'
import { useCountUp } from './useCountUp'

type Props = {
  balance: number
  stake: number
  lastWin: number
  reducedMotion: boolean
  sessionKind: string
}

export function HudPanel({ balance, stake, lastWin, reducedMotion, sessionKind }: Props) {
  const shownBalance = useCountUp(balance, 900, reducedMotion)
  const shownWin = useCountUp(lastWin, 700, reducedMotion || lastWin === 0)
  return (
    <div className="play-hud" role="group" aria-label="Баланс и ставка">
      <div className="play-hud__cell">
        <span className="play-hud__label">Баланс</span>
        <span className="play-hud__value">{formatVC(shownBalance)} VC</span>
      </div>
      <div className="play-hud__cell">
        <span className="play-hud__label">Ставка</span>
        <span className="play-hud__value">{formatVC(stake)} VC</span>
      </div>
      <div className={`play-hud__cell${lastWin > 0 ? ' play-hud__cell--win' : ''}`}>
        <span className="play-hud__label">Выигрыш</span>
        <span className="play-hud__value">{formatVC(shownWin)} VC</span>
      </div>
      {sessionKind === 'PREVIEW' && <span className="play-hud__badge">preview</span>}
    </div>
  )
}
