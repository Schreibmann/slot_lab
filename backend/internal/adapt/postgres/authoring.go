package postgres

import (
	"context"
	"encoding/json"
	"errors"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"

	"slotlab/internal/domain/authoring"
	"slotlab/internal/ports"
)

// AuthoringStore is a PostgreSQL implementation of ports.AuthoringStore.
type AuthoringStore struct {
	pool *pgxpool.Pool
}

func NewAuthoringStore(pool *pgxpool.Pool) *AuthoringStore {
	return &AuthoringStore{pool: pool}
}

var _ ports.AuthoringStore = (*AuthoringStore)(nil)

func (s *AuthoringStore) ctx() (context.Context, context.CancelFunc) {
	return context.WithTimeout(context.Background(), 8*time.Second)
}

func (s *AuthoringStore) CreateModel(m authoring.MathModel) error {
	ctx, cancel := s.ctx()
	defer cancel()
	_, err := s.pool.Exec(ctx,
		`INSERT INTO math_models(id, name, created_at) VALUES ($1,$2,$3)`,
		string(m.ID), m.Name, m.CreatedAt.UTC())
	return mapUnique(err)
}

func (s *AuthoringStore) GetModel(id authoring.ModelID) (authoring.MathModel, error) {
	ctx, cancel := s.ctx()
	defer cancel()
	var m authoring.MathModel
	var sid string
	err := s.pool.QueryRow(ctx,
		`SELECT id, name, created_at FROM math_models WHERE id=$1`, string(id),
	).Scan(&sid, &m.Name, &m.CreatedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return authoring.MathModel{}, authoring.ErrNotFound
	}
	if err != nil {
		return authoring.MathModel{}, err
	}
	m.ID = authoring.ModelID(sid)
	return m, nil
}

func (s *AuthoringStore) ListModels() ([]authoring.MathModel, error) {
	ctx, cancel := s.ctx()
	defer cancel()
	rows, err := s.pool.Query(ctx, `SELECT id, name, created_at FROM math_models ORDER BY created_at`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := make([]authoring.MathModel, 0)
	for rows.Next() {
		var m authoring.MathModel
		var sid string
		if err := rows.Scan(&sid, &m.Name, &m.CreatedAt); err != nil {
			return nil, err
		}
		m.ID = authoring.ModelID(sid)
		out = append(out, m)
	}
	return out, rows.Err()
}

func (s *AuthoringStore) CreateDraft(d authoring.Draft) error {
	ctx, cancel := s.ctx()
	defer cancel()
	_, err := s.pool.Exec(ctx, `
INSERT INTO drafts(id, model_id, name, revision, definition, graph_document, source_ref, updated_at)
VALUES ($1,$2,$3,$4,$5::jsonb,$6::jsonb,$7,$8)`,
		string(d.ID), string(d.ModelID), d.Name, d.Revision, string(d.Definition), nullableJSON(d.GraphDocument), d.SourceRef, d.UpdatedAt.UTC())
	return mapUnique(err)
}

func (s *AuthoringStore) GetDraft(id authoring.DraftID) (authoring.Draft, error) {
	ctx, cancel := s.ctx()
	defer cancel()
	var d authoring.Draft
	var sid, mid string
	var def, graph []byte
	err := s.pool.QueryRow(ctx, `
SELECT id, model_id, name, revision, definition, graph_document, source_ref, updated_at
FROM drafts WHERE id=$1`, string(id),
	).Scan(&sid, &mid, &d.Name, &d.Revision, &def, &graph, &d.SourceRef, &d.UpdatedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return authoring.Draft{}, authoring.ErrNotFound
	}
	if err != nil {
		return authoring.Draft{}, err
	}
	d.ID = authoring.DraftID(sid)
	d.ModelID = authoring.ModelID(mid)
	d.Definition = def
	d.GraphDocument = graph
	return d, nil
}

func (s *AuthoringStore) UpdateDraft(d authoring.Draft, expectedRevision int64) error {
	ctx, cancel := s.ctx()
	defer cancel()
	tag, err := s.pool.Exec(ctx, `
UPDATE drafts SET name=$1, revision=$2, definition=$3::jsonb, graph_document=$4::jsonb, source_ref=$5, updated_at=$6
WHERE id=$7 AND revision=$8`,
		d.Name, d.Revision, string(d.Definition), nullableJSON(d.GraphDocument), d.SourceRef, d.UpdatedAt.UTC(), string(d.ID), expectedRevision)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		_, gerr := s.GetDraft(d.ID)
		if errors.Is(gerr, authoring.ErrNotFound) {
			return authoring.ErrNotFound
		}
		return authoring.ErrRevisionConflict
	}
	return nil
}

