# Shared UI primitives

SLOT LAB has no component library (no shadcn/MUI/Radix). Controls are native HTML styled in `frontend/src/App.css`. Play HUD/controls/stats are the closest reusable UI pieces.

### `frontend/src/play/ui/HudPanel.tsx`

```tsx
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

```

### `frontend/src/play/ui/ControlBar.tsx`

```tsx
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

```

### `frontend/src/play/ui/StatsPanels.tsx`

```tsx
import { formatVC, type LedgerItem, type RoundData, type SessionInfo, type SpinData } from '../presentation'

type Props = {
  session: SessionInfo
  rounds: RoundData[]
  ledger: LedgerItem[]
  selectedRoundId: string
  canReplay: boolean
  onSelectRound: (id: string) => void
  onReplay: (round: RoundData) => void
}

const LEDGER_LABEL: Record<string, string> = {
  SESSION_INITIAL_VC_GRANT: 'Стартовый баланс',
  STAKE_DEBIT: 'Ставка',
  PAYOUT_CREDIT: 'Выплата',
}

const HISTORY_LIMIT = 50

function signed(value: number): string {
  return `${value > 0 ? '+' : ''}${formatVC(value)}`
}

export function StatsPanels({ session, rounds, ledger, selectedRoundId, canReplay, onSelectRound, onReplay }: Props) {
  const totalStake = rounds.reduce((a, r) => a + r.paidStake, 0)
  const totalPayout = rounds.reduce((a, r) => a + r.totalPayout, 0)
  const hits = rounds.filter((r) => r.totalPayout > 0).length
  const bonuses = rounds.filter((r) => r.bonus.length > 0).length
  const rtp = totalStake > 0 ? (totalPayout / totalStake) * 100 : 0
  const recent = [...rounds].sort((a, b) => b.roundIndex - a.roundIndex).slice(0, HISTORY_LIMIT)
  const selected = rounds.find((r) => r.id === selectedRoundId) ?? null

  return (
    <aside className="play-stats" aria-label="Статистика сессии">
      <section className="play-panel">
        <h2>Сессия</h2>
        <dl className="play-kv">
          <div>
            <dt>Раундов</dt>
            <dd>{session.roundCount}</dd>
          </div>
          <div>
            <dt>Крупнейший выигрыш</dt>
            <dd>{formatVC(session.biggestWin)} VC</dd>
          </div>
          <div>
            <dt>RTP сессии</dt>
            <dd>{totalStake > 0 ? `${rtp.toFixed(1)}%` : '—'}</dd>
          </div>
          <div>
            <dt>Итог</dt>
            <dd className={totalPayout - totalStake >= 0 ? 'is-win' : 'is-loss'}>{signed(totalPayout - totalStake)} VC</dd>
          </div>
          <div>
            <dt>С выигрышем</dt>
            <dd>{rounds.length > 0 ? `${((hits / rounds.length) * 100).toFixed(0)}%` : '—'}</dd>
          </div>
          <div>
            <dt>Бонусов</dt>
            <dd>{bonuses}</dd>
          </div>
        </dl>
        <p className="play-muted">
          {session.geometry} · {session.mode === 'ALL_WAYS' ? 'все пути' : 'линии'}
        </p>
      </section>

      <details className="play-panel" open>
        <summary>История раундов</summary>
        {recent.length === 0 ? (
          <p className="play-muted">Пока пусто — сделайте первый спин.</p>
        ) : (
          <ol className="play-history">
            {recent.map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  className={`play-history__row${r.id === selectedRoundId ? ' is-selected' : ''}`}
                  onClick={() => onSelectRound(r.id)}
                >
                  <span>#{r.roundIndex}</span>
                  <span className={r.totalPayout > 0 ? 'is-win' : ''}>{formatVC(r.totalPayout)}</span>
                  <span className={r.netResult >= 0 ? 'is-win' : 'is-loss'}>{signed(r.netResult)}</span>
                  {r.bonus.length > 0 && <span className="play-tag">FS {r.bonus.length}</span>}
                </button>
              </li>
            ))}
          </ol>
        )}
      </details>

      {selected && (
        <details className="play-panel" open>
          <summary>Раунд #{selected.roundIndex}</summary>
          <RoundDetails round={selected} />
          <button type="button" className="play-replay" disabled={!canReplay} onClick={() => onReplay(selected)}>
            Повторить анимацию
          </button>
        </details>
      )}

      <details className="play-panel">
        <summary>Журнал баланса</summary>
        <ul className="play-ledger">
          {[...ledger].reverse().slice(0, 80).map((e) => (
            <li key={e.id}>
              <span>{LEDGER_LABEL[e.type] ?? e.type}</span>
              <span className={e.type === 'STAKE_DEBIT' ? 'is-loss' : 'is-win'}>
                {e.type === 'STAKE_DEBIT' ? '−' : '+'}
                {formatVC(Math.abs(e.amount))}
              </span>
            </li>
          ))}
        </ul>
      </details>
    </aside>
  )
}

function RoundDetails({ round }: { round: RoundData }) {
  return (
    <div className="play-round">
      <dl className="play-kv">
        <div>
          <dt>Ставка</dt>
          <dd>{formatVC(round.paidStake)}</dd>
        </div>
        <div>
          <dt>Выплата</dt>
          <dd>{formatVC(round.totalPayout)}</dd>
        </div>
        <div>
          <dt>Баланс после</dt>
          <dd>{formatVC(round.balanceAfter)}</dd>
        </div>
      </dl>
      <SpinSummary title="Основной спин" spin={round.base} />
      {round.bonus.map((s, i) => (
        <SpinSummary key={i} title={`Бесплатный спин ${i + 1}`} spin={s} />
      ))}
    </div>
  )
}

function SpinSummary({ title, spin }: { title: string; spin: SpinData }) {
  const rows = spin.grid[0]?.length ?? 0
  return (
    <div className="play-spin-summary">
      <p className="play-spin-summary__title">
        {title}: <strong>{formatVC(spin.spinPayout)}</strong>
        {spin.freeSpinsGrant > 0 && <span className="play-tag">+{spin.freeSpinsGrant} FS</span>}
      </p>
      <table className="play-grid" aria-label={`${title}: символы`}>
        <tbody>
          {Array.from({ length: rows }, (_, row) => (
            <tr key={row}>
              {spin.grid.map((col, c) => (
                <td key={c}>{col[row]}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {spin.wins.length > 0 && (
        <ul className="play-wins">
          {spin.wins.slice(0, 12).map((w, i) => (
            <li key={i}>
              {w.symbol} · ряды {w.rows.map((r) => r + 1).join('-')} · {formatVC(w.award)}
            </li>
          ))}
          {spin.wins.length > 12 && <li>… ещё {spin.wins.length - 12}</li>}
        </ul>
      )}
      {spin.scatterAward > 0 && <p className="play-muted">Scatter: {formatVC(spin.scatterAward)}</p>}
    </div>
  )
}

```

