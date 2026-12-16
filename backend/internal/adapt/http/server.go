package httpapi

import (
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"net/http"
	"time"

	"github.com/go-chi/chi/v5"
	chimw "github.com/go-chi/chi/v5/middleware"

	appauth "slotlab/internal/app/authoring"
	"slotlab/internal/app/emulator"
	"slotlab/internal/app/simulation"
	"slotlab/internal/domain/authoring"
	domem "slotlab/internal/domain/emulator"
)

type Server struct {
	emu         *emulator.Service
	auth        *appauth.Service
	jobs        *simulation.JobService
	obs         *obsState
	gateToken   string
	expensiveRL *rateLimiter
}

// ServerConfig optional HTTP hardening knobs.
type ServerConfig struct {
	GateToken string
}

func NewServer(emu *emulator.Service, auth *appauth.Service, jobs *simulation.JobService) http.Handler {
	return NewServerWithConfig(emu, auth, jobs, ServerConfig{})
}

func NewServerWithConfig(emu *emulator.Service, auth *appauth.Service, jobs *simulation.JobService, cfg ServerConfig) http.Handler {
	s := &Server{
		emu:         emu,
		auth:        auth,
		jobs:        jobs,
		obs:         newObs(),
		gateToken:   cfg.GateToken,
		expensiveRL: newRateLimiter(10*time.Second, 8),
	}
	r := chi.NewRouter()
	r.Use(chimw.RequestID)
	r.Use(chimw.RealIP)
	r.Use(chimw.Logger)
	r.Use(chimw.Recoverer)
	r.Use(securityHeaders)
	r.Use(s.withObs)
	r.Use(s.withGateToken)
	r.Use(s.withExpensiveRateLimit)

	r.Get("/api/health", s.health)
	mountBuilder(r)
	r.Get("/api/v1/catalog", s.listCatalog)
	r.Get("/api/v1/preview-snapshots", s.listPreviews)
	r.Post("/api/v1/sessions", s.createSession)
	r.Post("/api/v1/preview-sessions", s.createPreviewSession)
	r.Get("/api/v1/sessions/{id}", s.getSession)
	r.Post("/api/v1/sessions/{id}/stake", s.adjustStake)
	r.Get("/api/v1/sessions/{id}/presentation", s.getPresentation)
	r.Get("/api/v1/sessions/{id}/ledger", s.listLedger)
	r.Get("/api/v1/sessions/{id}/rounds", s.listRounds)
	r.Get("/api/v1/sessions/{id}/rounds/{roundID}", s.getRound)
	r.Post("/api/v1/sessions/{id}/spins", s.spin)
	s.registerAuthoringRoutes(r)
	s.registerSimulationRoutes(r)

	static := staticFS()
	r.Get("/", func(w http.ResponseWriter, req *http.Request) {
		target := "/play/"
		if req.URL.RawQuery != "" {
			target += "?" + req.URL.RawQuery
		}
		http.Redirect(w, req, target, http.StatusFound)
	})
	r.Get("/lab", func(w http.ResponseWriter, req *http.Request) {
		http.Redirect(w, req, "/lab/", http.StatusFound)
	})
	r.Get("/lab/", func(w http.ResponseWriter, req *http.Request) {
		serveStaticFile(w, req, static, "index.html")
	})
	r.Get("/lab/styles.css", func(w http.ResponseWriter, req *http.Request) {
		serveStaticFile(w, req, static, "styles.css")
	})
	r.Get("/lab/app.js", func(w http.ResponseWriter, req *http.Request) {
		serveStaticFile(w, req, static, "app.js")
	})
	return r
}