func (s *AuthoringStore) ListDraftsByModel(modelID authoring.ModelID) ([]authoring.Draft, error) {
	ctx, cancel := s.ctx()
	defer cancel()
	rows, err := s.pool.Query(ctx, `
SELECT id, model_id, name, revision, definition, graph_document, source_ref, updated_at
FROM drafts WHERE model_id=$1 ORDER BY updated_at`, string(modelID))
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	return scanDrafts(rows)
}

func (s *AuthoringStore) CreateSnapshot(snap authoring.Snapshot) error {
	ctx, cancel := s.ctx()
	defer cancel()
	_, err := s.pool.Exec(ctx, `
INSERT INTO snapshots(id, draft_id, model_id, revision, definition, content_hash, created_at)
VALUES ($1,$2,$3,$4,$5::jsonb,$6,$7)`,
		string(snap.ID), string(snap.DraftID), string(snap.ModelID), snap.Revision,
		string(snap.Definition), snap.ContentHash, snap.CreatedAt.UTC())
	return mapUnique(err)
}

func (s *AuthoringStore) GetSnapshot(id authoring.SnapshotID) (authoring.Snapshot, error) {
	ctx, cancel := s.ctx()
	defer cancel()
	var snap authoring.Snapshot
	var sid, did, mid string
	var def []byte
	err := s.pool.QueryRow(ctx, `
SELECT id, draft_id, model_id, revision, definition, content_hash, created_at
FROM snapshots WHERE id=$1`, string(id),
	).Scan(&sid, &did, &mid, &snap.Revision, &def, &snap.ContentHash, &snap.CreatedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return authoring.Snapshot{}, authoring.ErrNotFound
	}
	if err != nil {
		return authoring.Snapshot{}, err
	}
	snap.ID = authoring.SnapshotID(sid)
	snap.DraftID = authoring.DraftID(did)
	snap.ModelID = authoring.ModelID(mid)
	snap.Definition = def
	return snap, nil
}

func (s *AuthoringStore) ListSnapshotsByDraft(draftID authoring.DraftID) ([]authoring.Snapshot, error) {
	ctx, cancel := s.ctx()
	defer cancel()
	rows, err := s.pool.Query(ctx, `
SELECT id, draft_id, model_id, revision, definition, content_hash, created_at
FROM snapshots WHERE draft_id=$1 ORDER BY created_at`, string(draftID))
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := make([]authoring.Snapshot, 0)
	for rows.Next() {
		var snap authoring.Snapshot
		var sid, did, mid string
		var def []byte
		if err := rows.Scan(&sid, &did, &mid, &snap.Revision, &def, &snap.ContentHash, &snap.CreatedAt); err != nil {
			return nil, err
		}
		snap.ID = authoring.SnapshotID(sid)
		snap.DraftID = authoring.DraftID(did)
		snap.ModelID = authoring.ModelID(mid)
		snap.Definition = def
		out = append(out, snap)
	}
	return out, rows.Err()
}

func (s *AuthoringStore) CreateValidation(v authoring.ValidationReport) error {
	ctx, cancel := s.ctx()
	defer cancel()
	msgs, err := json.Marshal(v.Messages)
	if err != nil {
		return err
	}
	_, err = s.pool.Exec(ctx, `
INSERT INTO validation_reports(id, snapshot_id, content_hash, status, messages, engine_build, created_at)
VALUES ($1,$2,$3,$4,$5::jsonb,$6,$7)`,
		string(v.ID), string(v.SnapshotID), v.ContentHash, string(v.Status), string(msgs), v.EngineBuild, v.CreatedAt.UTC())
	return mapUnique(err)
}

