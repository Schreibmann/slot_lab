package memory

import (
	"sync"

	"slotlab/internal/domain/authoring"
	"slotlab/internal/ports"
)

type AuthoringStore struct {
	mu           sync.Mutex
	models       map[authoring.ModelID]authoring.MathModel
	drafts       map[authoring.DraftID]authoring.Draft
	snapshots    map[authoring.SnapshotID]authoring.Snapshot
	validations  map[authoring.ValidationID]authoring.ValidationReport
	versions     map[authoring.VersionID]authoring.ModelVersion
	publications map[authoring.PublicationID]authoring.Publication
	analyses     map[authoring.AnalysisReportID]authoring.AnalysisReport
}

func NewAuthoringStore() *AuthoringStore {
	return &AuthoringStore{
		models:       make(map[authoring.ModelID]authoring.MathModel),
		drafts:       make(map[authoring.DraftID]authoring.Draft),
		snapshots:    make(map[authoring.SnapshotID]authoring.Snapshot),
		validations:  make(map[authoring.ValidationID]authoring.ValidationReport),
		versions:     make(map[authoring.VersionID]authoring.ModelVersion),
		publications: make(map[authoring.PublicationID]authoring.Publication),
		analyses:     make(map[authoring.AnalysisReportID]authoring.AnalysisReport),
	}
}

var _ ports.AuthoringStore = (*AuthoringStore)(nil)

func (s *AuthoringStore) CreateModel(m authoring.MathModel) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if _, ok := s.models[m.ID]; ok {
		return authoring.ErrInvariant
	}
	s.models[m.ID] = m
	return nil
}

func (s *AuthoringStore) GetModel(id authoring.ModelID) (authoring.MathModel, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	m, ok := s.models[id]
	if !ok {
		return authoring.MathModel{}, authoring.ErrNotFound
	}
	return m, nil
}

func (s *AuthoringStore) ListModels() ([]authoring.MathModel, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	out := make([]authoring.MathModel, 0, len(s.models))
	for _, m := range s.models {
		out = append(out, m)
	}
	return out, nil
}

func (s *AuthoringStore) CreateDraft(d authoring.Draft) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if _, ok := s.drafts[d.ID]; ok {
		return authoring.ErrInvariant
	}
	s.drafts[d.ID] = cloneDraft(d)
	return nil
}

func (s *AuthoringStore) GetDraft(id authoring.DraftID) (authoring.Draft, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	d, ok := s.drafts[id]
	if !ok {
		return authoring.Draft{}, authoring.ErrNotFound
	}
	return cloneDraft(d), nil
}

func cloneDraft(d authoring.Draft) authoring.Draft {
	d.Definition = append([]byte(nil), d.Definition...)
	d.GraphDocument = append([]byte(nil), d.GraphDocument...)
	return d
}

func (s *AuthoringStore) UpdateDraft(d authoring.Draft, expectedRevision int64) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	cur, ok := s.drafts[d.ID]
	if !ok {
		return authoring.ErrNotFound
	}
	if cur.Revision != expectedRevision {
		return authoring.ErrRevisionConflict
	}
	s.drafts[d.ID] = cloneDraft(d)
	return nil
}

func (s *AuthoringStore) ListDraftsByModel(modelID authoring.ModelID) ([]authoring.Draft, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	out := make([]authoring.Draft, 0)
	for _, d := range s.drafts {
		if d.ModelID == modelID {
			out = append(out, cloneDraft(d))
		}
	}
	return out, nil
}

func (s *AuthoringStore) CreateSnapshot(snap authoring.Snapshot) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if _, ok := s.snapshots[snap.ID]; ok {
		return authoring.ErrInvariant
	}
	s.snapshots[snap.ID] = snap
	return nil
}

func (s *AuthoringStore) GetSnapshot(id authoring.SnapshotID) (authoring.Snapshot, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	snap, ok := s.snapshots[id]
	if !ok {
		return authoring.Snapshot{}, authoring.ErrNotFound
	}
	return snap, nil
}

func (s *AuthoringStore) ListSnapshotsByDraft(draftID authoring.DraftID) ([]authoring.Snapshot, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	out := make([]authoring.Snapshot, 0)
	for _, snap := range s.snapshots {
		if snap.DraftID == draftID {
			out = append(out, snap)
		}
	}
	return out, nil
}

func (s *AuthoringStore) CreateValidation(v authoring.ValidationReport) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if _, ok := s.validations[v.ID]; ok {
		return authoring.ErrInvariant
	}
	s.validations[v.ID] = v
	return nil
}

func (s *AuthoringStore) GetValidation(id authoring.ValidationID) (authoring.ValidationReport, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	v, ok := s.validations[id]
	if !ok {
		return authoring.ValidationReport{}, authoring.ErrNotFound
	}
	return v, nil
}

func (s *AuthoringStore) ListValidationsBySnapshot(snapshotID authoring.SnapshotID) ([]authoring.ValidationReport, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	out := make([]authoring.ValidationReport, 0)
	for _, v := range s.validations {
		if v.SnapshotID == snapshotID {
			out = append(out, v)
		}
	}
	return out, nil
}

func (s *AuthoringStore) CreateVersion(v authoring.ModelVersion) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if _, ok := s.versions[v.ID]; ok {
		return authoring.ErrInvariant
	}
	s.versions[v.ID] = v
	return nil
}

func (s *AuthoringStore) GetVersion(id authoring.VersionID) (authoring.ModelVersion, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	v, ok := s.versions[id]
	if !ok {
		return authoring.ModelVersion{}, authoring.ErrNotFound
	}
	return v, nil
}

func (s *AuthoringStore) ListVersionsByModel(modelID authoring.ModelID) ([]authoring.ModelVersion, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	out := make([]authoring.ModelVersion, 0)
	for _, v := range s.versions {
		if v.ModelID == modelID {
			out = append(out, v)
		}
	}
	return out, nil
}

func (s *AuthoringStore) CreatePublication(p authoring.Publication) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if _, ok := s.publications[p.ID]; ok {
		return authoring.ErrInvariant
	}
	s.publications[p.ID] = p
	return nil
}

func (s *AuthoringStore) GetPublication(id authoring.PublicationID) (authoring.Publication, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	p, ok := s.publications[id]
	if !ok {
		return authoring.Publication{}, authoring.ErrNotFound
	}
	return p, nil
}

func (s *AuthoringStore) UpdatePublication(p authoring.Publication) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if _, ok := s.publications[p.ID]; !ok {
		return authoring.ErrNotFound
	}
	s.publications[p.ID] = p
	return nil
}

func (s *AuthoringStore) ListPublications() ([]authoring.Publication, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	out := make([]authoring.Publication, 0, len(s.publications))
	for _, p := range s.publications {
		out = append(out, p)
	}
	return out, nil
}

func (s *AuthoringStore) CreateAnalysisReport(r authoring.AnalysisReport) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if _, ok := s.analyses[r.ID]; ok {
		return authoring.ErrInvariant
	}
	s.analyses[r.ID] = r
	return nil
}

func (s *AuthoringStore) GetAnalysisReport(id authoring.AnalysisReportID) (authoring.AnalysisReport, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	r, ok := s.analyses[id]
	if !ok {
		return authoring.AnalysisReport{}, authoring.ErrNotFound
	}
	return r, nil
}

func (s *AuthoringStore) ListAnalysisReportsBySnapshot(snapshotID authoring.SnapshotID) ([]authoring.AnalysisReport, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	out := make([]authoring.AnalysisReport, 0)
	for _, r := range s.analyses {
		if r.SnapshotID == snapshotID {
			out = append(out, r)
		}
	}
	return out, nil
}
