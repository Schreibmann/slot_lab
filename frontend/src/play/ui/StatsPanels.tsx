import {
  formatVC,
  type LedgerItem,
  type RoundData,
  type SessionInfo,
  type SpinData,
} from '../presentation'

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

export function StatsPanels({
  session,
  rounds,
  ledger,
  selectedRoundId,
  canReplay,
  onSelectRound,
  onReplay,
}: Props) {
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
            <dd className={totalPayout - totalStake >= 0 ? 'is-win' : 'is-loss'}>
              {signed(totalPayout - totalStake)} VC
            </dd>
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
                  <span className={r.totalPayout > 0 ? 'is-win' : ''}>
                    {formatVC(r.totalPayout)}
                  </span>
                  <span className={r.netResult >= 0 ? 'is-win' : 'is-loss'}>
                    {signed(r.netResult)}
                  </span>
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
          <button
            type="button"
            className="play-replay"
            disabled={!canReplay}
            onClick={() => onReplay(selected)}
          >
            Повторить анимацию
          </button>
        </details>
      )}

      <details className="play-panel">
        <summary>Журнал баланса</summary>
        <ul className="play-ledger">
          {[...ledger]
            .reverse()
            .slice(0, 80)
            .map((e) => (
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
      {round.bonus
        .map((s, index) => ({ spin: s, index }))
        .map(({ spin, index }) => (
          <SpinSummary
            key={`fs-${index}-${spin.stops.join('-')}-${spin.spinPayout}`}
            title={`Бесплатный спин ${index + 1}`}
            spin={spin}
          />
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
          {Array.from({ length: rows }, (_, row) => row).map((row) => (
            <tr key={row}>
              {spin.grid
                .map((col, colIndex) => ({ col, colIndex }))
                .map(({ col, colIndex }) => (
                  <td key={colIndex}>{col[row]}</td>
                ))}
            </tr>
          ))}
        </tbody>
      </table>
      {spin.wins.length > 0 && (
        <ul className="play-wins">
          {spin.wins.slice(0, 12).map((w) => (
            <li key={`${w.lineIndex}-${w.symbol}-${w.rows.join('-')}-${w.award}`}>
              {w.symbol} · ряды {w.rows.map((r) => r + 1).join('-')} · {formatVC(w.award)}
            </li>
          ))}
          {spin.wins.length > 12 && <li>… ещё {spin.wins.length - 12}</li>}
        </ul>
      )}
      {spin.scatterAward > 0 && (
        <p className="play-muted">Scatter: {formatVC(spin.scatterAward)}</p>
      )}
    </div>
  )
}