### `frontend/src/play/ui/useCountUp.ts`

```ts
import { useEffect, useRef, useState } from 'react'

/** Animates a displayed number toward `target`. */
export function useCountUp(target: number, durationMs: number, instant: boolean): number {
  const [value, setValue] = useState(target)
  const current = useRef(target)

  useEffect(() => {
    const from = current.current
    if (instant || from === target || durationMs <= 0) {
      current.current = target
      setValue(target)
      return
    }
    let frame = 0
    const start = performance.now()
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs)
      const k = 1 - Math.pow(1 - t, 3)
      const v = from + (target - from) * k
      current.current = v
      setValue(v)
      if (t < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [target, durationMs, instant])

  return value
}

```

### `frontend/src/builder/flow/nodes/BuilderNodeView.tsx`

```tsx
import { Handle, Position, type NodeProps, type Node } from '@xyflow/react'
import type { BuilderNodeData } from '../../graph/graph-document-mapper'
import { NODE_REGISTRY } from '../../graph/node-registry'

type BuilderFlowNode = Node<BuilderNodeData, 'builder'>

export function BuilderNodeView({ data, selected }: NodeProps<BuilderFlowNode>) {
  const entry = NODE_REGISTRY[data.nodeType]
  const inputs = entry.ports.filter((p) => p.direction === 'input')
  const outputs = entry.ports.filter((p) => p.direction === 'output')
  return (
    <div className={`flow-node${selected ? ' is-selected' : ''}`} data-status={data.status}>
      <div className="flow-node__meta">
        <span className="flow-node__category">{entry.category}</span>
        <span className="flow-node__status">{data.status}</span>
      </div>
      <strong className="flow-node__title">{data.label}</strong>
      <p className="flow-node__type">{data.nodeType}</p>
      <p className="flow-node__summary">{data.summary}</p>
      {inputs.map((port, index) => (
        <Handle
          key={port.id}
          id={port.id}
          type="target"
          position={Position.Left}
          style={{ top: 28 + index * 16 }}
          aria-label={`${data.label}: вход ${port.id}`}
        />
      ))}
      {outputs.map((port, index) => (
        <Handle
          key={port.id}
          id={port.id}
          type="source"
          position={Position.Right}
          style={{ top: 28 + index * 16 }}
          aria-label={`${data.label}: выход ${port.id}`}
        />
      ))}
    </div>
  )
}

```

### `frontend/src/builder/flow/node-types.ts`

```ts
import type { NodeTypes } from '@xyflow/react'
import { BuilderNodeView } from './nodes/BuilderNodeView'

export const BUILDER_NODE_TYPES: NodeTypes = {
  builder: BuilderNodeView,
}

```


## Native controls

Buttons, inputs, selects, and textareas are unstyled primitives. Visual rules live in `frontend/src/App.css` (see theme.md). There is no shared Button/Input/Card React component.