func (s *AuthoringStore) GetValidation(id authoring.ValidationID) (authoring.ValidationReport, error) {
	ctx, cancel := s.ctx()
	defer cancel()
	var v authoring.ValidationReport
	var sid, snapID, status string
	var msgs []byte
	err := s.pool.QueryRow(ctx, `
SELECT id, snapshot_id, content_hash, status, messages, engine_build, created_at
FROM validation_reports WHERE id=$1`, string(id),
	).Scan(&sid, &snapID, &v.ContentHash, &status, &msgs, &v.EngineBuild, &v.CreatedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return authoring.ValidationReport{}, authoring.ErrNotFound
	}
	if err != nil {
		return authoring.ValidationReport{}, err
	}
	v.ID = authoring.ValidationID(sid)
	v.SnapshotID = authoring.SnapshotID(snapID)
	v.Status = authoring.ValidationStatus(status)
	if err := json.Unmarshal(msgs, &v.Messages); err != nil {
		return authoring.ValidationReport{}, err
	}
	return v, nil
}

func (s *AuthoringStore) ListValidationsBySnapshot(snapshotID authoring.SnapshotID) ([]authoring.ValidationReport, error) {
	ctx, cancel := s.ctx()
	defer cancel()
	rows, err := s.pool.Query(ctx, `
SELECT id, snapshot_id, content_hash, status, messages, engine_build, created_at
FROM validation_reports WHERE snapshot_id=$1 ORDER BY created_at`, string(snapshotID))
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := make([]authoring.ValidationReport, 0)
	for rows.Next() {
		var v authoring.ValidationReport
		var sid, snapID, status string
		var msgs []byte
		if err := rows.Scan(&sid, &snapID, &v.ContentHash, &status, &msgs, &v.EngineBuild, &v.CreatedAt); err != nil {
			return nil, err
		}
		v.ID = authoring.ValidationID(sid)
		v.SnapshotID = authoring.SnapshotID(snapID)
		v.Status = authoring.ValidationStatus(status)
		if err := json.Unmarshal(msgs, &v.Messages); err != nil {
			return nil, err
		}
		out = append(out, v)
	}
	return out, rows.Err()
}

func (s *AuthoringStore) CreateVersion(v authoring.ModelVersion) error {
	ctx, cancel := s.ctx()
	defer cancel()
	_, err := s.pool.Exec(ctx, `
INSERT INTO model_versions(id, model_id, snapshot_id, content_hash, label, created_at)
VALUES ($1,$2,$3,$4,$5,$6)`,
		string(v.ID), string(v.ModelID), string(v.SnapshotID), v.ContentHash, v.Label, v.CreatedAt.UTC())
	return mapUnique(err)
}

func (s *AuthoringStore) GetVersion(id authoring.VersionID) (authoring.ModelVersion, error) {
	ctx, cancel := s.ctx()
	defer cancel()
	var v authoring.ModelVersion
	var sid, mid, snapID string
	err := s.pool.QueryRow(ctx, `
SELECT id, model_id, snapshot_id, content_hash, label, created_at
FROM model_versions WHERE id=$1`, string(id),
	).Scan(&sid, &mid, &snapID, &v.ContentHash, &v.Label, &v.CreatedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return authoring.ModelVersion{}, authoring.ErrNotFound
	}
	if err != nil {
		return authoring.ModelVersion{}, err
	}
	v.ID = authoring.VersionID(sid)
	v.ModelID = authoring.ModelID(mid)
	v.SnapshotID = authoring.SnapshotID(snapID)
	return v, nil
}

