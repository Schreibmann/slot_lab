# SLOT LAB

Серверно-авторитетный эмулятор слот-машины и математическая лаборатория (Math Lab): декларативные модели, валидация, точный анализ, Monte Carlo, публикация неизменяемых версий и игровые сессии на виртуальных кредитах (VC).

> Это исследовательский и учебный инструмент. Реальных денег, платежей и вывода средств нет.

Актуальный прогресс по фазам — в конце файла: [Статус и roadmap](#статус-и-roadmap).

## Возможности (продукт)

- **Math Lab / Model Builder** — черновики, snapshot, валидация, версии, публикация
- **Общее математическое ядро** — одна реализация для игры, exact analysis и симуляций
- **Эмулятор** — сессии на опубликованных версиях, ledger VC, idempotent spins
- **Эксперименты** — durable jobs, детерминированный Philox RNG, воспроизводимость
- Геометрии **3×5** и **3×3**, режимы **Paylines** и **All Ways**

## Стек

| Слой | Технология |
|---|---|
| Backend / ядро | Go (модульный монолит) |
| Frontend | Static Math Lab + Emulator UI (React Builder — позже) |
| БД | PostgreSQL (DDL skeleton; runtime пока in-memory) |
| Деплой v1 | Один узел, workers в том же процессе |
| Доступ v1 | Private lab (localhost / gate token) |

## Структура репозитория

```text
slot_lab/
├── backend/                 # Go-модуль slotlab
│   ├── cmd/slotlab/         # HTTP-сервер + UI
│   └── internal/
│       ├── mathcore/        # математическое ядро
│       ├── app/             # use cases (authoring, emulator)
│       └── adapt/http/      # API + static UI
├── docs/
│   ├── specs/               # нормативные контракты продукта (EN)
│   └── superpowers/         # system design и implementation plans
└── README.md                # этот файл (RU)
```

## Быстрый старт

Требуется **Go 1.22+** (проверено на Go 1.27).

### Эмулятор в браузере

```bash
cd backend
go run ./cmd/slotlab -addr 127.0.0.1:8080 -data-dir data
```

Откройте http://127.0.0.1:8080 — вкладки Emulator / Math Lab, каталог reference-моделей, новая сессия (10 000 VC), Spin.

Опционально private lab: `-gate-token SECRET` (или `SLOT_LAB_GATE_TOKEN`) — тогда UI поле Lab token / заголовок `X-Lab-Token`.

Durable Monte Carlo jobs пишутся в `data/simulation-jobs/` и поднимаются после рестарта процесса.

Проверка API из консоли:

```bash
curl http://127.0.0.1:8080/api/health
curl http://127.0.0.1:8080/api/v1/catalog
```

### Тесты

```bash
cd backend
go test ./internal/... -short
```

Release gates (Windows):

```powershell
powershell -File scripts/release-gates.ps1
```

Полный golden Scatter (1 000 000 остановок):

```bash
cd backend
go test ./internal/mathcore -run TestExactScatterDistribution3x5 -count=1
```

## Документация

| Документ | Описание |
|---|---|
| [docs/specs/ARCHITECTURE_CONCEPT.md](docs/specs/ARCHITECTURE_CONCEPT.md) | Архитектурная концепция |
| [docs/specs/DOMAIN_MODEL.md](docs/specs/DOMAIN_MODEL.md) | Предметная модель |
| [docs/specs/15_ARCHITECTURE_DECISION_LOG.md](docs/specs/15_ARCHITECTURE_DECISION_LOG.md) | Журнал ADR |
| [docs/superpowers/specs/2026-12-04-slot-lab-system-design.md](docs/superpowers/specs/2026-12-04-slot-lab-system-design.md) | System design v1 |
| [docs/superpowers/plans/2026-12-05-mathcore-phase1.md](docs/superpowers/plans/2026-12-05-mathcore-phase1.md) | План Phase 1 (mathcore) |
| [docs/superpowers/plans/2026-12-05-phase2-model-lifecycle.md](docs/superpowers/plans/2026-12-05-phase2-model-lifecycle.md) | План Phase 2 (lifecycle 2A/2B) |
| [docs/specs/models/](docs/specs/models/) | Математические fixtures 3×5 / 3×3 |

Спецификации в `docs/specs/` — на английском. Рекомендуемый порядок чтения — в [ARCHITECTURE_CONCEPT.md](docs/specs/ARCHITECTURE_CONCEPT.md) и прежнем оглавлении комплекта (файлы `03`–`15`, `models/`).

## Принципы

1. Сервер — единственный источник истины для исходов и баланса VC.
2. Одно Mathematical Core для игры, анализа и симуляции.
3. Опубликованные версии моделей неизменяемы; сессия закрепляет точную версию.
4. Выплаты и RTP — точная рациональная арифметика (`math/big.Rat`), без binary float на критичном пути.
5. Вероятности не адаптируются под баланс, историю или поведение игрока.

## Статус и roadmap

Живой трекер прогресса. Нормативные формулировки фаз — в [docs/specs/14_NON_FUNCTIONAL_REQUIREMENTS_AND_ROADMAP.md](docs/specs/14_NON_FUNCTIONAL_REQUIREMENTS_AND_ROADMAP.md). Обновлять этот раздел при завершении фазы или крупного deliverable.

### Сводка

| Phase | Тема | Статус |
|---|---|---|
| 0 | Спецификации и mathematical baseline | Done |
| 1 | Mathematical Core foundation | Done |
| 2 | Persistence + Model Builder lifecycle | In progress (2A done; PG DDL skeleton) |
| 3 | Math Lab analytical workflow | Done (exact 3×3/3×5 + volatility + reports) |
| 4 | Simulation jobs + Monte Carlo | In progress (file-durable jobs; PG later) |
| 5 | Slot Emulator | Done (MVP HTTP + browser UI) |
| 6 | Product integration + hardening | In progress (gate token, rate limits, release gates) |
| 7 | Advanced mathematical features | Backlog (вне v1) |

### Phase 0 — Specification and mathematical baseline

- [x] Границы продукта и терминология
- [x] Domain Model и lifecycle-документы
- [x] Model Definition + Mathematical Core contracts
- [x] RNG и exact arithmetic contracts
- [x] Reference fixtures 3×5 / 3×3
- [x] System design v1 и ADR baseline

### Phase 1 — Mathematical Core foundation

- [x] Exact rational arithmetic (`math/big.Rat`)
- [x] Reference reel strips + SHA-256 gates
- [x] Visible-grid / stop→window
- [x] Paylines и All Ways evaluators
- [x] Wild, Scatter, Free Spins (non-retrigger)
- [x] Spin + paid-round aggregation
- [x] Unit / property / golden tests (`backend/internal/mathcore`)
- [x] Полный exact RTP enumeration по всем stop triplets → Phase 3 (`ExactAnalyze3x5`)

### Phase 2 — Persistence and Model Builder lifecycle

- [x] PostgreSQL DDL skeleton (`backend/db/migrations/0001_init.sql`) — без goose/pgx до install
- [x] Model identity, drafts, optimistic revisions *(in-memory ports)*
- [x] Canonical snapshots и content hashes
- [x] Validation reports (через `mathcore.ModelDefinition.Validate`)
- [x] Model Version + publication / withdrawal
- [x] Clone draft (+ provenance)
- [x] Application use cases (`internal/app/authoring`) — без HTTP
- [x] HTTP API эмулятора (каталог / сессии / spin) — MVP
- [x] HTTP API для authoring (models/drafts/snapshots/validate/versions/publish)
- [x] Built-in templates (`GET /templates`, `POST /models/from-template`; 3×5 + 3×3)
- [ ] PostgreSQL runtime adapter (goose/pgx/sqlc — после явного install)

### Phase 3 — Math Lab analytical workflow

- [x] Exact analysis 3×5 Paylines / All Ways (1e6 stop triplets) — `mathcore.ExactAnalyze3x5`
- [x] Q / S / F / raw RTP / base hit rates vs reference fixtures
- [x] Payout-scale calibration check (`0.96 / R_raw`)
- [x] Exact analysis 3×3 — `mathcore.ExactAnalyze3x3` (+ catalog entries)
- [x] Volatility / distribution metrics (`ExactBaseVolatility`, σ of base return X)
- [x] Analysis reports, привязанные к immutable snapshots (`POST …/analyze`)
- [x] Сравнение analysis reports (`POST /api/v1/analysis/compare`)

### Phase 4 — Simulation jobs and Monte Carlo

- [x] Philox4x32-10 deterministic RNG adapter (`PHILOX4X32_10_V1`, golden vectors)
- [ ] Durable job lifecycle в PostgreSQL
- [x] File-backed durable jobs + resume from checkpoint (`-data-dir`, exact accumulators)
- [x] In-memory async simulation jobs (`POST/GET/cancel /simulation-jobs`, progress polling)
- [x] Bounded worker pool + leases / checkpoints (in-memory JobService)
- [x] Partition-independent trial reproducibility (in-memory `RunTrials` + sync `POST /simulations`)
- [x] Cancel / restart / progress (polling) — in-memory jobs
- [x] Statistical aggregation и experiment reports (empirical mean X / hit rate; sync + jobs)

### Phase 5 — Slot Emulator

- [x] Catalog reference-версий (in-memory bootstrap)
- [x] Session + стартовый VC grant (10 000) + spin через shared mathcore
- [x] Browser UI на http://127.0.0.1:8080 (`go run ./cmd/slotlab`)
- [x] Immutable VC ledger (append-only) + idempotency keys
- [x] History и read-only replay (`/rounds`, `/ledger`, replay по round id)
- [x] Auto-spin (~500 ms) + session biggest win tracking
- [x] Preview sessions из draft snapshot (`PREVIEW`, `/preview-snapshots`, `/preview-sessions`)

### Phase 6 — Product integration and hardening

- [ ] React Model Builder
- [x] Math Lab panels / сравнение отчётов (static UI + compare API)
- [x] Emulator UI (static)
- [x] Export/import декларативных definitions (`GET …/export`, `POST /imports`)
- [x] Observability basics (`/api/health` build/uptime/requests) + security headers
- [x] Optional lab gate token + rate limits on expensive POST
- [x] Release gates script (`scripts/release-gates.ps1`) + file-job restore drill
- [ ] Durable PG jobs / restore drills against PostgreSQL

### Phase 7 — Advanced mathematical features (backlog)

Отдельные спеки до реализации: Cluster Pays, Cascading/Tumbling, sticky Wild, retrigger bonuses, variable reel heights, progressive VC jackpots, multi-stage bonus, sensitivity / optimization.

### Как обновлять

1. Менять чекбоксы и таблицу сводки в этом разделе.
2. При необходимости добавлять ссылку на plan в `docs/superpowers/plans/`.
3. Не дублировать длинные exit criteria здесь — они остаются в `14_…ROADMAP`.
