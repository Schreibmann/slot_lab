package authoring

import (
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"time"

	"slotlab/internal/domain/authoring"
	"slotlab/internal/mathcore"
	"slotlab/internal/ports"
)

type Service struct {
	store       ports.AuthoringStore
	engineBuild string
	now         func() time.Time
	newID       func() string
}

func NewService(store ports.AuthoringStore) *Service {
	return &Service{
		store:       store,
		engineBuild: mathcore.EngineBuild,
		now:         time.Now,
		newID:       newRandomID,
	}
}

func newRandomID() string {
	var b [16]byte
	_, _ = rand.Read(b[:])
	return hex.EncodeToString(b[:])
}

func (s *Service) CreateModel(name string) (authoring.MathModel, authoring.Draft, error) {
	return s.createModelWithDefinition(name, []byte(`{}`), "")
}

// CreateModelFromTemplate creates a model whose initial draft copies an immutable template definition.
func (s *Service) CreateModelFromTemplate(name string, templateID string, definition []byte) (authoring.MathModel, authoring.Draft, error) {
	if templateID == "" || len(definition) == 0 || !json.Valid(definition) {
		return authoring.MathModel{}, authoring.Draft{}, authoring.ErrInvariant
	}
	return s.createModelWithDefinition(name, definition, "template:"+templateID)
}

func (s *Service) createModelWithDefinition(name string, definition []byte, sourceRef string) (authoring.MathModel, authoring.Draft, error) {
	if name == "" {
		return authoring.MathModel{}, authoring.Draft{}, authoring.ErrInvariant
	}
	now := s.now().UTC()
	model := authoring.MathModel{
		ID:        authoring.ModelID(s.newID()),
		Name:      name,
		CreatedAt: now,
	}
	draft := authoring.Draft{
		ID:         authoring.DraftID(s.newID()),
		ModelID:    model.ID,
		Name:       name + " draft",
		Revision:   1,
		Definition: append([]byte(nil), definition...),
		SourceRef:  sourceRef,
		UpdatedAt:  now,
	}
	if err := s.store.CreateModel(model); err != nil {
		return authoring.MathModel{}, authoring.Draft{}, err
	}
	if err := s.store.CreateDraft(draft); err != nil {
		return authoring.MathModel{}, authoring.Draft{}, err
	}
	return model, draft, nil
}

func (s *Service) SaveDraft(draftID authoring.DraftID, expectedRevision int64, definition []byte, name string) (authoring.Draft, error) {
	cur, err := s.store.GetDraft(draftID)
	if err != nil {
		return authoring.Draft{}, err
	}
	if expectedRevision != cur.Revision {
		return authoring.Draft{}, authoring.ErrRevisionConflict
	}
	if !json.Valid(definition) {
		return authoring.Draft{}, authoring.ErrInvariant
	}
	next := cur
	next.Revision = cur.Revision + 1
	next.Definition = append([]byte(nil), definition...)
	if name != "" {
		next.Name = name
	}
	next.UpdatedAt = s.now().UTC()
	if err := s.store.UpdateDraft(next, expectedRevision); err != nil {
		return authoring.Draft{}, err
	}
	return next, nil
}

func (s *Service) CreateSnapshot(draftID authoring.DraftID) (authoring.Snapshot, error) {
	draft, err := s.store.GetDraft(draftID)
	if err != nil {
		return authoring.Snapshot{}, err
	}
	def := append([]byte(nil), draft.Definition...)
	snap := authoring.Snapshot{
		ID:          authoring.SnapshotID(s.newID()),
		DraftID:     draft.ID,
		ModelID:     draft.ModelID,
		Revision:    draft.Revision,
		Definition:  def,
		ContentHash: authoring.CanonicalHash(def),
		CreatedAt:   s.now().UTC(),
	}
	if err := s.store.CreateSnapshot(snap); err != nil {
		return authoring.Snapshot{}, err
	}
	return snap, nil
}