func (s *AuthoringStore) ListVersionsByModel(modelID authoring.ModelID) ([]authoring.ModelVersion, error) {
	ctx, cancel := s.ctx()
	defer cancel()
	rows, err := s.pool.Query(ctx, `
SELECT id, model_id, snapshot_id, content_hash, label, created_at
FROM model_versions WHERE model_id=$1 ORDER BY created_at`, string(modelID))
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := make([]authoring.ModelVersion, 0)
	for rows.Next() {
		var v authoring.ModelVersion
		var sid, mid, snapID string
		if err := rows.Scan(&sid, &mid, &snapID, &v.ContentHash, &v.Label, &v.CreatedAt); err != nil {
			return nil, err
		}
		v.ID = authoring.VersionID(sid)
		v.ModelID = authoring.ModelID(mid)
		v.SnapshotID = authoring.SnapshotID(snapID)
		out = append(out, v)
	}
	return out, rows.Err()
}

func (s *AuthoringStore) CreatePublication(p authoring.Publication) error {
	ctx, cancel := s.ctx()
	defer cancel()
	_, err := s.pool.Exec(ctx, `
INSERT INTO publications(id, version_id, model_id, status, created_at, updated_at)
VALUES ($1,$2,$3,$4,$5,$6)`,
		string(p.ID), string(p.VersionID), string(p.ModelID), string(p.Status), p.CreatedAt.UTC(), p.UpdatedAt.UTC())
	return mapUnique(err)
}

func (s *AuthoringStore) GetPublication(id authoring.PublicationID) (authoring.Publication, error) {
	ctx, cancel := s.ctx()
	defer cancel()
	var p authoring.Publication
	var sid, vid, mid, status string
	err := s.pool.QueryRow(ctx, `
SELECT id, version_id, model_id, status, created_at, updated_at
FROM publications WHERE id=$1`, string(id),
	).Scan(&sid, &vid, &mid, &status, &p.CreatedAt, &p.UpdatedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return authoring.Publication{}, authoring.ErrNotFound
	}
	if err != nil {
		return authoring.Publication{}, err
	}
	p.ID = authoring.PublicationID(sid)
	p.VersionID = authoring.VersionID(vid)
	p.ModelID = authoring.ModelID(mid)
	p.Status = authoring.PublicationStatus(status)
	return p, nil
}

func (s *AuthoringStore) UpdatePublication(p authoring.Publication) error {
	ctx, cancel := s.ctx()
	defer cancel()
	tag, err := s.pool.Exec(ctx, `
UPDATE publications SET version_id=$1, model_id=$2, status=$3, updated_at=$4 WHERE id=$5`,
		string(p.VersionID), string(p.ModelID), string(p.Status), p.UpdatedAt.UTC(), string(p.ID))
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return authoring.ErrNotFound
	}
	return nil
}

