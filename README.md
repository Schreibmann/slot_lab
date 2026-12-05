# SLOT LAB

Серверно-авторитетный эмулятор слот-машины и математическая лаборатория (Math Lab): декларативные модели, валидация, точный анализ, Monte Carlo, публикация неизменяемых версий и игровые сессии на виртуальных кредитах (VC).

> Это исследовательский и учебный инструмент. Реальных денег, платежей и вывода средств нет.

## Статус

| Область | Состояние |
|---|---|
| Нормативные спецификации | Готовы (`docs/specs/`) |
| System design v1 | Принят (`docs/superpowers/specs/`) |
| Mathematical Core (Phase 1) | Реализован в `backend/internal/mathcore` |
| API, PostgreSQL, UI | По roadmap — следующие фазы |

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
| Frontend | React + TypeScript (планируется) |
| БД | PostgreSQL |
| Деплой v1 | Один узел, workers в том же процессе |
| Доступ v1 | Private lab (localhost / gate token) |

## Структура репозитория

```text
slot_lab/
├── backend/                 # Go-модуль slotlab
│   └── internal/mathcore/   # чистое математическое ядро (без I/O)
├── docs/
│   ├── specs/               # нормативные контракты продукта (EN)
│   └── superpowers/         # system design и implementation plans
└── README.md                # этот файл (RU)
```

## Быстрый старт

Требуется **Go 1.22+** (проверено на Go 1.27).

```bash
cd backend
go test ./internal/mathcore -short
```

Полный golden-тест распределения Scatter (перебор 1 000 000 остановок):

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
| [docs/specs/models/](docs/specs/models/) | Математические fixtures 3×5 / 3×3 |

Спецификации в `docs/specs/` — на английском. Рекомендуемый порядок чтения — в [ARCHITECTURE_CONCEPT.md](docs/specs/ARCHITECTURE_CONCEPT.md) и прежнем оглавлении комплекта (файлы `03`–`15`, `models/`).

## Принципы

1. Сервер — единственный источник истины для исходов и баланса VC.
2. Одно Mathematical Core для игры, анализа и симуляции.
3. Опубликованные версии моделей неизменяемы; сессия закрепляет точную версию.
4. Выплаты и RTP — точная рациональная арифметика (`math/big.Rat`), без binary float на критичном пути.
5. Вероятности не адаптируются под баланс, историю или поведение игрока.

## Roadmap (кратко)

1. ~~Mathematical Core~~  
2. Persistence + lifecycle Model Builder  
3. Exact analysis  
4. Simulation jobs / Monte Carlo  
5. Slot Emulator (сессии, ledger)  
6. React UI и hardening  

Подробности: [docs/specs/14_NON_FUNCTIONAL_REQUIREMENTS_AND_ROADMAP.md](docs/specs/14_NON_FUNCTIONAL_REQUIREMENTS_AND_ROADMAP.md).
