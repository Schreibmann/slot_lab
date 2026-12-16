import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { apiJSON, setToken } from '../api'
import type { SlotStage } from './engine/SlotStage'
import { offlineCatalog } from './offline/localEmulator'
import { useOfflineMode } from './offline/useOfflineMode'
import {
  type CatalogItem,
  field,
  formatVC,
  type LedgerItem,
  type Presentation,
  parseCatalog,
  parseLedger,
  parsePresentation,
  parseRound,
  parseRounds,
  parseSession,
  type RoundData,
  type SessionInfo,
  winTier,
} from './presentation'
import { ControlBar } from './ui/ControlBar'
import { HudPanel } from './ui/HudPanel'
import { StatsPanels } from './ui/StatsPanels'
import { usePrefersReducedMotion, useSlotStage } from './useSlotStage'
import './play.css'

type Stops = [number, number, number]
type Source = CatalogItem['source']

const MIN_SPIN_TURBO_MS = 520

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms))
}

/** Waits up to `ms`, returning early once `stop()` turns true. */
async function sleepUnless(ms: number, stop: () => boolean): Promise<void> {
  const end = performance.now() + ms
  while (performance.now() < end) {
    if (stop()) return
    await sleep(Math.min(50, end - performance.now()))
  }
}

function idempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function')
    return crypto.randomUUID()
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
}

function humanError(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e)
  if (/insufficient/i.test(msg)) return 'Недостаточно средств для ставки. Начните новую сессию.'
  if (/unauthorized|forbidden|token/i.test(msg))
    return 'Нужен ключ лаборатории (поле справа вверху).'
  if (/not found/i.test(msg)) return 'Модель или сессия не найдена.'
  if (/3 reels × 3 rows/i.test(msg)) return msg
  return msg
}

function randomStops(p: Presentation): Stops {
  const pick = (col: number) => Math.floor(Math.random() * Math.max(1, p.strips[col]?.length ?? 1))
  return [pick(0), pick(1), pick(2)]
}

function itemKey(source: Source, id: string): string {
  return `${source}:${id}`
}