func (s *Service) ValidateSnapshot(snapshotID authoring.SnapshotID) (authoring.ValidationReport, error) {
	snap, err := s.store.GetSnapshot(snapshotID)
	if err != nil {
		return authoring.ValidationReport{}, err
	}
	msgs, status := validateDefinition(snap.Definition)
	report := authoring.ValidationReport{
		ID:          authoring.ValidationID(s.newID()),
		SnapshotID:  snap.ID,
		ContentHash: snap.ContentHash,
		Status:      status,
		Messages:    msgs,
		EngineBuild: s.engineBuild,
		CreatedAt:   s.now().UTC(),
	}
	if err := s.store.CreateValidation(report); err != nil {
		return authoring.ValidationReport{}, err
	}
	return report, nil
}

func validateDefinition(definition []byte) ([]string, authoring.ValidationStatus) {
	var msgs []string
	if len(definition) == 0 || !json.Valid(definition) {
		return []string{"definition must be valid JSON"}, authoring.ValidationFailed
	}
	def, err := DecodeModelDefinition(definition)
	if err != nil {
		return []string{err.Error()}, authoring.ValidationFailed
	}
	if err := def.Validate(); err != nil {
		msgs = append(msgs, err.Error())
		return msgs, authoring.ValidationFailed
	}
	return []string{"ok"}, authoring.ValidationPassed
}

func (s *Service) CreateVersion(snapshotID authoring.SnapshotID, validationID authoring.ValidationID, label string) (authoring.ModelVersion, error) {
	snap, err := s.store.GetSnapshot(snapshotID)
	if err != nil {
		return authoring.ModelVersion{}, err
	}
	report, err := s.store.GetValidation(validationID)
	if err != nil {
		return authoring.ModelVersion{}, err
	}
	if report.SnapshotID != snap.ID || report.ContentHash != snap.ContentHash {
		return authoring.ModelVersion{}, authoring.ErrStaleValidation
	}
	if report.Status != authoring.ValidationPassed {
		return authoring.ModelVersion{}, authoring.ErrValidationFailed
	}
	ver := authoring.ModelVersion{
		ID:          authoring.VersionID(s.newID()),
		ModelID:     snap.ModelID,
		SnapshotID:  snap.ID,
		ContentHash: snap.ContentHash,
		Label:       label,
		CreatedAt:   s.now().UTC(),
	}
	if err := s.store.CreateVersion(ver); err != nil {
		return authoring.ModelVersion{}, err
	}
	return ver, nil
}

func (s *Service) Publish(versionID authoring.VersionID) (authoring.Publication, error) {
	ver, err := s.store.GetVersion(versionID)
	if err != nil {
		return authoring.Publication{}, err
	}
	now := s.now().UTC()
	pub := authoring.Publication{
		ID:        authoring.PublicationID(s.newID()),
		VersionID: ver.ID,
		ModelID:   ver.ModelID,
		Status:    authoring.PublicationActive,
		CreatedAt: now,
		UpdatedAt: now,
	}
	if err := s.store.CreatePublication(pub); err != nil {
		return authoring.Publication{}, err
	}
	return pub, nil
}

func (s *Service) Withdraw(publicationID authoring.PublicationID) (authoring.Publication, error) {
	pub, err := s.store.GetPublication(publicationID)
	if err != nil {
		return authoring.Publication{}, err
	}
	if pub.Status != authoring.PublicationActive {
		return authoring.Publication{}, authoring.ErrInvalidTransition
	}
	pub.Status = authoring.PublicationWithdrawn
	pub.UpdatedAt = s.now().UTC()
	if err := s.store.UpdatePublication(pub); err != nil {
		return authoring.Publication{}, err
	}
	return pub, nil
}

func (s *Service) CloneDraft(sourceDraftID authoring.DraftID) (authoring.Draft, error) {
	src, err := s.store.GetDraft(sourceDraftID)
	if err != nil {
		return authoring.Draft{}, err
	}
	now := s.now().UTC()
	clone := authoring.Draft{
		ID:         authoring.DraftID(s.newID()),
		ModelID:    src.ModelID,
		Name:       src.Name + " copy",
		Revision:   1,
		Definition: append([]byte(nil), src.Definition...),
		SourceRef:  fmt.Sprintf("draft:%s@%d", src.ID, src.Revision),
		UpdatedAt:  now,
	}
	if err := s.store.CreateDraft(clone); err != nil {
		return authoring.Draft{}, err
	}
	return clone, nil
}

