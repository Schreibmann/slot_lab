package postgres

import (
	"context"
	"encoding/json"
	"errors"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"slotlab/internal/app/emulator"
	"slotlab/internal/domain/authoring"
	domem "slotlab/internal/domain/emulator"
	"slotlab/internal/mathcore"
)

// EmulatorStore persists emulator sessions in PostgreSQL.
type EmulatorStore struct {
	pool *pgxpool.Pool
}

func NewEmulatorStore(pool *pgxpool.Pool) *EmulatorStore {
	return &EmulatorStore{pool: pool}
}

var _ emulator.SessionRepository = (*EmulatorStore)(nil)

func (s *EmulatorStore) SaveSessionBundle(bundle emulator.SessionBundle) error {
	ctx, cancel := context.WithTimeout(context.Background(), 8*time.Second)
	defer cancel()
	tx, err := s.pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer func() { _ = tx.Rollback(ctx) }()

	sess := bundle.Session
	geo, err := json.Marshal(sess.Geometry)
	if err != nil {
		return err
	}
	lines, err := json.Marshal(sess.Lines)
	if err != nil {
		return err
	}
	strips := [3][]string{}
	for i := 0; i < 3; i++ {
		strips[i] = make([]string, len(sess.Strips[i]))
		for j, sym := range sess.Strips[i] {
			strips[i][j] = string(sym)
		}
	}
	stripsJSON, err := json.Marshal(strips)
	if err != nil {
		return err
	}

	_, err = tx.Exec(ctx, `
INSERT INTO game_sessions (
  id, kind, model_version_id, snapshot_id, draft_id, draft_revision, model_id, definition_hash,
  status, balance, stake_per_spin, geometry_json, mode, payout_scale, round_count,
  biggest_win, biggest_win_round_id, created_at, updated_at,
  lines_json, strips_json, balance_exact, stake_exact, biggest_win_exact
) VALUES (
  $1,$2,$3,$4,$5,$6,$7,$8,
  $9,$10,$11,$12::jsonb,$13,$14,$15,
  $16,$17,$18,$19,
  $20::jsonb,$21::jsonb,$22,$23,$24
)
ON CONFLICT (id) DO UPDATE SET
  kind=EXCLUDED.kind,
  model_version_id=EXCLUDED.model_version_id,
  snapshot_id=EXCLUDED.snapshot_id,
  draft_id=EXCLUDED.draft_id,
  draft_revision=EXCLUDED.draft_revision,
  model_id=EXCLUDED.model_id,
  definition_hash=EXCLUDED.definition_hash,
  status=EXCLUDED.status,
  balance=EXCLUDED.balance,
  stake_per_spin=EXCLUDED.stake_per_spin,
  geometry_json=EXCLUDED.geometry_json,
  mode=EXCLUDED.mode,
  payout_scale=EXCLUDED.payout_scale,
  round_count=EXCLUDED.round_count,
  biggest_win=EXCLUDED.biggest_win,
  biggest_win_round_id=EXCLUDED.biggest_win_round_id,
  updated_at=EXCLUDED.updated_at,
  lines_json=EXCLUDED.lines_json,
  strips_json=EXCLUDED.strips_json,
  balance_exact=EXCLUDED.balance_exact,
  stake_exact=EXCLUDED.stake_exact,
  biggest_win_exact=EXCLUDED.biggest_win_exact
`,
		string(sess.ID), string(sess.Kind), string(sess.ModelVersionID), string(sess.SnapshotID),
		string(sess.DraftID), sess.DraftRevision, string(sess.ModelID), sess.DefinitionHash,
		string(sess.Status), sess.Balance.Display(4), sess.StakePerSpin.Display(4), string(geo),
		string(sess.Mode), sess.PayoutScale.String(), sess.RoundCount,
		sess.BiggestWin.Display(4), string(sess.BiggestWinRoundID), sess.CreatedAt.UTC(), sess.UpdatedAt.UTC(),
		string(lines), string(stripsJSON), sess.Balance.String(), sess.StakePerSpin.String(), sess.BiggestWin.String(),
	)
	if err != nil {
		return err
	}

	if _, err := tx.Exec(ctx, `DELETE FROM vc_ledger_entries WHERE session_id=$1`, string(sess.ID)); err != nil {
		return err
	}
	for _, e := range bundle.Ledger {
		if _, err := tx.Exec(ctx, `
INSERT INTO vc_ledger_entries(id, session_id, entry_type, amount, round_id, created_at)
VALUES ($1,$2,$3,$4,$5,$6)`,
			string(e.ID), string(e.SessionID), string(e.Type), e.Amount, string(e.RoundID), e.CreatedAt.UTC()); err != nil {
			return err
		}
	}

	if _, err := tx.Exec(ctx, `DELETE FROM game_rounds WHERE session_id=$1`, string(sess.ID)); err != nil {
		return err
	}
	for _, r := range bundle.Rounds {
		outcome, err := json.Marshal(r)
		if err != nil {
			return err
		}
		if _, err := tx.Exec(ctx, `
INSERT INTO game_rounds(
  id, session_id, round_index, idempotency_key, paid_stake, total_payout, net_result, balance_after, outcome_json, created_at
) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10)`,
			string(r.ID), string(sess.ID), r.RoundIndex, r.Idempotency, r.PaidStake, r.TotalPayout, r.NetResult, r.BalanceAfter,
			string(outcome), sess.UpdatedAt.UTC()); err != nil {
			return err
		}
	}
	return tx.Commit(ctx)
}