func serveStaticFile(w http.ResponseWriter, _ *http.Request, fsys fs.FS, name string) {
	data, err := fs.ReadFile(fsys, name)
	if err != nil {
		http.Error(w, "not found", http.StatusNotFound)
		return
	}
	switch {
	case len(name) >= 4 && name[len(name)-4:] == ".css":
		w.Header().Set("Content-Type", "text/css; charset=utf-8")
	case len(name) >= 3 && name[len(name)-3:] == ".js":
		w.Header().Set("Content-Type", "application/javascript; charset=utf-8")
	default:
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
	}
	_, _ = w.Write(data)
}

func (s *Server) listCatalog(w http.ResponseWriter, _ *http.Request) {
	items := s.emu.ListCatalog()
	out := make([]map[string]string, 0, len(items))
	for _, e := range items {
		out = append(out, map[string]string{
			"version_id":   string(e.VersionID),
			"model_id":     string(e.ModelID),
			"label":        e.Label,
			"profile_id":   e.ProfileID,
			"mode":         string(e.Mode),
			"geometry":     formatGeo(e.Geometry.ReelCount, e.Geometry.VisibleRows),
			"content_hash": e.ContentHash,
		})
	}
	writeJSON(w, http.StatusOK, map[string][]map[string]string{"items": out})
}

func (s *Server) listPreviews(w http.ResponseWriter, _ *http.Request) {
	items := s.emu.ListPreviews()
	out := make([]map[string]string, 0, len(items))
	for _, e := range items {
		out = append(out, map[string]string{
			"snapshot_id":    string(e.SnapshotID),
			"draft_id":       string(e.DraftID),
			"model_id":       string(e.ModelID),
			"label":          e.Label,
			"draft_revision": fmt.Sprintf("%d", e.DraftRevision),
			"profile_id":     e.ProfileID,
			"mode":           string(e.Mode),
			"geometry":       formatGeo(e.Geometry.ReelCount, e.Geometry.VisibleRows),
			"content_hash":   e.ContentHash,
			"validation":     string(e.ValidationStatus),
		})
	}
	writeJSON(w, http.StatusOK, map[string][]map[string]string{"items": out})
}

func formatGeo(reels, rows int) string {
	return fmt.Sprintf("%dx%d", reels, rows)
}

type createSessionReq struct {
	VersionID string `json:"version_id"`
}

type sessionCreatedResp struct {
	Session map[string]string     `json:"session"`
	Ledger  []domem.LedgerEntry   `json:"ledger"`
}

type spinResp struct {
	Session map[string]string `json:"session"`
	Round   domem.RoundView   `json:"round"`
}

func (s *Server) createSession(w http.ResponseWriter, r *http.Request) {
	var req createSessionReq
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil || req.VersionID == "" {
		writeErr(w, http.StatusBadRequest, "version_id required")
		return
	}
	sess, ledger, err := s.emu.CreateSession(authoring.VersionID(req.VersionID))
	if err != nil {
		mapErr(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, sessionCreatedResp{
		Session: s.emu.SessionDTO(sess),
		Ledger:  ledger,
	})
}

type createPreviewSessionReq struct {
	SnapshotID string `json:"snapshot_id"`
}

func (s *Server) createPreviewSession(w http.ResponseWriter, r *http.Request) {
	var req createPreviewSessionReq
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil || req.SnapshotID == "" {
		writeErr(w, http.StatusBadRequest, "snapshot_id required")
		return
	}
	snapshotID := authoring.SnapshotID(req.SnapshotID)
	sess, ledger, err := s.emu.CreatePreviewSession(snapshotID)
	if errors.Is(err, domem.ErrNotFound) && s.auth != nil {
		resolved, resolveErr := s.auth.ResolveValidatedSnapshot(snapshotID)
		if resolveErr != nil {
			mapAuthoringErr(w, resolveErr)
			return
		}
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
		sess, ledger, err = s.emu.CreatePreviewSession(snapshotID)
	}
	if err != nil {
		mapErr(w, err)
		return
	}
	writeJSON(w, http.StatusCreated, sessionCreatedResp{
		Session: s.emu.SessionDTO(sess),
		Ledger:  ledger,
	})
}

type stakeReq struct {
	Direction int `json:"direction"`
}

func (s *Server) adjustStake(w http.ResponseWriter, r *http.Request) {
	id := domem.SessionID(chi.URLParam(r, "id"))
	var req stakeReq
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeErr(w, http.StatusBadRequest, "direction required")
		return
	}
	sess, err := s.emu.AdjustStake(id, req.Direction)
	if err != nil {
		mapErr(w, err)
		return
	}
	writeJSON(w, http.StatusOK, s.emu.SessionDTO(sess))
}