export default function PlayPage() {
  const hostRef = useRef<HTMLDivElement | null>(null)
  const { stage, error: stageError } = useSlotStage(hostRef)
  const reducedMotion = usePrefersReducedMotion()
  const [searchParams, setSearchParams] = useSearchParams()
  const { offline, emulator } = useOfflineMode()

  const [gate, setGate] = useState(() => sessionStorage.getItem('slotlab_gate_token') || '')
  const [catalog, setCatalog] = useState<CatalogItem[]>([])
  const [selected, setSelected] = useState('')
  const [session, setSession] = useState<SessionInfo | null>(null)
  const [presentation, setPresentation] = useState<Presentation | null>(null)
  const [readyFor, setReadyFor] = useState<{ stage: SlotStage; presentation: Presentation } | null>(
    null,
  )
  const stageReady =
    readyFor !== null && readyFor.stage === stage && readyFor.presentation === presentation
  const [rounds, setRounds] = useState<RoundData[]>([])
  const [ledger, setLedger] = useState<LedgerItem[]>([])
  const [selectedRoundId, setSelectedRoundId] = useState('')
  const [shownBalance, setShownBalance] = useState(0)
  const [lastWin, setLastWin] = useState(0)
  const [busy, setBusy] = useState(false)
  const [opening, setOpening] = useState(false)
  const [auto, setAuto] = useState(false)
  const [error, setError] = useState('')
  const [announce, setAnnounce] = useState('')
  const [statsOpen, setStatsOpen] = useState(false)
  const [stakeLimits, setStakeLimits] = useState({ up: false, down: false })

  const sessionRef = useRef<SessionInfo | null>(null)
  const stageRef = useRef<SlotStage | null>(null)
  const busyRef = useRef(false)
  const autoRef = useRef(false)
  const offlineRef = useRef(offline)
  const stopsRef = useRef<Stops>([0, 0, 0])
  const spinRef = useRef<() => void>(() => {})
  const deepLinkDone = useRef(false)
  const autoStarted = useRef(false)

  useLayoutEffect(() => {
    offlineRef.current = offline
  }, [offline])

  useLayoutEffect(() => {
    stageRef.current = stageReady ? stage : null
    sessionRef.current = session
  }, [stage, stageReady, session])

  const setAutoBoth = useCallback((value: boolean) => {
    autoRef.current = value
    setAuto(value)
  }, [])

  const setBusyBoth = useCallback((value: boolean) => {
    busyRef.current = value
    setBusy(value)
  }, [])

  useEffect(() => {
    let cancelled = false
    if (offline) {
      const items = offlineCatalog()
      setCatalog(items)
      setSelected((cur) => cur || (items[0] ? itemKey(items[0].source, items[0].id) : ''))
      return
    }
    Promise.allSettled([apiJSON('/api/v1/catalog'), apiJSON('/api/v1/preview-snapshots')]).then(
      ([pub, prev]) => {
        if (cancelled) return
        const items = parseCatalog(
          pub.status === 'fulfilled' ? pub.value : null,
          prev.status === 'fulfilled' ? prev.value : null,
        )
        setCatalog(items)
        setSelected((cur) => cur || (items[0] ? itemKey(items[0].source, items[0].id) : ''))
      },
    )
    return () => {
      cancelled = true
    }
  }, [offline])

  useEffect(() => {
    stage?.setReducedMotion(reducedMotion)
  }, [stage, reducedMotion])

  useEffect(() => {
    if (!session) {
      setStakeLimits({ up: false, down: false })
      return
    }
    if (offline) {
      setStakeLimits(emulator.canAdjustStake(session.id))
      return
    }
    const max = 10_000
    setStakeLimits({
      up: session.stakePerSpin + session.stakeStep <= max,
      down: session.stakePerSpin - session.stakeStep >= session.minStake,
    })
  }, [session, offline, emulator])

  useEffect(() => {
    stage?.setCompact(offline)
  }, [stage, offline])

  useEffect(() => {
    if (!stage || !presentation) return
    let cancelled = false
    stage.setCompact(offline)
    stage
      .setPresentation(presentation, stopsRef.current)
      .then(() => {
        if (!cancelled) setReadyFor({ stage, presentation })
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(humanError(e))
      })
    return () => {
      cancelled = true
    }
  }, [stage, presentation, offline])

  const refreshHistory = useCallback(
    async (sessionId: string) => {
      if (offlineRef.current) {
        if (sessionRef.current?.id !== sessionId) return
        setRounds(emulator.rounds(sessionId))
        setLedger(emulator.ledger(sessionId))
        return
      }
      const [r, l] = await Promise.all([
        apiJSON(`/api/v1/sessions/${sessionId}/rounds`),
        apiJSON(`/api/v1/sessions/${sessionId}/ledger`),
      ])
      if (sessionRef.current?.id !== sessionId) return
      setRounds(parseRounds(r))
      setLedger(parseLedger(l))
    },
    [emulator],
  )

  const openSession = useCallback(
    async (source: Source, id: string) => {
      if (busyRef.current) return
      setAutoBoth(false)
      setOpening(true)
      setError('')
      setAnnounce('')
      try {
        if (offline) {
          const created =
            source === 'preview' ? emulator.createPreviewSession(id) : emulator.createSession(id)
          const sess = created.session
          const p = created.presentation
          stopsRef.current = randomStops(p)
          setSession(sess)
          sessionRef.current = sess
          setPresentation(p)
          setLedger(created.ledger)
          setRounds([])
          setSelectedRoundId('')
          setShownBalance(sess.balance)
          setLastWin(0)
          setSelected(itemKey(source, id))
          setSearchParams({ version: id }, { replace: true })
          return
        }
        const created =
          source === 'published'
            ? await apiJSON('/api/v1/sessions', {
                method: 'POST',
                body: JSON.stringify({ version_id: id }),
              })
            : await apiJSON('/api/v1/preview-sessions', {
                method: 'POST',
                body: JSON.stringify({ snapshot_id: id }),
              })
        const sess = parseSession(field(created, 'session'))
        const p = parsePresentation(await apiJSON(`/api/v1/sessions/${sess.id}/presentation`))
        stopsRef.current = randomStops(p)
        setSession(sess)
        sessionRef.current = sess
        setPresentation(p)
        setLedger(parseLedger(field(created, 'ledger')))
        setRounds([])
        setSelectedRoundId('')
        setShownBalance(sess.balance)
        setLastWin(0)
        setSelected(itemKey(source, id))
        setSearchParams(source === 'published' ? { version: id } : { snapshot: id }, {
          replace: true,
        })
      } catch (e) {
        setError(humanError(e))
      } finally {
        setOpening(false)
      }
    },
    [emulator, offline, setAutoBoth, setSearchParams],
  )

  useEffect(() => {
    if (session || opening || catalog.length === 0) return

    const version = searchParams.get('version')
    const snapshot = searchParams.get('snapshot')

    if (!deepLinkDone.current) {
      deepLinkDone.current = true
      if (version) {
        autoStarted.current = true
        void openSession('published', version)
        return
      }
      if (snapshot) {
        autoStarted.current = true
        void openSession('preview', snapshot)
        return
      }
    }

    if (autoStarted.current) return
    if (version || snapshot) return

    const item = catalog.find((c) => itemKey(c.source, c.id) === selected) ?? catalog[0]
    if (!item) return
    autoStarted.current = true
    void openSession(item.source, item.id)
  }, [catalog, session, opening, selected, searchParams, openSession])

  useEffect(() => {
    autoStarted.current = false
    deepLinkDone.current = false
    setAutoBoth(false)
    setSession(null)
    sessionRef.current = null
    setPresentation(null)
    setReadyFor(null)
    setRounds([])
    setLedger([])
    setSelectedRoundId('')
    setShownBalance(0)
    setLastWin(0)
    setAnnounce('')
    setError('')
  }, [setAutoBoth])

  /** Base result, free spins, big win. Reels must already be landed on round.base. */
  const playOutcome = useCallback(async (s: SlotStage, round: RoundData, cycle: boolean) => {
    await s.presentSpin(round.base, { cycle: cycle && round.bonus.length === 0 })
    if (round.bonus.length > 0) {
      await s.banner(
        'БЕСПЛАТНЫЕ ВРАЩЕНИЯ',
        `×${round.base.freeSpinsGrant || round.bonus.length}`,
        1600,
      )
      let fsWin = 0
      for (let i = 0; i < round.bonus.length; i++) {
        const spin = round.bonus[i]
        s.setFreeSpins(
          `БЕСПЛАТНЫЕ ВРАЩЕНИЯ ${i + 1} / ${round.bonus.length} · ${formatVC(fsWin)} VC`,
        )
        s.startSpin()
        await sleepUnless(380, () => s.isHurried)
        await s.land(spin.stops)
        await s.presentSpin(spin, { cycle: false })
        fsWin += spin.spinPayout
        s.setFreeSpins(
          `БЕСПЛАТНЫЕ ВРАЩЕНИЯ ${i + 1} / ${round.bonus.length} · ${formatVC(fsWin)} VC`,
        )
        if (spin.freeSpinsGrant > 0) await s.banner('ЕЩЁ ВРАЩЕНИЯ', `+${spin.freeSpinsGrant}`, 1200)
      }
      await s.banner('ИТОГ БОНУСА', `${formatVC(fsWin)} VC`, 1700)
      s.setFreeSpins(null)
    }
    const tier = winTier(round.totalPayout, round.paidStake)
    if (tier === 'big' || tier === 'mega' || tier === 'epic')
      await s.bigWin(round.totalPayout, tier)
  }, [])

  const spin = useCallback(async () => {
    const s = stageRef.current
    const sess = sessionRef.current
    if (!s || !sess || busyRef.current) return
    if (sess.balance < sess.stakePerSpin) {
      setAutoBoth(false)
      setError('Недостаточно средств для ставки. Начните новую сессию.')
      return
    }
    setBusyBoth(true)
    setError('')
    setLastWin(0)
    setShownBalance(sess.balance - sess.stakePerSpin)
    s.startSpin()
    const minSpin = sleepUnless(MIN_SPIN_TURBO_MS, () => s.isHurried)
    const key = idempotencyKey()
    let round: RoundData
    let nextSession: SessionInfo
    try {
      if (offlineRef.current) {
        const result = emulator.spin(sess.id)
        round = result.round
        nextSession = result.session
      } else {
        const data = await apiJSON(`/api/v1/sessions/${sess.id}/spins`, {
          method: 'POST',
          headers: { 'Idempotency-Key': key },
          body: JSON.stringify({ idempotency_key: key }),
        })
        round = parseRound(field(data, 'round'))
        nextSession = parseSession(field(data, 'session'))
      }
    } catch (e) {
      await minSpin
      await s.land(stopsRef.current)
      setShownBalance(sess.balance)
      setError(humanError(e))
      setAutoBoth(false)
      setBusyBoth(false)
      return
    }
    await minSpin
    await s.land(round.base.stops)
    stopsRef.current = round.base.stops
    await playOutcome(s, round, !autoRef.current)
    const last = round.bonus.length > 0 ? round.bonus[round.bonus.length - 1] : round.base
    stopsRef.current = last.stops
    setSession(nextSession)
    sessionRef.current = nextSession
    setShownBalance(nextSession.balance)
    setLastWin(round.totalPayout)
    setSelectedRoundId(round.id)
    setAnnounce(
      round.totalPayout > 0
        ? `#${round.roundIndex}: выигрыш ${formatVC(round.totalPayout)} VC${round.bonus.length > 0 ? `, FS ×${round.bonus.length}` : ''}`
        : `#${round.roundIndex}: без выигрыша`,
    )
    void refreshHistory(nextSession.id).catch(() => {})
    setBusyBoth(false)
    if (autoRef.current) {
      if (nextSession.balance < nextSession.stakePerSpin) {
        setAutoBoth(false)
        setError('Автоигра остановлена: недостаточно средств.')
      } else {
        window.setTimeout(() => spinRef.current(), 220)
      }
    }
  }, [emulator, playOutcome, refreshHistory, setAutoBoth, setBusyBoth])

  useLayoutEffect(() => {
    spinRef.current = () => void spin()
  }, [spin])

  const replay = useCallback(
    async (round: RoundData) => {
      const s = stageRef.current
      if (!s || busyRef.current) return
      setAutoBoth(false)
      setBusyBoth(true)
      setAnnounce(`#${round.roundIndex}: повтор`)
      s.startSpin()
      await sleepUnless(380, () => s.isHurried)
      await s.land(round.base.stops)
      await playOutcome(s, round, true)
      const last = round.bonus.length > 0 ? round.bonus[round.bonus.length - 1] : round.base
      stopsRef.current = last.stops
      setBusyBoth(false)
    },
    [playOutcome, setAutoBoth, setBusyBoth],
  )

  const onSpinButton = useCallback(() => {
    if (busyRef.current) {
      stageRef.current?.hurry()
      return
    }
    // Auto idle shows Stop — pressing it cancels auto instead of starting a manual spin.
    if (autoRef.current) {
      setAutoBoth(false)
      return
    }
    spinRef.current()
  }, [setAutoBoth])

  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      if (ev.code !== 'Space' || ev.repeat) return
      const t = ev.target
      if (t instanceof HTMLElement && t.closest('input, select, textarea, button, summary, a'))
        return
      ev.preventDefault()
      onSpinButton()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onSpinButton])

  const toggleAuto = () => {
    if (autoRef.current) {
      setAutoBoth(false)
      return
    }
    setAutoBoth(true)
    if (!busyRef.current) spinRef.current()
  }

  const canSpin = Boolean(
    session && stageReady && !busy && !opening && session.balance >= session.stakePerSpin,
  )
  const selectedItem = catalog.find((c) => itemKey(c.source, c.id) === selected)
  const published = catalog.filter((c) => c.source === 'published')
  const previews = catalog.filter((c) => c.source === 'preview')
  const selectKnown = selected === '' || selectedItem !== undefined
  const stakeAdjustable = Boolean(session)

  const adjustStake = (direction: 1 | -1) => {
    if (!session || busy || opening) return
    if (offline) {
      const next = emulator.adjustStake(session.id, direction)
      setSession(next)
      sessionRef.current = next
      return
    }
    void (async () => {
      try {
        const data = await apiJSON(`/api/v1/sessions/${session.id}/stake`, {
          method: 'POST',
          body: JSON.stringify({ direction }),
        })
        const next = parseSession(data)
        setSession(next)
        sessionRef.current = next
      } catch (e) {
        setError(humanError(e))
      }
    })()
  }

  return (
    <div className={`play-shell${offline ? ' play-shell--offline' : ''}`}>
      <header className="play-header">
        <div>
          {!offline && (
            <>
              <p className="brand">SLOT LAB</p>
              <h1>Эмулятор</h1>
            </>
          )}
          <p className="lead">
            {offline
              ? 'Офлайн: результат считает локальная модель 3×5. Конструктор доступен локально, Math Lab скрыт.'
              : 'Результат каждого спина считает сервер — анимация только показывает его.'}
          </p>
          {offline && (
            <p className="play-offline-badge" role="status">
              Офлайн-режим
            </p>
          )}
        </div>
        <div className="play-header__tools">
          <label className="play-model">
            Модель
            <select
              value={selected}
              disabled={busy || opening}
              onChange={(ev) => {
                const value = ev.target.value
                setSelected(value)
                const item = catalog.find((c) => itemKey(c.source, c.id) === value)
                if (item) void openSession(item.source, item.id)
              }}
            >
              {!selectKnown && <option value={selected}>Текущая сессия</option>}
              {catalog.length === 0 && selected === '' && (
                <option value="">Нет опубликованных моделей</option>
              )}
              {published.length > 0 && (
                <optgroup label={offline ? 'Локальные 3×5' : 'Опубликованные'}>
                  {published.map((c) => (
                    <option
                      key={c.id}
                      value={itemKey(c.source, c.id)}
                      title={`${c.label} · ${c.geometry}`}
                    >
                      {c.label} · {c.geometry}
                    </option>
                  ))}
                </optgroup>
              )}
              {previews.length > 0 && (
                <optgroup label={offline ? 'Локальный preview' : 'Preview из конструктора'}>
                  {previews.map((c) => (
                    <option
                      key={c.id}
                      value={itemKey(c.source, c.id)}
                      title={`${c.label} · ${c.geometry}`}
                    >
                      {c.label} · {c.geometry}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </label>
          {!offline && (
            <label className="token-field">
              Ключ лаборатории
              <input
                type="password"
                value={gate}
                onChange={(ev) => {
                  setGate(ev.target.value)
                  setToken(ev.target.value)
                }}
                placeholder="если сервер с -gate-token"
                autoComplete="off"
              />
            </label>
          )}
          <p className="nav-links">
            <a href="/play/">Эмулятор</a>
            <span aria-hidden="true">·</span>
            <a href="/builder/">Конструктор</a>
            {!offline && (
              <>
                <span aria-hidden="true">·</span>
                <a href="/lab/">Math Lab</a>
              </>
            )}
          </p>
        </div>
      </header>

      <div className={`play-layout${session ? '' : ' play-layout--solo'}`}>
        <main className="play-main">
          <HudPanel
            balance={shownBalance}
            stake={session?.stakePerSpin ?? 0}
            lastWin={lastWin}
            reducedMotion={reducedMotion}
            sessionKind={session?.kind ?? ''}
            stakeAdjustable={stakeAdjustable}
            canStakeUp={stakeLimits.up && !busy && !opening}
            canStakeDown={stakeLimits.down && !busy && !opening}
            onStakeUp={() => adjustStake(1)}
            onStakeDown={() => adjustStake(-1)}
          />
          <div className={`play-stage-wrap${offline ? ' play-stage-wrap--compact' : ''}`}>
            <div className="play-stage" ref={hostRef} role="img" aria-label="Барабаны слота" />
            {!stageReady && (
              <div className="play-stage__placeholder">
                {stageError
                  ? `Графика недоступна: ${stageError}`
                  : opening || (session && !stageReady)
                    ? 'Загрузка барабанов…'
                    : catalog.length === 0
                      ? 'Нет доступных моделей'
                      : 'Загрузка…'}
              </div>
            )}
          </div>
          <ControlBar
            canSpin={canSpin}
            spinning={busy}
            auto={auto}
            compact={offline}
            onSpin={onSpinButton}
            onToggleAuto={toggleAuto}
          />
          {error && (
            <p className="play-error" role="alert">
              {error}
            </p>
          )}
          <div className="play-round-plaque" aria-live="polite">
            <span className="play-round-plaque__label">Раунд</span>
            <span className="play-round-plaque__text">{announce}</span>
          </div>
          {session && (
            <button
              type="button"
              className="play-stats-toggle"
              aria-expanded={statsOpen}
              onClick={() => setStatsOpen((v) => !v)}
            >
              {statsOpen ? 'Скрыть статистику' : 'Статистика и история'}
            </button>
          )}
        </main>
        {session && (
          <div className={`play-stats-slot${statsOpen ? ' play-stats-slot--open' : ''}`}>
            <StatsPanels
              session={session}
              rounds={rounds}
              ledger={ledger}
              selectedRoundId={selectedRoundId}
              canReplay={stageReady && !busy}
              onSelectRound={setSelectedRoundId}
              onReplay={(r) => void replay(r)}
            />
          </div>
        )}
      </div>
    </div>
  )
}
