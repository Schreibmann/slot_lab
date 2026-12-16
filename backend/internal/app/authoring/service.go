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
	return s.SaveDraftWithGraph(draftID, expectedRevision, definition, name, nil, false)
}

const maxGraphDocumentBytes = 512_000

func (s *Service) SaveDraftWithGraph(
	draftID authoring.DraftID,
	expectedRevision int64,
	definition []byte,
	name string,
	graphDocument []byte,
	graphProvided bool,
) (authoring.Draft, error) {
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
	if graphProvided {
		if len(graphDocument) > maxGraphDocumentBytes {
			return authoring.Draft{}, authoring.ErrInvariant
		}
		if len(graphDocument) > 0 && !json.Valid(graphDocument) {
			return authoring.Draft{}, authoring.ErrInvariant
		}
		next.GraphDocument = append([]byte(nil), graphDocument...)
	} else {
		next.GraphDocument = append([]byte(nil), cur.GraphDocument...)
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
	return nil, authoring.ValidationPassed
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
		Definition:    append([]byte(nil), src.Definition...),
		GraphDocument: append([]byte(nil), src.GraphDocument...),
		SourceRef:     fmt.Sprintf("draft:%s@%d", src.ID, src.Revision),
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

type analysisMetricsPayload struct {
	Geometry            string             `json:"geometry"`
	Mode                string             `json:"mode"`
	ProfileID           string             `json:"profile_id"`
	StopSpace           int64              `json:"stop_space"`
	Q                   string             `json:"q"`
	S                   string             `json:"s"`
	F                   string             `json:"f"`
	RawRTP              string             `json:"raw_rtp"`
	TheoreticalRTP      string             `json:"theoretical_rtp_scaled"`
	StandardHitProb     string             `json:"standard_hit_prob"`
	ScatterTrigProb     string             `json:"scatter_trigger_prob"`
	AnyBaseHitProb      string             `json:"any_base_hit_prob"`
	ScatterHist         [6]int64           `json:"scatter_hist"`
	BaseReturnMeanX     string             `json:"base_return_mean_x"`
	BaseReturnVarianceX string             `json:"base_return_variance_x"`
	BaseReturnStdDevX   float64            `json:"base_return_std_dev_x"`
	BaseReturnCV        float64            `json:"base_return_coef_of_variation"`
	ZeroPayoutProb      string             `json:"zero_payout_prob"`
	MaxBaseReturnX      string             `json:"max_base_return_x"`
	Percentiles         map[string]float64 `json:"percentiles"`
	PaidStake           string             `json:"paid_stake"`
	PayoutScale         string             `json:"payout_scale"`
	TargetRTP           string             `json:"target_rtp"`
}

// AnalyzeSnapshot runs exact analysis + base-spin volatility and stores an immutable report.
func (s *Service) AnalyzeSnapshot(snapshotID authoring.SnapshotID) (authoring.AnalysisReport, error) {
	snap, err := s.store.GetSnapshot(snapshotID)
	if err != nil {
		return authoring.AnalysisReport{}, err
	}
	def, err := DecodeModelDefinition(snap.Definition)
	if err != nil {
		return authoring.AnalysisReport{}, authoring.ErrInvariant
	}
	base, vol, err := mathcore.ExactAnalyzeDefinition(def)
	if err != nil {
		return authoring.AnalysisReport{}, err
	}
	theo := base.RawRTP.Mul(def.PayoutScale)
	payload := analysisMetricsPayload{
		Geometry:            fmt.Sprintf("%dx%d", def.Geometry.ReelCount, def.Geometry.VisibleRows),
		Mode:                string(def.Mode),
		ProfileID:           def.ProfileID,
		StopSpace:           base.StopSpace,
		Q:                   base.Q.Display(12),
		S:                   base.S.Display(12),
		F:                   base.F.Display(12),
		RawRTP:              base.RawRTP.Display(12),
		TheoreticalRTP:      theo.Display(12),
		StandardHitProb:     base.StandardHitProb.Display(12),
		ScatterTrigProb:     base.ScatterTrigProb.Display(12),
		AnyBaseHitProb:      base.AnyBaseHitProb.Display(12),
		ScatterHist:         base.ScatterHist,
		BaseReturnMeanX:     vol.MeanX.Display(12),
		BaseReturnVarianceX: vol.VarianceX.Display(12),
		BaseReturnStdDevX:   vol.StdDevX,
		BaseReturnCV:        vol.CoefOfVariation,
		ZeroPayoutProb:      vol.ZeroPayoutProb.Display(12),
		MaxBaseReturnX:      vol.MaxReturnX.Display(12),
		Percentiles:         vol.Percentiles,
		PaidStake:           vol.PaidStake.Display(4),
		PayoutScale:         def.PayoutScale.Display(12),
		TargetRTP:           "0.96",
	}
	raw, err := json.Marshal(payload)
	if err != nil {
		return authoring.AnalysisReport{}, err
	}
	report := authoring.AnalysisReport{
		ID:            authoring.AnalysisReportID(s.newID()),
		SnapshotID:    snap.ID,
		ModelID:       snap.ModelID,
		DraftID:       snap.DraftID,
		ContentHash:   snap.ContentHash,
		EngineBuild:   s.engineBuild,
		Algorithm:     vol.Algorithm,
		EvidenceClass: vol.EvidenceClass,
		Assumptions:   append([]string(nil), vol.Assumptions...),
		MetricsJSON:   raw,
		CreatedAt:     s.now().UTC(),
	}
	if err := s.store.CreateAnalysisReport(report); err != nil {
		return authoring.AnalysisReport{}, err
	}
	return report, nil
}

func (s *Service) GetAnalysisReport(id authoring.AnalysisReportID) (authoring.AnalysisReport, error) {
	return s.store.GetAnalysisReport(id)
}

func (s *Service) ListAnalysisReportsBySnapshot(snapshotID authoring.SnapshotID) ([]authoring.AnalysisReport, error) {
	return s.store.ListAnalysisReportsBySnapshot(snapshotID)
}