func (s *AuthoringStore) ListPublications() ([]authoring.Publication, error) {
	ctx, cancel := s.ctx()
	defer cancel()
	rows, err := s.pool.Query(ctx, `
SELECT id, version_id, model_id, status, created_at, updated_at
FROM publications ORDER BY created_at`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := make([]authoring.Publication, 0)
	for rows.Next() {
		var p authoring.Publication
		var sid, vid, mid, status string
		if err := rows.Scan(&sid, &vid, &mid, &status, &p.CreatedAt, &p.UpdatedAt); err != nil {
			return nil, err
		}
		p.ID = authoring.PublicationID(sid)
		p.VersionID = authoring.VersionID(vid)
		p.ModelID = authoring.ModelID(mid)
		p.Status = authoring.PublicationStatus(status)
		out = append(out, p)
	}
	return out, rows.Err()
}

func (s *AuthoringStore) CreateAnalysisReport(r authoring.AnalysisReport) error {
	ctx, cancel := s.ctx()
	defer cancel()
	assumptions, err := json.Marshal(r.Assumptions)
	if err != nil {
		return err
	}
	metrics := r.MetricsJSON
	if len(metrics) == 0 {
		metrics = []byte("{}")
	}
	_, err = s.pool.Exec(ctx, `
INSERT INTO analysis_reports(
  id, snapshot_id, model_id, draft_id, content_hash, engine_build, algorithm,
  evidence_class, assumptions, metrics_json, created_at
) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10::jsonb,$11)`,
		string(r.ID), string(r.SnapshotID), string(r.ModelID), string(r.DraftID),
		r.ContentHash, r.EngineBuild, r.Algorithm, r.EvidenceClass,
		string(assumptions), string(metrics), r.CreatedAt.UTC())
	return mapUnique(err)
}

func (s *AuthoringStore) GetAnalysisReport(id authoring.AnalysisReportID) (authoring.AnalysisReport, error) {
	ctx, cancel := s.ctx()
	defer cancel()
	var r authoring.AnalysisReport
	var sid, snapID, mid, did string
	var assumptions, metrics []byte
	err := s.pool.QueryRow(ctx, `
SELECT id, snapshot_id, model_id, draft_id, content_hash, engine_build, algorithm,
       evidence_class, assumptions, metrics_json, created_at
FROM analysis_reports WHERE id=$1`, string(id),
	).Scan(&sid, &snapID, &mid, &did, &r.ContentHash, &r.EngineBuild, &r.Algorithm,
		&r.EvidenceClass, &assumptions, &metrics, &r.CreatedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return authoring.AnalysisReport{}, authoring.ErrNotFound
	}
	if err != nil {
		return authoring.AnalysisReport{}, err
	}
	r.ID = authoring.AnalysisReportID(sid)
	r.SnapshotID = authoring.SnapshotID(snapID)
	r.ModelID = authoring.ModelID(mid)
	r.DraftID = authoring.DraftID(did)
	r.MetricsJSON = metrics
	if err := json.Unmarshal(assumptions, &r.Assumptions); err != nil {
		return authoring.AnalysisReport{}, err
	}
	return r, nil
}

func (s *AuthoringStore) ListAnalysisReportsBySnapshot(snapshotID authoring.SnapshotID) ([]authoring.AnalysisReport, error) {
	ctx, cancel := s.ctx()
	defer cancel()
	rows, err := s.pool.Query(ctx, `
SELECT id, snapshot_id, model_id, draft_id, content_hash, engine_build, algorithm,
       evidence_class, assumptions, metrics_json, created_at
FROM analysis_reports WHERE snapshot_id=$1 ORDER BY created_at`, string(snapshotID))
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := make([]authoring.AnalysisReport, 0)
	for rows.Next() {
		var r authoring.AnalysisReport
		var sid, snapID, mid, did string
		var assumptions, metrics []byte
		if err := rows.Scan(&sid, &snapID, &mid, &did, &r.ContentHash, &r.EngineBuild, &r.Algorithm,
			&r.EvidenceClass, &assumptions, &metrics, &r.CreatedAt); err != nil {
			return nil, err
		}
		r.ID = authoring.AnalysisReportID(sid)
		r.SnapshotID = authoring.SnapshotID(snapID)
		r.ModelID = authoring.ModelID(mid)
		r.DraftID = authoring.DraftID(did)
		r.MetricsJSON = metrics
		if err := json.Unmarshal(assumptions, &r.Assumptions); err != nil {
			return nil, err
		}
		out = append(out, r)
	}
	return out, rows.Err()
}

func mapUnique(err error) error {
	if err == nil {
		return nil
	}
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) && pgErr.Code == "23505" {
		return authoring.ErrInvariant
	}
	if strings.Contains(err.Error(), "SQLSTATE 23505") || strings.Contains(err.Error(), "duplicate key") {
		return authoring.ErrInvariant
	}
	return err
}

type draftRows interface {
	Next() bool
	Scan(dest ...any) error
	Err() error
}

func nullableJSON(raw []byte) any {
	if len(raw) == 0 {
		return nil
	}
	return string(raw)
}

func scanDrafts(rows draftRows) ([]authoring.Draft, error) {
	out := make([]authoring.Draft, 0)
	for rows.Next() {
		var d authoring.Draft
		var sid, mid string
		var def, graph []byte
		if err := rows.Scan(&sid, &mid, &d.Name, &d.Revision, &def, &graph, &d.SourceRef, &d.UpdatedAt); err != nil {
			return nil, err
		}
		d.ID = authoring.DraftID(sid)
		d.ModelID = authoring.ModelID(mid)
		d.Definition = def
		d.GraphDocument = graph
		out = append(out, d)
	}
	return out, rows.Err()
}