func (s *EmulatorStore) LoadSessionBundle(id domem.SessionID) (emulator.SessionBundle, error) {
	ctx, cancel := context.WithTimeout(context.Background(), 8*time.Second)
	defer cancel()
	var (
		sess                                                 domem.Session
		sid, kind, ver, snap, draft, mid, status, mode, winR string
		geoRaw, linesRaw, stripsRaw                          []byte
		balExact, stakeExact, winExact, payScale             string
	)
	err := s.pool.QueryRow(ctx, `
SELECT id, kind, model_version_id, snapshot_id, draft_id, draft_revision, model_id, definition_hash,
       status, geometry_json, mode, payout_scale, round_count, biggest_win_round_id, created_at, updated_at,
       lines_json, strips_json, balance_exact, stake_exact, biggest_win_exact
FROM game_sessions WHERE id=$1`, string(id),
	).Scan(&sid, &kind, &ver, &snap, &draft, &sess.DraftRevision, &mid, &sess.DefinitionHash,
		&status, &geoRaw, &mode, &payScale, &sess.RoundCount, &winR, &sess.CreatedAt, &sess.UpdatedAt,
		&linesRaw, &stripsRaw, &balExact, &stakeExact, &winExact)
	if errors.Is(err, pgx.ErrNoRows) {
		return emulator.SessionBundle{}, domem.ErrNotFound
	}
	if err != nil {
		return emulator.SessionBundle{}, err
	}
	sess.ID = domem.SessionID(sid)
	sess.Kind = domem.SessionKind(kind)
	sess.ModelVersionID = authoring.VersionID(ver)
	sess.SnapshotID = authoring.SnapshotID(snap)
	sess.DraftID = authoring.DraftID(draft)
	sess.ModelID = authoring.ModelID(mid)
	sess.Status = domem.SessionStatus(status)
	sess.Mode = mathcore.EvalMode(mode)
	sess.BiggestWinRoundID = domem.RoundID(winR)
	if err := json.Unmarshal(geoRaw, &sess.Geometry); err != nil {
		return emulator.SessionBundle{}, err
	}
	if err := json.Unmarshal(linesRaw, &sess.Lines); err != nil {
		return emulator.SessionBundle{}, err
	}
	var strips [3][]string
	if err := json.Unmarshal(stripsRaw, &strips); err != nil {
		return emulator.SessionBundle{}, err
	}
	for i := 0; i < 3; i++ {
		sess.Strips[i] = make([]mathcore.Symbol, len(strips[i]))
		for j, sym := range strips[i] {
			sess.Strips[i][j] = mathcore.Symbol(sym)
		}
	}
	sess.Balance, err = mathcore.ParseRat(balExact)
	if err != nil {
		return emulator.SessionBundle{}, err
	}
	sess.StakePerSpin, err = mathcore.ParseRat(stakeExact)
	if err != nil {
		return emulator.SessionBundle{}, err
	}
	sess.BiggestWin, err = mathcore.ParseRat(winExact)
	if err != nil {
		return emulator.SessionBundle{}, err
	}
	sess.PayoutScale, err = mathcore.ParseRat(payScale)
	if err != nil {
		return emulator.SessionBundle{}, err
	}

	ledgerRows, err := s.pool.Query(ctx, `
SELECT id, session_id, entry_type, amount, round_id, created_at
FROM vc_ledger_entries WHERE session_id=$1 ORDER BY created_at, id`, string(id))
	if err != nil {
		return emulator.SessionBundle{}, err
	}
	defer ledgerRows.Close()
	ledger := make([]domem.LedgerEntry, 0)
	for ledgerRows.Next() {
		var e domem.LedgerEntry
		var eid, esid, etype, rid string
		if err := ledgerRows.Scan(&eid, &esid, &etype, &e.Amount, &rid, &e.CreatedAt); err != nil {
			return emulator.SessionBundle{}, err
		}
		e.ID = domem.LedgerEntryID(eid)
		e.SessionID = domem.SessionID(esid)
		e.Type = domem.LedgerEntryType(etype)
		e.RoundID = domem.RoundID(rid)
		ledger = append(ledger, e)
	}
	if err := ledgerRows.Err(); err != nil {
		return emulator.SessionBundle{}, err
	}

	roundRows, err := s.pool.Query(ctx, `
SELECT outcome_json FROM game_rounds WHERE session_id=$1 ORDER BY round_index`, string(id))
	if err != nil {
		return emulator.SessionBundle{}, err
	}
	defer roundRows.Close()
	rounds := make([]domem.RoundView, 0)
	for roundRows.Next() {
		var raw []byte
		if err := roundRows.Scan(&raw); err != nil {
			return emulator.SessionBundle{}, err
		}
		var r domem.RoundView
		if err := json.Unmarshal(raw, &r); err != nil {
			return emulator.SessionBundle{}, err
		}
		rounds = append(rounds, r)
	}
	if err := roundRows.Err(); err != nil {
		return emulator.SessionBundle{}, err
	}
	return emulator.SessionBundle{Session: sess, Ledger: ledger, Rounds: rounds}, nil
}

func (s *EmulatorStore) ListSessionIDs() ([]domem.SessionID, error) {
	ctx, cancel := context.WithTimeout(context.Background(), 8*time.Second)
	defer cancel()
	rows, err := s.pool.Query(ctx, `SELECT id FROM game_sessions ORDER BY created_at`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := make([]domem.SessionID, 0)
	for rows.Next() {
		var id string
		if err := rows.Scan(&id); err != nil {
			return nil, err
		}
		out = append(out, domem.SessionID(id))
	}
	return out, rows.Err()
}
