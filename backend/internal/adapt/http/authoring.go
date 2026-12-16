package httpapi

import (
	"encoding/json"
	"errors"
	"net/http"
	"time"

	"github.com/go-chi/chi/v5"

	appauth "slotlab/internal/app/authoring"
	"slotlab/internal/app/catalog"
	"slotlab/internal/app/emulator"
	"slotlab/internal/domain/authoring"
)

func (s *Server) registerAuthoringRoutes(r chi.Router) {
	r.Get("/api/v1/templates", s.listTemplates)
	r.Post("/api/v1/models/from-template", s.createModelFromTemplate)

	r.Get("/api/v1/models", s.listModels)
	r.Post("/api/v1/models", s.createModel)
	r.Get("/api/v1/models/{modelID}", s.getModel)
	r.Get("/api/v1/models/{modelID}/drafts", s.listDrafts)
	r.Get("/api/v1/models/{modelID}/versions", s.listVersions)

	r.Get("/api/v1/drafts/{draftID}", s.getDraft)
	r.Put("/api/v1/drafts/{draftID}", s.saveDraft)
	r.Post("/api/v1/drafts/{draftID}/clone", s.cloneDraft)
	r.Get("/api/v1/drafts/{draftID}/export", s.exportDraft)
	r.Post("/api/v1/drafts/{draftID}/snapshots", s.createSnapshot)
	r.Get("/api/v1/drafts/{draftID}/snapshots", s.listSnapshots)
	r.Post("/api/v1/imports", s.importDefinition)

	r.Get("/api/v1/snapshots/{snapshotID}", s.getSnapshot)
	r.Post("/api/v1/snapshots/{snapshotID}/validate", s.validateSnapshot)
	r.Get("/api/v1/snapshots/{snapshotID}/validations", s.listValidations)
	r.Post("/api/v1/snapshots/{snapshotID}/versions", s.createVersion)
	r.Post("/api/v1/snapshots/{snapshotID}/analyze", s.analyzeSnapshot)
	r.Get("/api/v1/snapshots/{snapshotID}/analysis", s.listAnalysisReports)
	r.Get("/api/v1/analysis/{reportID}", s.getAnalysisReport)
	r.Post("/api/v1/analysis/compare", s.compareAnalysisReports)

	r.Get("/api/v1/validations/{validationID}", s.getValidation)
	r.Get("/api/v1/versions/{versionID}", s.getVersion)
	r.Post("/api/v1/versions/{versionID}/publish", s.publishVersion)

	r.Get("/api/v1/publications", s.listPublications)
	r.Post("/api/v1/publications/{publicationID}/withdraw", s.withdrawPublication)
}

type modelDTO struct {
	ID        string    `json:"id"`
	Name      string    `json:"name"`
	CreatedAt time.Time `json:"created_at"`
}

type draftDTO struct {
	ID         string          `json:"id"`
	ModelID    string          `json:"model_id"`
	Name       string          `json:"name"`
	Revision   int64           `json:"revision"`
	Definition    json.RawMessage `json:"definition"`
	GraphDocument json.RawMessage `json:"graph_document,omitempty"`
	SourceRef     string          `json:"source_ref,omitempty"`
	UpdatedAt     time.Time       `json:"updated_at"`
}

type snapshotDTO struct {
	ID          string          `json:"id"`
	DraftID     string          `json:"draft_id"`
	ModelID     string          `json:"model_id"`
	Revision    int64           `json:"revision"`
	ContentHash string          `json:"content_hash"`
	Definition  json.RawMessage `json:"definition"`
	CreatedAt   time.Time       `json:"created_at"`
}

type validationDTO struct {
	ID          string    `json:"id"`
	SnapshotID  string    `json:"snapshot_id"`
	ContentHash string    `json:"content_hash"`
	Status      string    `json:"status"`
	Messages    []string  `json:"messages"`
	EngineBuild string    `json:"engine_build"`
	CreatedAt   time.Time `json:"created_at"`
}

type versionDTO struct {
	ID          string    `json:"id"`
	ModelID     string    `json:"model_id"`
	SnapshotID  string    `json:"snapshot_id"`
	ContentHash string    `json:"content_hash"`
	Label       string    `json:"label"`
	CreatedAt   time.Time `json:"created_at"`
}