func (s *Service) GetModel(id authoring.ModelID) (authoring.MathModel, error) {
	return s.store.GetModel(id)
}

func (s *Service) ListModels() ([]authoring.MathModel, error) {
	return s.store.ListModels()
}

func (s *Service) GetDraft(id authoring.DraftID) (authoring.Draft, error) {
	return s.store.GetDraft(id)
}

func (s *Service) ListDraftsByModel(modelID authoring.ModelID) ([]authoring.Draft, error) {
	return s.store.ListDraftsByModel(modelID)
}

func (s *Service) GetSnapshot(id authoring.SnapshotID) (authoring.Snapshot, error) {
	return s.store.GetSnapshot(id)
}

func (s *Service) ListSnapshotsByDraft(draftID authoring.DraftID) ([]authoring.Snapshot, error) {
	return s.store.ListSnapshotsByDraft(draftID)
}

func (s *Service) GetValidation(id authoring.ValidationID) (authoring.ValidationReport, error) {
	return s.store.GetValidation(id)
}

func (s *Service) ListValidationsBySnapshot(snapshotID authoring.SnapshotID) ([]authoring.ValidationReport, error) {
	return s.store.ListValidationsBySnapshot(snapshotID)
}

func (s *Service) LatestValidation(snapshotID authoring.SnapshotID) (authoring.ValidationReport, error) {
	items, err := s.store.ListValidationsBySnapshot(snapshotID)
	if err != nil {
		return authoring.ValidationReport{}, err
	}
	if len(items) == 0 {
		return authoring.ValidationReport{}, authoring.ErrNotFound
	}
	latest := items[0]
	for _, v := range items[1:] {
		if v.CreatedAt.After(latest.CreatedAt) {
			latest = v
		}
	}
	return latest, nil
}

func (s *Service) GetVersion(id authoring.VersionID) (authoring.ModelVersion, error) {
	return s.store.GetVersion(id)
}

func (s *Service) ListVersionsByModel(modelID authoring.ModelID) ([]authoring.ModelVersion, error) {
	return s.store.ListVersionsByModel(modelID)
}

func (s *Service) GetPublication(id authoring.PublicationID) (authoring.Publication, error) {
	return s.store.GetPublication(id)
}

func (s *Service) ListPublications() ([]authoring.Publication, error) {
	return s.store.ListPublications()
}

// ResolvedSnapshot is a validated unpublished snapshot ready for PREVIEW sessions.
type ResolvedSnapshot struct {
	Snapshot   authoring.Snapshot
	Validation authoring.ValidationReport
	Definition mathcore.ModelDefinition
	Label      string
}

func (s *Service) ResolveValidatedSnapshot(snapshotID authoring.SnapshotID) (ResolvedSnapshot, error) {
	snap, err := s.store.GetSnapshot(snapshotID)
	if err != nil {
		return ResolvedSnapshot{}, err
	}
	report, err := s.LatestValidation(snapshotID)
	if err != nil {
		return ResolvedSnapshot{}, authoring.ErrValidationFailed
	}
	if report.Status != authoring.ValidationPassed || report.ContentHash != snap.ContentHash {
		return ResolvedSnapshot{}, authoring.ErrValidationFailed
	}
	def, err := DecodeModelDefinition(snap.Definition)
	if err != nil {
		return ResolvedSnapshot{}, authoring.ErrValidationFailed
	}
	if err := def.Validate(); err != nil {
		return ResolvedSnapshot{}, authoring.ErrValidationFailed
	}
	label := fmt.Sprintf("PREVIEW · snapshot %s rev %d", snap.ID, snap.Revision)
	if draft, err := s.store.GetDraft(snap.DraftID); err == nil && draft.Name != "" {
		label = "PREVIEW · " + draft.Name
	}
	return ResolvedSnapshot{
		Snapshot:   snap,
		Validation: report,
		Definition: def,
		Label:      label,
	}, nil
}
