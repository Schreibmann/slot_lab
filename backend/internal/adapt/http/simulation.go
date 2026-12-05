package httpapi

import (
	"encoding/json"
	"errors"
	"net/http"
	"time"

	"github.com/go-chi/chi/v5"

	"slotlab/internal/app/emulator"
	"slotlab/internal/app/simulation"
	"slotlab/internal/domain/authoring"
)

func (s *Server) registerSimulationRoutes(r chi.Router) {
	r.Post("/api/v1/simulations", s.runSimulation)
	r.Post("/api/v1/simulation-jobs", s.startSimulationJob)
	r.Get("/api/v1/simulation-jobs/{id}", s.getSimulationJob)
	r.Post("/api/v1/simulation-jobs/{id}/cancel", s.cancelSimulationJob)
}

func (s *Server) findCatalog(versionID authoring.VersionID) (emulator.CatalogEntry, bool) {
	for _, e := range s.emu.ListCatalog() {
		if e.VersionID == versionID {
			return e, true
		}
	}
	return emulator.CatalogEntry{}, false
}

type simulationReq struct {
	VersionID  string `json:"version_id"`
	Seed       uint64 `json:"seed"`
	StartIndex uint64 `json:"start_index"`
	TrialCount int64  `json:"trial_count"`
}

type simulationResp struct {
	AlgorithmID   string `json:"algorithm_id"`
	VersionID     string `json:"version_id"`
	Seed          uint64 `json:"seed"`
	StartIndex    uint64 `json:"start_index"`
	TrialCount    int64  `json:"trial_count"`
	MeanReturnX   string `json:"mean_return_x"`
	HitRate       string `json:"hit_rate"`
	HitCount      int64  `json:"hit_count"`
	TotalStakeSum string `json:"total_stake_sum"`
	TotalPaySum   string `json:"total_pay_sum"`
}

func (s *Server) runSimulation(w http.ResponseWriter, r *http.Request) {
	var req simulationReq
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil || req.VersionID == "" || req.TrialCount <= 0 {
		writeErr(w, http.StatusBadRequest, "version_id and positive trial_count required")
		return
	}
	if req.TrialCount > 100_000 {
		writeErr(w, http.StatusBadRequest, "trial_count max 100000 for sync endpoint")
		return
	}
	entry, ok := s.findCatalog(authoring.VersionID(req.VersionID))
	if !ok {
		writeErr(w, http.StatusNotFound, "catalog version not found")
		return
	}
	summary, err := simulation.RunTrials(entry.Definition, req.Seed, req.StartIndex, req.TrialCount)
	if err != nil {
		writeErr(w, http.StatusInternalServerError, err.Error())
		return
	}
	writeJSON(w, http.StatusOK, simulationResp{
		AlgorithmID:   summary.AlgorithmID,
		VersionID:     req.VersionID,
		Seed:          summary.Seed,
		StartIndex:    req.StartIndex,
		TrialCount:    summary.TrialCount,
		MeanReturnX:   summary.MeanReturnX.Display(8),
		HitRate:       summary.HitRate.Display(8),
		HitCount:      summary.HitCount,
		TotalStakeSum: summary.TotalStakeSum.Display(4),
		TotalPaySum:   summary.TotalPaySum.Display(4),
	})
}

type simulationJobDTO struct {
	ID              string     `json:"id"`
	VersionID       string     `json:"version_id"`
	Seed            uint64     `json:"seed"`
	StartIndex      uint64     `json:"start_index"`
	TrialCount      int64      `json:"trial_count"`
	CompletedTrials int64      `json:"completed_trials"`
	CheckpointEvery int64      `json:"checkpoint_every"`
	LastCheckpoint  int64      `json:"last_checkpoint"`
	WorkerID        string     `json:"worker_id,omitempty"`
	LeaseUntil      *time.Time `json:"lease_until,omitempty"`
	Status          string     `json:"status"`
	Error           string     `json:"error,omitempty"`
	AlgorithmID     string     `json:"algorithm_id"`
	MeanReturnX     string     `json:"mean_return_x,omitempty"`
	HitRate         string     `json:"hit_rate,omitempty"`
	HitCount        int64      `json:"hit_count"`
	TotalStakeSum   string     `json:"total_stake_sum,omitempty"`
	TotalPaySum     string     `json:"total_pay_sum,omitempty"`
	CreatedAt       time.Time  `json:"created_at"`
	UpdatedAt       time.Time  `json:"updated_at"`
}

func toJobDTO(j simulation.Job) simulationJobDTO {
	dto := simulationJobDTO{
		ID:              j.ID,
		VersionID:       j.VersionID,
		Seed:            j.Seed,
		StartIndex:      j.StartIndex,
		TrialCount:      j.TrialCount,
		CompletedTrials: j.CompletedTrials,
		CheckpointEvery: j.CheckpointEvery,
		LastCheckpoint:  j.LastCheckpoint,
		WorkerID:        j.WorkerID,
		Status:          string(j.Status),
		Error:           j.Error,
		AlgorithmID:     j.AlgorithmID,
		MeanReturnX:     j.MeanReturnX,
		HitRate:         j.HitRate,
		HitCount:        j.HitCount,
		TotalStakeSum:   j.TotalStakeSum,
		TotalPaySum:     j.TotalPaySum,
		CreatedAt:       j.CreatedAt,
		UpdatedAt:       j.UpdatedAt,
	}
	if !j.LeaseUntil.IsZero() {
		t := j.LeaseUntil
		dto.LeaseUntil = &t
	}
	return dto
}

func (s *Server) requireJobs(w http.ResponseWriter) bool {
	if s.jobs == nil {
		writeErr(w, http.StatusServiceUnavailable, "simulation jobs unavailable")
		return false
	}
	return true
}

func (s *Server) startSimulationJob(w http.ResponseWriter, r *http.Request) {
	if !s.requireJobs(w) {
		return
	}
	var req simulationReq
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil || req.VersionID == "" || req.TrialCount <= 0 {
		writeErr(w, http.StatusBadRequest, "version_id and positive trial_count required")
		return
	}
	job, err := s.jobs.Start(simulation.StartJobInput{
		VersionID:  req.VersionID,
		Seed:       req.Seed,
		StartIndex: req.StartIndex,
		TrialCount: req.TrialCount,
	})
	if err != nil {
		mapJobErr(w, err)
		return
	}
	writeJSON(w, http.StatusAccepted, toJobDTO(job))
}

func (s *Server) getSimulationJob(w http.ResponseWriter, r *http.Request) {
	if !s.requireJobs(w) {
		return
	}
	job, err := s.jobs.Get(chi.URLParam(r, "id"))
	if err != nil {
		mapJobErr(w, err)
		return
	}
	writeJSON(w, http.StatusOK, toJobDTO(job))
}

func (s *Server) cancelSimulationJob(w http.ResponseWriter, r *http.Request) {
	if !s.requireJobs(w) {
		return
	}
	job, err := s.jobs.Cancel(chi.URLParam(r, "id"))
	if err != nil && !errors.Is(err, simulation.ErrJobConflict) {
		mapJobErr(w, err)
		return
	}
	writeJSON(w, http.StatusOK, toJobDTO(job))
}

func mapJobErr(w http.ResponseWriter, err error) {
	switch {
	case errors.Is(err, simulation.ErrJobNotFound):
		writeErr(w, http.StatusNotFound, err.Error())
	case errors.Is(err, simulation.ErrJobConflict):
		writeErr(w, http.StatusConflict, err.Error())
	default:
		writeErr(w, http.StatusBadRequest, err.Error())
	}
}