type publicationDTO struct {
	ID        string    `json:"id"`
	VersionID string    `json:"version_id"`
	ModelID   string    `json:"model_id"`
	Status    string    `json:"status"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}

func toModelDTO(m authoring.MathModel) modelDTO {
	return modelDTO{ID: string(m.ID), Name: m.Name, CreatedAt: m.CreatedAt}
}

func toDraftDTO(d authoring.Draft) draftDTO {
	def := json.RawMessage(d.Definition)
	if len(def) == 0 {
		def = json.RawMessage(`{}`)
	}
	dto := draftDTO{
		ID:         string(d.ID),
		ModelID:    string(d.ModelID),
		Name:       d.Name,
		Revision:   d.Revision,
		Definition: def,
		SourceRef:  d.SourceRef,
		UpdatedAt:  d.UpdatedAt,
	}
	if len(d.GraphDocument) > 0 {
		dto.GraphDocument = json.RawMessage(d.GraphDocument)
	}
	return dto
}

func toSnapshotDTO(snap authoring.Snapshot) snapshotDTO {
	def := json.RawMessage(snap.Definition)
	if len(def) == 0 {
		def = json.RawMessage(`{}`)
	}
	return snapshotDTO{
		ID:          string(snap.ID),
		DraftID:     string(snap.DraftID),
		ModelID:     string(snap.ModelID),
		Revision:    snap.Revision,
		ContentHash: snap.ContentHash,
		Definition:  def,
		CreatedAt:   snap.CreatedAt,
	}
}

func toValidationDTO(v authoring.ValidationReport) validationDTO {
	return validationDTO{
		ID:          string(v.ID),
		SnapshotID:  string(v.SnapshotID),
		ContentHash: v.ContentHash,
		Status:      string(v.Status),
		Messages:    append([]string(nil), v.Messages...),
		EngineBuild: v.EngineBuild,
		CreatedAt:   v.CreatedAt,
	}
}

func toVersionDTO(v authoring.ModelVersion) versionDTO {
	return versionDTO{
		ID:          string(v.ID),
		ModelID:     string(v.ModelID),
		SnapshotID:  string(v.SnapshotID),
		ContentHash: v.ContentHash,
		Label:       v.Label,
		CreatedAt:   v.CreatedAt,
	}
}

func toPublicationDTO(p authoring.Publication) publicationDTO {
	return publicationDTO{
		ID:        string(p.ID),
		VersionID: string(p.VersionID),
		ModelID:   string(p.ModelID),
		Status:    string(p.Status),
		CreatedAt: p.CreatedAt,
		UpdatedAt: p.UpdatedAt,
	}
}

func (s *Server) requireAuth(w http.ResponseWriter) bool {
	if s.auth == nil {
		writeErr(w, http.StatusServiceUnavailable, "authoring unavailable")
		return false
	}
	return true
}

func mapAuthoringErr(w http.ResponseWriter, err error) {
	switch {
	case errors.Is(err, authoring.ErrNotFound):
		writeErr(w, http.StatusNotFound, err.Error())
	case errors.Is(err, authoring.ErrRevisionConflict):
		writeErr(w, http.StatusConflict, err.Error())
	case errors.Is(err, authoring.ErrInvalidTransition):
		writeErr(w, http.StatusConflict, err.Error())
	case errors.Is(err, authoring.ErrStaleValidation):
		writeErr(w, http.StatusConflict, err.Error())
	case errors.Is(err, authoring.ErrValidationFailed):
		writeErr(w, http.StatusConflict, err.Error())
	case errors.Is(err, authoring.ErrInvariant):
		writeErr(w, http.StatusBadRequest, err.Error())
	default:
		writeErr(w, http.StatusInternalServerError, err.Error())
	}
}

func (s *Server) listModels(w http.ResponseWriter, _ *http.Request) {
	if !s.requireAuth(w) {
		return
	}
	items, err := s.auth.ListModels()
	if err != nil {
		mapAuthoringErr(w, err)
		return
	}
	out := make([]modelDTO, 0, len(items))
	for _, m := range items {
		out = append(out, toModelDTO(m))
	}
	writeJSON(w, http.StatusOK, map[string][]modelDTO{"items": out})
}

type createModelReq struct {
	Name string `json:"name"`
}

type createFromTemplateReq struct {
	Name       string `json:"name"`
	TemplateID string `json:"template_id"`
}

type templateDTO struct {
	ID          string `json:"id"`
	Label       string `json:"label"`
	ProfileID   string `json:"profile_id"`
	Mode        string `json:"mode"`
	Geometry    string `json:"geometry"`
	ContentHash string `json:"content_hash"`
}

func (s *Server) listTemplates(w http.ResponseWriter, _ *http.Request) {
	items, err := catalog.BuiltinTemplates()
	if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	out := make([]templateDTO, 0, len(items))
	for _, t := range items {
		out = append(out, templateDTO{
			ID:          t.ID,
			Label:       t.Label,
			ProfileID:   t.ProfileID,
			Mode:        string(t.Mode),
			Geometry:    formatGeo(t.Geometry.ReelCount, t.Geometry.VisibleRows),
			ContentHash: t.ContentHash,
		})
	}
	writeJSON(w, http.StatusOK, map[string][]templateDTO{"items": out})
}

func (s *Server) createModel(w http.ResponseWriter, r *http.Request) {
	if !s.requireAuth(w) {
		return
	}
	var req createModelReq
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil || req.Name == "" {
		writeErr(w, http.StatusBadRequest, "name required")
		return
	}
	model, draft, err := s.auth.CreateModel(req.Name)
	if err != nil {
		mapAuthoringErr(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, struct {
		Model modelDTO `json:"model"`
		Draft draftDTO `json:"draft"`
	}{
		Model: toModelDTO(model),
		Draft: toDraftDTO(draft),
	})
}

func (s *Server) createModelFromTemplate(w http.ResponseWriter, r *http.Request) {
	if !s.requireAuth(w) {
		return
	}
	var req createFromTemplateReq
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil || req.Name == "" || req.TemplateID == "" {
		writeErr(w, http.StatusBadRequest, "name and template_id required")
		return
	}
	tmpl, err := catalog.TemplateByID(req.TemplateID)
	if err != nil {
		mapAuthoringErr(w, err)
		return
	}
	model, draft, err := s.auth.CreateModelFromTemplate(req.Name, tmpl.ID, tmpl.Raw)
	if err != nil {
		mapAuthoringErr(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, struct {
		Model      modelDTO    `json:"model"`
		Draft      draftDTO    `json:"draft"`
		TemplateID string      `json:"template_id"`
	}{
		Model:      toModelDTO(model),
		Draft:      toDraftDTO(draft),
		TemplateID: tmpl.ID,
	})
}

func (s *Server) getModel(w http.ResponseWriter, r *http.Request) {
	if !s.requireAuth(w) {
		return
	}
	model, err := s.auth.GetModel(authoring.ModelID(chi.URLParam(r, "modelID")))
	if err != nil {
		mapAuthoringErr(w, err)
		return
	}
	writeJSON(w, http.StatusOK, toModelDTO(model))
}

func (s *Server) listDrafts(w http.ResponseWriter, r *http.Request) {
	if !s.requireAuth(w) {
		return
	}
	items, err := s.auth.ListDraftsByModel(authoring.ModelID(chi.URLParam(r, "modelID")))
	if err != nil {
		mapAuthoringErr(w, err)
		return
	}
	out := make([]draftDTO, 0, len(items))
	for _, d := range items {
		out = append(out, toDraftDTO(d))
	}
	writeJSON(w, http.StatusOK, map[string][]draftDTO{"items": out})
}

func (s *Server) listVersions(w http.ResponseWriter, r *http.Request) {
	if !s.requireAuth(w) {
		return
	}
	items, err := s.auth.ListVersionsByModel(authoring.ModelID(chi.URLParam(r, "modelID")))
	if err != nil {
		mapAuthoringErr(w, err)
		return
	}
	out := make([]versionDTO, 0, len(items))
	for _, v := range items {
		out = append(out, toVersionDTO(v))
	}
	writeJSON(w, http.StatusOK, map[string][]versionDTO{"items": out})
}

func (s *Server) getDraft(w http.ResponseWriter, r *http.Request) {
	if !s.requireAuth(w) {
		return
	}
	draft, err := s.auth.GetDraft(authoring.DraftID(chi.URLParam(r, "draftID")))
	if err != nil {
		mapAuthoringErr(w, err)
		return
	}
	writeJSON(w, http.StatusOK, toDraftDTO(draft))
}

type saveDraftReq struct {
	ExpectedRevision int64           `json:"expected_revision"`
	Name             string          `json:"name"`
	Definition       json.RawMessage `json:"definition"`
	GraphDocument    json.RawMessage `json:"graph_document"`
}

func (s *Server) saveDraft(w http.ResponseWriter, r *http.Request) {
	if !s.requireAuth(w) {
		return
	}
	var req saveDraftReq
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeErr(w, http.StatusBadRequest, "invalid body")
		return
	}
	if len(req.Definition) == 0 {
		writeErr(w, http.StatusBadRequest, "definition required")
		return
	}
	draft, err := s.auth.SaveDraftWithGraph(
		authoring.DraftID(chi.URLParam(r, "draftID")),
		req.ExpectedRevision,
		[]byte(req.Definition),
		req.Name,
		[]byte(req.GraphDocument),
		req.GraphDocument != nil,
	)
	if err != nil {
		mapAuthoringErr(w, err)
		return
	}
	writeJSON(w, http.StatusOK, toDraftDTO(draft))
}

func (s *Server) cloneDraft(w http.ResponseWriter, r *http.Request) {
	if !s.requireAuth(w) {
		return
	}
	draft, err := s.auth.CloneDraft(authoring.DraftID(chi.URLParam(r, "draftID")))
	if err != nil {
		mapAuthoringErr(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, toDraftDTO(draft))
}

func (s *Server) exportDraft(w http.ResponseWriter, r *http.Request) {
	if !s.requireAuth(w) {
		return
	}
	exp, err := s.auth.ExportDraft(authoring.DraftID(chi.URLParam(r, "draftID")))
	if err != nil {
		mapAuthoringErr(w, err)
		return
	}
	writeJSON(w, http.StatusOK, exp)
}

type importDefinitionReq struct {
	Name       string          `json:"name"`
	Format     string          `json:"format"`
	Definition json.RawMessage `json:"definition"`
}

func (s *Server) importDefinition(w http.ResponseWriter, r *http.Request) {
	if !s.requireAuth(w) {
		return
	}
	var req importDefinitionReq
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil || req.Name == "" || len(req.Definition) == 0 {
		writeErr(w, http.StatusBadRequest, "name and definition required")
		return
	}
	model, draft, err := s.auth.ImportDefinition(appauth.ImportInput{
		Name:       req.Name,
		Format:     req.Format,
		Definition: req.Definition,
	})
	if err != nil {
		mapAuthoringErr(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, struct {
		Model modelDTO `json:"model"`
		Draft draftDTO `json:"draft"`
	}{
		Model: toModelDTO(model),
		Draft: toDraftDTO(draft),
	})
}

func (s *Server) createSnapshot(w http.ResponseWriter, r *http.Request) {
	if !s.requireAuth(w) {
		return
	}
	snap, err := s.auth.CreateSnapshot(authoring.DraftID(chi.URLParam(r, "draftID")))
	if err != nil {
		mapAuthoringErr(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, toSnapshotDTO(snap))
}

func (s *Server) listSnapshots(w http.ResponseWriter, r *http.Request) {
	if !s.requireAuth(w) {
		return
	}
	items, err := s.auth.ListSnapshotsByDraft(authoring.DraftID(chi.URLParam(r, "draftID")))
	if err != nil {
		mapAuthoringErr(w, err)
		return
	}
	out := make([]snapshotDTO, 0, len(items))
	for _, snap := range items {
		out = append(out, toSnapshotDTO(snap))
	}
	writeJSON(w, http.StatusOK, map[string][]snapshotDTO{"items": out})
}

func (s *Server) getSnapshot(w http.ResponseWriter, r *http.Request) {
	if !s.requireAuth(w) {
		return
	}
	snap, err := s.auth.GetSnapshot(authoring.SnapshotID(chi.URLParam(r, "snapshotID")))
	if err != nil {
		mapAuthoringErr(w, err)
		return
	}
	writeJSON(w, http.StatusOK, toSnapshotDTO(snap))
}

func (s *Server) validateSnapshot(w http.ResponseWriter, r *http.Request) {
	if !s.requireAuth(w) {
		return
	}
	snapshotID := authoring.SnapshotID(chi.URLParam(r, "snapshotID"))
	report, err := s.auth.ValidateSnapshot(snapshotID)
	if err != nil {
		mapAuthoringErr(w, err)
		return
	}
	if report.Status == authoring.ValidationPassed && s.emu != nil {
		if resolved, err := s.auth.ResolveValidatedSnapshot(snapshotID); err == nil {
			s.emu.RegisterPreview(emulator.PreviewEntry{
				SnapshotID:       resolved.Snapshot.ID,
				DraftID:          resolved.Snapshot.DraftID,
				ModelID:          resolved.Snapshot.ModelID,
				Label:            resolved.Label,
				DraftRevision:    resolved.Snapshot.Revision,
				ProfileID:        resolved.Definition.ProfileID,
				Mode:             resolved.Definition.Mode,
				Geometry:         resolved.Definition.Geometry,
				Definition:       resolved.Definition,
				ContentHash:      resolved.Snapshot.ContentHash,
				ValidationID:     resolved.Validation.ID,
				ValidationStatus: resolved.Validation.Status,
			})
		}
	}
	writeJSON(w, http.StatusCreated, toValidationDTO(report))
}

func (s *Server) listValidations(w http.ResponseWriter, r *http.Request) {
	if !s.requireAuth(w) {
		return
	}
	items, err := s.auth.ListValidationsBySnapshot(authoring.SnapshotID(chi.URLParam(r, "snapshotID")))
	if err != nil {
		mapAuthoringErr(w, err)
		return
	}
	out := make([]validationDTO, 0, len(items))
	for _, v := range items {
		out = append(out, toValidationDTO(v))
	}
	writeJSON(w, http.StatusOK, map[string][]validationDTO{"items": out})
}

type createVersionReq struct {
	ValidationID string `json:"validation_id"`
	Label        string `json:"label"`
}

func (s *Server) createVersion(w http.ResponseWriter, r *http.Request) {
	if !s.requireAuth(w) {
		return
	}
	var req createVersionReq
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil || req.ValidationID == "" {
		writeErr(w, http.StatusBadRequest, "validation_id required")
		return
	}
	ver, err := s.auth.CreateVersion(
		authoring.SnapshotID(chi.URLParam(r, "snapshotID")),
		authoring.ValidationID(req.ValidationID),
		req.Label,
	)
	if err != nil {
		mapAuthoringErr(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, toVersionDTO(ver))
}

func (s *Server) getValidation(w http.ResponseWriter, r *http.Request) {
	if !s.requireAuth(w) {
		return
	}
	report, err := s.auth.GetValidation(authoring.ValidationID(chi.URLParam(r, "validationID")))
	if err != nil {
		mapAuthoringErr(w, err)
		return
	}
	writeJSON(w, http.StatusOK, toValidationDTO(report))
}

func (s *Server) getVersion(w http.ResponseWriter, r *http.Request) {
	if !s.requireAuth(w) {
		return
	}
	ver, err := s.auth.GetVersion(authoring.VersionID(chi.URLParam(r, "versionID")))
	if err != nil {
		mapAuthoringErr(w, err)
		return
	}
	writeJSON(w, http.StatusOK, toVersionDTO(ver))
}

func (s *Server) publishVersion(w http.ResponseWriter, r *http.Request) {
	if !s.requireAuth(w) {
		return
	}
	versionID := authoring.VersionID(chi.URLParam(r, "versionID"))
	pub, err := s.auth.Publish(versionID)
	if err != nil {
		mapAuthoringErr(w, err)
		return
	}
	if s.emu != nil {
		if ver, err := s.auth.GetVersion(versionID); err == nil {
			if snap, err := s.auth.GetSnapshot(ver.SnapshotID); err == nil {
				if def, err := appauth.DecodeModelDefinition(snap.Definition); err == nil {
					label := ver.Label
					if label == "" {
						label = string(ver.ID)
					}
					s.emu.RegisterCatalog(emulator.CatalogEntry{
						VersionID:   ver.ID,
						ModelID:     ver.ModelID,
						Label:       label,
						ProfileID:   def.ProfileID,
						Mode:        def.Mode,
						Geometry:    def.Geometry,
						Definition:  def,
						ContentHash: ver.ContentHash,
					})
				}
			}
		}
	}
	writeJSON(w, http.StatusCreated, toPublicationDTO(pub))
}

func (s *Server) listPublications(w http.ResponseWriter, _ *http.Request) {
	if !s.requireAuth(w) {
		return
	}
	items, err := s.auth.ListPublications()
	if err != nil {
		mapAuthoringErr(w, err)
		return
	}
	out := make([]publicationDTO, 0, len(items))
	for _, p := range items {
		out = append(out, toPublicationDTO(p))
	}
	writeJSON(w, http.StatusOK, map[string][]publicationDTO{"items": out})
}

func (s *Server) withdrawPublication(w http.ResponseWriter, r *http.Request) {
	if !s.requireAuth(w) {
		return
	}
	pub, err := s.auth.Withdraw(authoring.PublicationID(chi.URLParam(r, "publicationID")))
	if err != nil {
		mapAuthoringErr(w, err)
		return
	}
	writeJSON(w, http.StatusOK, toPublicationDTO(pub))
}

type analysisReportDTO struct {
	ID            string          `json:"id"`
	SnapshotID    string          `json:"snapshot_id"`
	ModelID       string          `json:"model_id"`
	DraftID       string          `json:"draft_id"`
	ContentHash   string          `json:"content_hash"`
	EngineBuild   string          `json:"engine_build"`
	Algorithm     string          `json:"algorithm"`
	EvidenceClass string          `json:"evidence_class"`
	Assumptions   []string        `json:"assumptions"`
	Metrics       json.RawMessage `json:"metrics"`
	CreatedAt     time.Time       `json:"created_at"`
}

func toAnalysisDTO(r authoring.AnalysisReport) analysisReportDTO {
	metrics := json.RawMessage(r.MetricsJSON)
	if len(metrics) == 0 {
		metrics = json.RawMessage(`{}`)
	}
	return analysisReportDTO{
		ID:            string(r.ID),
		SnapshotID:    string(r.SnapshotID),
		ModelID:       string(r.ModelID),
		DraftID:       string(r.DraftID),
		ContentHash:   r.ContentHash,
		EngineBuild:   r.EngineBuild,
		Algorithm:     r.Algorithm,
		EvidenceClass: r.EvidenceClass,
		Assumptions:   append([]string(nil), r.Assumptions...),
		Metrics:       metrics,
		CreatedAt:     r.CreatedAt,
	}
}

func (s *Server) analyzeSnapshot(w http.ResponseWriter, r *http.Request) {
	if !s.requireAuth(w) {
		return
	}
	report, err := s.auth.AnalyzeSnapshot(authoring.SnapshotID(chi.URLParam(r, "snapshotID")))
	if err != nil {
		mapAuthoringErr(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, toAnalysisDTO(report))
}

func (s *Server) listAnalysisReports(w http.ResponseWriter, r *http.Request) {
	if !s.requireAuth(w) {
		return
	}
	items, err := s.auth.ListAnalysisReportsBySnapshot(authoring.SnapshotID(chi.URLParam(r, "snapshotID")))
	if err != nil {
		mapAuthoringErr(w, err)
		return
	}
	out := make([]analysisReportDTO, 0, len(items))
	for _, item := range items {
		out = append(out, toAnalysisDTO(item))
	}
	writeJSON(w, http.StatusOK, map[string][]analysisReportDTO{"items": out})
}

func (s *Server) getAnalysisReport(w http.ResponseWriter, r *http.Request) {
	if !s.requireAuth(w) {
		return
	}
	report, err := s.auth.GetAnalysisReport(authoring.AnalysisReportID(chi.URLParam(r, "reportID")))
	if err != nil {
		mapAuthoringErr(w, err)
		return
	}
	writeJSON(w, http.StatusOK, toAnalysisDTO(report))
}

type compareAnalysisReq struct {
	LeftID  string `json:"left_id"`
	RightID string `json:"right_id"`
}

func (s *Server) compareAnalysisReports(w http.ResponseWriter, r *http.Request) {
	if !s.requireAuth(w) {
		return
	}
	var req compareAnalysisReq
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil || req.LeftID == "" || req.RightID == "" {
		writeErr(w, http.StatusBadRequest, "left_id and right_id required")
		return
	}
	out, err := s.auth.CompareAnalysisReports(
		authoring.AnalysisReportID(req.LeftID),
		authoring.AnalysisReportID(req.RightID),
	)
	if err != nil {
		mapAuthoringErr(w, err)
		return
	}
	writeJSON(w, http.StatusOK, out)
}