func (s *Server) getSession(w http.ResponseWriter, r *http.Request) {
	id := domem.SessionID(chi.URLParam(r, "id"))
	sess, err := s.emu.GetSession(id)
	if err != nil {
		mapErr(w, err)
		return
	}
	writeJSON(w, http.StatusOK, s.emu.SessionDTO(sess))
}

func (s *Server) getPresentation(w http.ResponseWriter, r *http.Request) {
	id := domem.SessionID(chi.URLParam(r, "id"))
	p, err := s.emu.Presentation(id)
	if err != nil {
		mapErr(w, err)
		return
	}
	writeJSON(w, http.StatusOK, p)
}

func (s *Server) listLedger(w http.ResponseWriter, r *http.Request) {
	id := domem.SessionID(chi.URLParam(r, "id"))
	entries, err := s.emu.ListLedger(id)
	if err != nil {
		mapErr(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string][]domem.LedgerEntry{"items": entries})
}

func (s *Server) listRounds(w http.ResponseWriter, r *http.Request) {
	id := domem.SessionID(chi.URLParam(r, "id"))
	rounds, err := s.emu.ListRounds(id)
	if err != nil {
		mapErr(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string][]domem.RoundView{"items": rounds})
}

func (s *Server) getRound(w http.ResponseWriter, r *http.Request) {
	sessionID := domem.SessionID(chi.URLParam(r, "id"))
	roundID := domem.RoundID(chi.URLParam(r, "roundID"))
	round, err := s.emu.GetRound(sessionID, roundID)
	if err != nil {
		mapErr(w, err)
		return
	}
	writeJSON(w, http.StatusOK, round)
}

type spinReq struct {
	IdempotencyKey string `json:"idempotency_key"`
}

func (s *Server) spin(w http.ResponseWriter, r *http.Request) {
	id := domem.SessionID(chi.URLParam(r, "id"))
	key := r.Header.Get("Idempotency-Key")
	var req spinReq
	_ = json.NewDecoder(r.Body).Decode(&req)
	if key == "" {
		key = req.IdempotencyKey
	}
	sess, round, err := s.emu.Spin(id, key)
	if err != nil {
		mapErr(w, err)
		return
	}
	writeJSON(w, http.StatusOK, spinResp{
		Session: s.emu.SessionDTO(sess),
		Round:   round,
	})
}

func mapErr(w http.ResponseWriter, err error) {
	switch {
	case errors.Is(err, domem.ErrNotFound):
		writeErr(w, http.StatusNotFound, err.Error())
	case errors.Is(err, domem.ErrInsufficientBalance):
		writeErr(w, http.StatusConflict, err.Error())
	case errors.Is(err, domem.ErrSessionClosed):
		writeErr(w, http.StatusConflict, err.Error())
	case errors.Is(err, domem.ErrPreviewNotValidated):
		writeErr(w, http.StatusConflict, err.Error())
	case errors.Is(err, domem.ErrInvalidStake):
		writeErr(w, http.StatusBadRequest, err.Error())
	default:
		writeErr(w, http.StatusInternalServerError, err.Error())
	}
}

func writeJSON(w http.ResponseWriter, status int, v interface{}) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

func writeErr(w http.ResponseWriter, status int, msg string) {
	writeJSON(w, status, map[string]string{"error": msg})
}
